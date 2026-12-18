import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Executor } from "@/db";
import {
  audit,
  decryptPassword,
  encryptPassword,
  establishSession,
  hashPassword,
  rateLimit,
  updateOwnAccount,
} from "@/lib/auth";
import { studentScope } from "@/lib/access";
import { type Actor, jakartaDate, normalizePhone } from "@/lib/domain";
import { fail } from "@/lib/errors";
import {
  buildAutoIdentity,
  buildPengajarRegistrationSummaryWaMessage,
  buildRegistrationSummaryWaMessage,
  buildScheduleReminderWaMessage,
  computeAutomatedEvaluation,
  currentJakartaPeriod,
  currentJakartaWeekdayIso,
  DEFAULT_LOGO_CONFIG,
  DEFAULT_PORTAL_PROGRAMS,
  DEFAULT_WA_GROUPS,
  extractTimeFromSchedule,
  formatPeriodLabel,
  formatWeekdaysLabel,
  generateAutoPassword,
  generateOnlineClassLink,
  getBrandDomainSlug,
  isAllowedMapsUrl,
  LOGO_PRESETS,
  type LogoConfig,
  mapInvoiceStatusLabel,
  normalizeWaDigits,
  parseWeekdaysFromText,
  type PortalBankInfo,
  type PortalProgram,
  type PublicPortalData,
  type SessionEvaluationItem,
  THEME_PRESETS,
  type ThemeId,
  toDbGender,
  toUiGender,
  type UiGender,
  type WaGroupsConfig,
} from "@/lib/portal";
import { passwordSchema, uuid } from "@/lib/validation";
import {
  sendDirectWhatsAppText,
  waGatewayConfigured,
} from "@/services/notifications";

const DEFAULT_AREA_OFFLINE =
  "Yogyakarta & Sekitarnya, Kec. Gantiwarno, Klaten Kota, Prambanan & Sekitarnya";
const DEFAULT_ADMIN_WA = "+6285236774235";

const periodSchema = z.string().regex(/^\d{4}-\d{2}$/, "Format periode harus YYYY-MM");
const scheduleTimeSchema = z
  .string()
  .trim()
  .regex(/^([01]?\d|2[0-3]):[0-5]\d$/, "Format waktu harus HH:MM (contoh 16:00)");

function parseJsonField<T>(value: unknown, fallback: T): T {
  if (!value) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T;
}

function parseScheduleDays(raw: unknown, fallbackText?: string | null): number[] {
  const arr = parseJsonField<unknown[]>(raw, []);
  const clean = [
    ...new Set(
      arr
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 7),
    ),
  ].sort((a, b) => a - b);
  if (clean.length > 0) return clean;
  return parseWeekdaysFromText(fallbackText);
}

function parseLearningMethods(raw: unknown): string[] {
  const arr = parseJsonField<unknown[]>(raw, ["Online", "Offline"]);
  const clean = arr
    .map((m) => String(m ?? "").trim())
    .filter((m) => m.length > 0);
  return clean.length > 0 ? [...new Set(clean)] : ["Online", "Offline"];
}

function validateImageDataUrl(value: unknown, label = "Gambar") {
  const s = String(value ?? "").trim();
  if (!s) return "";
  if (s.length > 950_000) fail(400, `${label} terlalu besar (maksimal ~700 KB)`);
  if (!/^data:image\/(jpeg|jpg|png|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(s)) {
    fail(400, `Format ${label.toLowerCase()} harus berupa gambar PNG, JPG, atau WEBP`);
  }
  return s;
}

function isValidHttpUrl(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export async function ensureFourPrograms(db: Executor = getDb()) {
  const existing = (
    await db.execute(sql`select count(*)::int as n from programs`)
  ).rows[0];
  if (Number(existing?.n ?? 0) > 0) return;
  for (const prog of DEFAULT_PORTAL_PROGRAMS) {
    await db.execute(
      sql`insert into programs (name, kind, description, monthly_fee, learning_methods, indicators, sort_order, active)
          values (${prog.name}, ${prog.kind}, ${prog.description}, ${prog.monthlyFee}, ${JSON.stringify(prog.learningMethods)}::jsonb, ${JSON.stringify(prog.indicators)}::jsonb, ${prog.sortOrder}, true)`,
    );
  }
}

export async function getPublicPortalData(): Promise<PublicPortalData> {
  const defaultBank: PortalBankInfo = {
    bankName: "Bank Syariah Indonesia (BSI)",
    bankCode: "451",
    accountNumber: "7189452018",
    accountHolder: "Yayasan Ngaji Connect Indonesia",
    isPrimary: true,
  };

  if (!process.env.DATABASE_URL) {
    return {
      configured: false,
      settings: {
        name: "NgajiConnect",
        tagline: "Privat Online & Offline • Terukur & Amanah",
        whatsapp: DEFAULT_ADMIN_WA,
        themeId: "emerald_gold",
        logoConfig: DEFAULT_LOGO_CONFIG,
        areaOffline: DEFAULT_AREA_OFFLINE,
        honorPerSantriBulan: 120000,
        reminderDayStart: 1,
        waGroups: DEFAULT_WA_GROUPS,
      },
      bsi: defaultBank,
      banks: [defaultBank],
      programs: DEFAULT_PORTAL_PROGRAMS.map((p, idx) => ({
        id: `prog-${idx + 1}`,
        name: p.name,
        kind: p.kind,
        description: p.description,
        monthlyFee: p.monthlyFee,
        learningMethods: [...p.learningMethods],
        indicators: [...p.indicators],
        sortOrder: p.sortOrder,
      })),
    };
  }

  const db = getDb();
  await db.execute(sql`insert into organization_settings(id) values(1) on conflict do nothing`);
  await ensureFourPrograms(db);

  const orgRow = (
    await db.execute(
      sql`select name,tagline,whatsapp,theme_id,logo_config,area_offline,honor_per_santri_bulan,reminder_day_start,wa_groups from organization_settings where id=1`,
    )
  ).rows[0];

  const bankRows = (
    await db.execute(
      sql`select id,bank_name,bank_code,account_number,account_holder,is_primary
          from bank_accounts
          where active=true
          order by is_primary desc, created_at asc`,
    )
  ).rows;

  const programRows = (
    await db.execute(
      sql`select id,name,kind,description,monthly_fee,learning_methods,indicators,sort_order
          from programs
          where active=true
          order by sort_order asc, created_at asc`,
    )
  ).rows;

  const themeCandidate = String(orgRow?.theme_id ?? "emerald_gold");
  const themeId: ThemeId = Object.hasOwn(THEME_PRESETS, themeCandidate)
    ? (themeCandidate as ThemeId)
    : "emerald_gold";

  const logoCfg = {
    ...DEFAULT_LOGO_CONFIG,
    ...parseJsonField<Partial<LogoConfig>>(orgRow?.logo_config, {}),
  };

  const waGroups = {
    ...DEFAULT_WA_GROUPS,
    ...parseJsonField<Partial<WaGroupsConfig>>(orgRow?.wa_groups, {}),
  };

  const banks: PortalBankInfo[] =
    bankRows.length > 0
      ? bankRows.map((b, idx) => ({
          id: String(b.id),
          bankName: String(b.bank_name),
          bankCode: String(b.bank_code || "451"),
          accountNumber: String(b.account_number),
          accountHolder: String(b.account_holder),
          isPrimary: Boolean(b.is_primary) || idx === 0,
        }))
      : [defaultBank];

  return {
    configured: Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET),
    settings: {
      name: String(orgRow?.name || "NgajiConnect"),
      tagline: String(orgRow?.tagline || "Privat Online & Offline • Terukur & Amanah"),
      whatsapp: String(orgRow?.whatsapp || DEFAULT_ADMIN_WA),
      themeId,
      logoConfig: logoCfg,
      areaOffline: String(orgRow?.area_offline || DEFAULT_AREA_OFFLINE),
      honorPerSantriBulan: Number(orgRow?.honor_per_santri_bulan ?? 120000),
      reminderDayStart: Number(orgRow?.reminder_day_start ?? 1),
      waGroups,
    },
    bsi: banks[0],
    banks,
    programs: programRows.map((p, idx): PortalProgram => {
      const inds = parseJsonField<string[]>(p.indicators, []);
      return {
        id: String(p.id),
        name: String(p.name),
        kind: String(p.kind),
        description: String(p.description ?? ""),
        monthlyFee: Number(p.monthly_fee ?? 150000),
        learningMethods: parseLearningMethods(p.learning_methods),
        indicators:
          inds.length >= 3
            ? inds.slice(0, 3)
            : [...DEFAULT_PORTAL_PROGRAMS[idx % DEFAULT_PORTAL_PROGRAMS.length].indicators],
        sortOrder: Number(p.sort_order ?? idx + 1),
      };
    }),
  };
}

const registerSantriSchema = z.object({
  name: z.string().trim().min(2, "Nama santri minimal 2 karakter").max(160),
  gender: z.enum(["Putra", "Putri", "LAKI_LAKI", "PEREMPUAN"]),
  email: z
    .string()
    .trim()
    .email("Format email pribadi tidak valid")
    .max(254)
    .optional()
    .or(z.literal("")),
  ageCategory: z.string().trim().min(1).max(60).default("Anak / Pelajar"),
  learningMode: z.string().trim().min(2).max(40).default("Online"),
  programId: z.string().trim().min(1),
  onlinePlatform: z.string().trim().max(40).optional().default("Google Meet"),
  whatsapp: z.string().trim().min(7, "Nomor WhatsApp aktif wajib diisi").max(25),
  domicile: z.string().trim().min(2, "Domisili wajib diisi").max(160),
  homeAddress: z.string().trim().max(500).optional().default(""),
  mapsUrl: z.string().trim().max(1000).optional().default(""),
  meetingsPerWeek: z.coerce.number().int().min(1).max(7).optional().default(2),
  scheduleDays: z.array(z.coerce.number().int().min(1).max(7)).optional().default([]),
  scheduleTime: z.string().trim().max(10).optional().default(""),
  schedulePreference: z.string().trim().min(2, "Preferensi jadwal wajib diisi").max(160),
  customPassword: z.string().optional(),
  website: z.string().max(100).optional(),
});

export async function registerSantriPublic(input: unknown, ip: string) {
  const data = registerSantriSchema.parse(input);
  if (data.website) fail(400, "Permintaan tidak valid");
  if (data.learningMode === "Offline" && data.homeAddress.length < 10) fail(400, "Alamat rumah lengkap wajib diisi untuk belajar offline (minimal 10 karakter)");
  if (data.mapsUrl && !isAllowedMapsUrl(data.mapsUrl)) fail(400, "Gunakan tautan berbagi Google Maps yang aman (https://)");
  await rateLimit(`pub-reg-santri:${ip}`, 25, 15);

  const phone = normalizePhone(data.whatsapp);
  const publicData = await getPublicPortalData();
  const program =
    publicData.programs.find((p) => p.id === data.programId) ?? publicData.programs[0];
  if (!program) fail(400, "Program belum tersedia");
  const allowedMethods = program.learningMethods.length > 0 ? program.learningMethods : ["Online", "Offline"];
  if (!allowedMethods.includes(data.learningMode)) fail(400, "Metode belajar tidak tersedia untuk program ini");

  const chosenPassword = data.customPassword?.trim()
    ? passwordSchema.parse(data.customPassword.trim())
    : generateAutoPassword(data.name);

  const domainSlug = getBrandDomainSlug(publicData.settings.name);
  const dbGender = toDbGender(data.gender);
  const uiGender = toUiGender(dbGender);
  const db = getDb();

  const existingUsers = (
    await db.execute(sql`select username, email from users`)
  ).rows;
  const taken: string[] = [];
  for (const row of existingUsers) {
    if (row.username) taken.push(String(row.username));
    if (row.email) taken.push(String(row.email));
  }
  const autoIdentity = buildAutoIdentity(data.name, domainSlug, taken);
  const customEmail = data.email?.trim().toLowerCase() || "";
  if (customEmail && taken.some((t) => t.toLowerCase() === customEmail)) {
    fail(409, "Email pribadi tersebut sudah terdaftar pada akun lain.");
  }
  const username = autoIdentity.username;
  const email = customEmail || autoIdentity.email;

  const scheduleDays =
    data.scheduleDays.length > 0
      ? [...new Set(data.scheduleDays)].sort((a, b) => a - b)
      : parseWeekdaysFromText(data.schedulePreference);
  const scheduleTime =
    data.scheduleTime && /^([01]?\d|2[0-3]):[0-5]\d$/.test(data.scheduleTime)
      ? data.scheduleTime.padStart(5, "0")
      : extractTimeFromSchedule(data.schedulePreference);
  const meetingsPerWeek = Math.max(1, Math.min(7, data.meetingsPerWeek || scheduleDays.length || 2));

  const passwordHash = await hashPassword(chosenPassword);
  const passwordEncrypted = encryptPassword(chosenPassword);
  const period = currentJakartaPeriod();
  const today = jakartaDate();

  const created = await db.transaction(async (tx) => {
    const user = (
      await tx.execute(
        sql`insert into users (name, username, email, password_hash, password_encrypted, role, active, must_change_password, whatsapp)
            values (${data.name}, ${username}, ${email}, ${passwordHash}, ${passwordEncrypted}, 'SANTRI', true, false, ${phone})
            returning id`,
      )
    ).rows[0];
    const userId = String(user.id);
    const studentCode = `NC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const guardianName =
      data.ageCategory === "Dewasa / Pekerja" ? data.name : `Wali ${data.name}`;

    const student = (
      await tx.execute(
        sql`insert into student_profiles (
              user_id, student_code, gender, guardian_name, whatsapp, start_date,
              level, program_id, age_category, learning_mode, online_platform,
              learning_link, schedule_preference, meetings_per_week, schedule_days,
              schedule_time, domicile, home_address, maps_url, monthly_fee, custom_fee_enabled, status
            )
            values (
              ${userId}, ${studentCode}, ${dbGender}, ${guardianName}, ${phone}, ${today}::date,
              ${program.name}, ${program.id}, ${data.ageCategory}, ${data.learningMode},
              ${data.learningMode === "Online" ? data.onlinePlatform || "Google Meet" : null},
              '', ${data.schedulePreference}, ${meetingsPerWeek}, ${JSON.stringify(scheduleDays)}::jsonb,
              ${scheduleTime}, ${data.domicile}, ${data.learningMode === "Offline" ? data.homeAddress : null}, ${data.learningMode === "Offline" ? data.mapsUrl || null : null}, ${program.monthlyFee}, false, 'AKTIF'
            )
            returning id`,
      )
    ).rows[0];
    const studentId = String(student.id);

    const invNumber = `INV-${period}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const dueDate = `${period}-${String(Math.min(28, Math.max(1, publicData.settings.reminderDayStart + 9))).padStart(2, "0")}`;
    await tx.execute(
      sql`insert into invoices (number, student_id, period, amount, discount, paid, due_date, status, bank_name, ui_status)
          values (${invNumber}, ${studentId}, ${period}, ${program.monthlyFee}, 0, 0, ${dueDate}::date, 'BELUM_BAYAR', ${publicData.bsi.bankName}, 'BELUM_BAYAR')`,
    );

    await audit(tx, userId, "PUBLIC_SANTRI_REGISTERED", "student_profiles", studentId, {
      program: program.name,
      gender: uiGender,
      mode: data.learningMode,
      meetingsPerWeek,
    });

    return { studentId, userId };
  });

  await establishSession(created.userId, false);

  const waGroupUrl =
    uiGender === "Putra"
      ? publicData.settings.waGroups.santriPutra
      : publicData.settings.waGroups.santriPutri;

  const registrationWaMessage = buildRegistrationSummaryWaMessage({
    brandName: publicData.settings.name,
    name: data.name,
    gender: uiGender,
    email,
    username,
    password: chosenPassword,
    programName: program.name,
    learningMode: data.learningMode,
    meetingsPerWeek,
    schedulePreference: data.schedulePreference,
    domicile: data.domicile,
    homeAddress: data.learningMode === "Offline" ? data.homeAddress : "",
    mapsUrl: data.learningMode === "Offline" ? data.mapsUrl : "",
    whatsapp: phone,
    waGroupUrl,
    adminWa: publicData.settings.whatsapp || DEFAULT_ADMIN_WA,
  });

  const waDispatch = await sendDirectWhatsAppText(phone, registrationWaMessage);
  await db
    .execute(
      sql`insert into wa_reminder_logs (reminder_date, kind, target, summary, created_by)
          values (
            ${today}::date,
            ${waDispatch.sent ? "AUTO_REGISTRASI_SANTRI" : "REGISTRASI_SANTRI_MANUAL"},
            ${`${data.name} (${phone})`},
            ${waDispatch.sent ? `WA otomatis terkirim via ${waDispatch.provider}` : `Siap kirim manual (${waDispatch.error ?? "MANUAL"})`},
            ${created.userId}
          )`,
    )
    .catch(() => undefined);

  return {
    id: created.studentId,
    userId: created.userId,
    name: data.name,
    gender: uiGender,
    email,
    username,
    password: chosenPassword,
    programName: program.name,
    learningMode: data.learningMode,
    meetingsPerWeek,
    scheduleDays,
    scheduleTime,
    waGroupUrl,
    registrationWaMessage,
    waDispatch,
  };
}

const registerPengajarSchema = z.object({
  name: z.string().trim().min(2, "Nama pengajar minimal 2 karakter").max(160),
  gender: z.enum(["Putra", "Putri", "LAKI_LAKI", "PEREMPUAN"]),
  email: z
    .string()
    .trim()
    .email("Format email pribadi tidak valid")
    .max(254)
    .optional()
    .or(z.literal("")),
  whatsapp: z.string().trim().min(7, "Nomor WhatsApp aktif wajib diisi").max(25),
  domicile: z.string().trim().min(2, "Domisili wajib diisi").max(160),
  inviteCode: z.string().trim().min(3, "Kode undangan wajib diisi").max(60),
  bankName: z.string().trim().min(2, "Nama bank wajib diisi").max(100),
  bankAccountNumber: z.string().trim().min(4, "Nomor rekening wajib diisi").max(50),
  bankAccountHolder: z.string().trim().min(2, "Atas nama wajib diisi").max(160),
  customPassword: z.string().optional(),
  website: z.string().max(100).optional(),
});

export async function registerPengajarPublic(input: unknown, ip: string) {
  const data = registerPengajarSchema.parse(input);
  if (data.website) fail(400, "Permintaan tidak valid");
  await rateLimit(`pub-reg-pengajar:${ip}`, 20, 15);

  const phone = normalizePhone(data.whatsapp);
  const publicData = await getPublicPortalData();
  const dbGender = toDbGender(data.gender);
  const uiGender = toUiGender(dbGender);
  const db = getDb();

  const invite = (
    await db.execute(
      sql`select id, invite_code, gender_target, active from teacher_invites where lower(invite_code)=lower(${data.inviteCode}) and active=true limit 1`,
    )
  ).rows[0];
  if (!invite) {
    fail(400, "Kode undangan pengajar tidak valid atau sudah dinonaktifkan Admin.");
  }
  if (String(invite.gender_target) !== dbGender) {
    fail(
      400,
      `Kode undangan ini khusus pengajar ${toUiGender(String(invite.gender_target))}.`,
    );
  }

  const chosenPassword = data.customPassword?.trim()
    ? passwordSchema.parse(data.customPassword.trim())
    : generateAutoPassword(data.name);

  const domainSlug = getBrandDomainSlug(publicData.settings.name);
  const existingUsers = (await db.execute(sql`select username, email from users`)).rows;
  const taken: string[] = [];
  for (const row of existingUsers) {
    if (row.username) taken.push(String(row.username));
    if (row.email) taken.push(String(row.email));
  }
  const autoIdentity = buildAutoIdentity(data.name, domainSlug, taken);
  const customEmail = data.email?.trim().toLowerCase() || "";
  if (customEmail && taken.some((t) => t.toLowerCase() === customEmail)) {
    fail(409, "Email pribadi tersebut sudah terdaftar pada akun lain.");
  }
  const username = autoIdentity.username;
  const email = customEmail || autoIdentity.email;

  const prefix = uiGender === "Putra" ? "UST" : "USTZ";
  const cleanFirst =
    data.name
      .replace(/ustadzah|ustadz/gi, "")
      .trim()
      .split(/\s+/)[0]
      ?.toUpperCase()
      .replace(/[^A-Z]/g, "") || "PENGAJAR";
  const teacherCode = `${prefix}-${cleanFirst.slice(0, 12)}-${Math.floor(10 + Math.random() * 89)}`;

  const passwordHash = await hashPassword(chosenPassword);
  const passwordEncrypted = encryptPassword(chosenPassword);
  const period = currentJakartaPeriod();
  const today = jakartaDate();
  const rate = publicData.settings.honorPerSantriBulan;

  const created = await db.transaction(async (tx) => {
    const user = (
      await tx.execute(
        sql`insert into users (name, username, email, password_hash, password_encrypted, role, active, must_change_password, whatsapp)
            values (${data.name}, ${username}, ${email}, ${passwordHash}, ${passwordEncrypted}, 'PENGAJAR', true, false, ${phone})
            returning id`,
      )
    ).rows[0];
    const userId = String(user.id);

    const teacher = (
      await tx.execute(
        sql`insert into teacher_profiles (user_id, teacher_code, gender, domicile, registration_source, bank_name, bank_account_number, bank_account_holder, specialization)
            values (${userId}, ${teacherCode}, ${dbGender}, ${data.domicile}, ${`Undangan (${String(invite.invite_code)})`}, ${data.bankName}, ${data.bankAccountNumber}, ${data.bankAccountHolder}, 'Ngaji Privat Online & Offline')
            returning id`,
      )
    ).rows[0];
    const teacherId = String(teacher.id);

    await tx.execute(
      sql`insert into teacher_payrolls (teacher_id, period, status, binaan_count, rate_per_student, base_salary, bonus_amount, total_salary)
          values (${teacherId}, ${period}, 'BELUM_DIGAJI', 0, ${rate}, 0, 0, 0)
          on conflict (teacher_id, period) do nothing`,
    );

    await audit(tx, userId, "PUBLIC_PENGAJAR_REGISTERED", "teacher_profiles", teacherId, {
      inviteCode: String(invite.invite_code),
      gender: uiGender,
    });

    return { teacherId, userId };
  });

  await establishSession(created.userId, false);

  const waGroupPengajar =
    uiGender === "Putra"
      ? publicData.settings.waGroups.pengajarPutra
      : publicData.settings.waGroups.pengajarPutri;
  const waGroupSantri =
    uiGender === "Putra"
      ? publicData.settings.waGroups.santriPutra
      : publicData.settings.waGroups.santriPutri;

  const registrationWaMessage = buildPengajarRegistrationSummaryWaMessage({
    brandName: publicData.settings.name,
    name: data.name,
    gender: uiGender,
    teacherCode,
    email,
    username,
    password: chosenPassword,
    domicile: data.domicile,
    whatsapp: phone,
    bankName: data.bankName,
    bankAccountNumber: data.bankAccountNumber,
    bankAccountHolder: data.bankAccountHolder,
    waGroupPengajar,
    waGroupSantri,
    adminWa: publicData.settings.whatsapp || DEFAULT_ADMIN_WA,
  });

  const waDispatch = await sendDirectWhatsAppText(phone, registrationWaMessage);
  await db
    .execute(
      sql`insert into wa_reminder_logs (reminder_date, kind, target, summary, created_by)
          values (
            ${today}::date,
            ${waDispatch.sent ? "AUTO_REGISTRASI_PENGAJAR" : "REGISTRASI_PENGAJAR_MANUAL"},
            ${`${data.name} (${phone})`},
            ${waDispatch.sent ? `WA otomatis terkirim via ${waDispatch.provider}` : `Siap kirim manual (${waDispatch.error ?? "MANUAL"})`},
            ${created.userId}
          )`,
    )
    .catch(() => undefined);

  return {
    id: created.teacherId,
    userId: created.userId,
    name: data.name,
    gender: uiGender,
    email,
    username,
    password: chosenPassword,
    teacherCode,
    waGroupPengajar,
    waGroupSantri,
    registrationWaMessage,
    waDispatch,
  };
}

function mapSessionEvalRow(r: Record<string, unknown>): SessionEvaluationItem {
  const scores = parseJsonField<number[]>(r.indicator_scores, [80, 80, 80]);
  return {
    id: String(r.id),
    studentId: String(r.student_id),
    teacherId: String(r.teacher_id),
    sessionDate: String(r.session_date),
    material: String(r.material),
    attendance: String(r.attendance || "Hadir"),
    indicatorScores: scores.map((v) => Number(v) || 0),
    averageScore: Number(r.average_score || 0),
    notes: String(r.notes ?? ""),
  };
}

export async function runDailyScheduleReminders(
  actorId?: string,
  opts: { force?: boolean } = {},
) {
  const db = getDb();
  const publicData = await getPublicPortalData();
  const today = jakartaDate();
  const todayIso = currentJakartaWeekdayIso(today);
  const todayLabel = formatWeekdaysLabel([todayIso]) || "Hari Ini";
  const programMap = new Map(publicData.programs.map((p) => [p.id, p]));
  const adminWa = publicData.settings.whatsapp || DEFAULT_ADMIN_WA;

  const pairRows = (
    await db.execute(
      sql`select sp.id as student_id, su.name as student_name,
                 coalesce(sp.whatsapp, su.whatsapp) as student_wa,
                 sp.program_id, sp.level, sp.learning_mode, sp.learning_link,
                 sp.domicile, sp.home_address, sp.maps_url, sp.meetings_per_week, sp.schedule_days,
                 sp.schedule_time, sp.schedule_preference,
                 tp.id as teacher_id, tu.name as teacher_name, tu.whatsapp as teacher_wa
          from teacher_students ts
          join student_profiles sp on sp.id = ts.student_id
          join users su on su.id = sp.user_id
          join teacher_profiles tp on tp.id = ts.teacher_id
          join users tu on tu.id = tp.user_id
          where su.active = true and tu.active = true and sp.status = 'AKTIF'
          order by sp.schedule_time asc, su.name asc`,
    )
  ).rows;

  const existingLogs = (
    await db.execute(
      sql`select kind, target from wa_reminder_logs
          where reminder_date = ${today}::date
            and kind in ('AUTO_JADWAL_SANTRI', 'AUTO_JADWAL_PENGAJAR')`,
    )
  ).rows;
  const sentKeys = new Set(existingLogs.map((l) => `${String(l.kind)}::${String(l.target)}`));

  let matchedPairs = 0;
  let sentCount = 0;
  let manualCount = 0;
  let skippedCount = 0;

  const items: {
    studentId: string;
    studentName: string;
    teacherName: string;
    timeLabel: string;
    studentStatus: string;
    teacherStatus: string;
    studentWaUrl: string;
    teacherWaUrl: string;
  }[] = [];

  for (const row of pairRows) {
    const days = parseScheduleDays(row.schedule_days, row.schedule_preference ? String(row.schedule_preference) : null);
    if (!days.includes(todayIso)) continue;
    matchedPairs++;

    const studentName = String(row.student_name);
    const teacherName = String(row.teacher_name);
    const studentWa = row.student_wa ? String(row.student_wa) : "";
    const teacherWa = row.teacher_wa ? String(row.teacher_wa) : "";
    const prog = row.program_id ? programMap.get(String(row.program_id)) : undefined;
    const programName = prog?.name ?? String(row.level ?? "Ngaji Privat");
    const learningMode = String(row.learning_mode || "Online");
    const meetingsPerWeek = Number(row.meetings_per_week ?? (days.length || 2));
    const timeLabel = row.schedule_time
      ? String(row.schedule_time)
      : extractTimeFromSchedule(row.schedule_preference ? String(row.schedule_preference) : "");

    const studentMsg = buildScheduleReminderWaMessage({
      brandName: publicData.settings.name,
      recipientRole: "SANTRI",
      recipientName: studentName,
      partnerName: teacherName,
      programName,
      learningMode,
      meetingsPerWeek,
      dayLabel: todayLabel,
      timeLabel,
      learningLink: row.learning_link ? String(row.learning_link) : null,
      domicile: row.domicile ? String(row.domicile) : null,
      homeAddress: row.home_address ? String(row.home_address) : null,
      mapsUrl: row.maps_url ? String(row.maps_url) : null,
      adminWa,
    });

    const teacherMsg = buildScheduleReminderWaMessage({
      brandName: publicData.settings.name,
      recipientRole: "PENGAJAR",
      recipientName: teacherName,
      partnerName: studentName,
      programName,
      learningMode,
      meetingsPerWeek,
      dayLabel: todayLabel,
      timeLabel,
      learningLink: row.learning_link ? String(row.learning_link) : null,
      domicile: row.domicile ? String(row.domicile) : null,
      homeAddress: row.home_address ? String(row.home_address) : null,
      mapsUrl: row.maps_url ? String(row.maps_url) : null,
      adminWa,
    });

    const studentTarget = `${studentName} (${studentWa || "tanpa WA"})`;
    const teacherTarget = `${teacherName} → ${studentName}`;
    const studentDigits = normalizeWaDigits(studentWa);
    const teacherDigits = normalizeWaDigits(teacherWa);
    let studentWaUrl = studentDigits
      ? `https://wa.me/${studentDigits}?text=${encodeURIComponent(studentMsg)}`
      : `https://wa.me/?text=${encodeURIComponent(studentMsg)}`;
    let teacherWaUrl = teacherDigits
      ? `https://wa.me/${teacherDigits}?text=${encodeURIComponent(teacherMsg)}`
      : `https://wa.me/?text=${encodeURIComponent(teacherMsg)}`;

    let studentStatus = "SKIPPED";
    if (opts.force || !sentKeys.has(`AUTO_JADWAL_SANTRI::${studentTarget}`)) {
      const res = await sendDirectWhatsAppText(studentWa, studentMsg);
      studentWaUrl = res.waUrl;
      if (res.sent) {
        sentCount++;
        studentStatus = `SENT:${res.provider}`;
        await db.execute(
          sql`insert into wa_reminder_logs (reminder_date, kind, target, summary, created_by)
              values (${today}::date, 'AUTO_JADWAL_SANTRI', ${studentTarget}, ${`Pengingat jadwal ${todayLabel} ${timeLabel} WIB via ${res.provider}`}, ${actorId ?? null})`,
        );
      } else {
        manualCount++;
        studentStatus = res.error ?? "MANUAL";
      }
    } else {
      skippedCount++;
    }

    let teacherStatus = "SKIPPED";
    if (opts.force || !sentKeys.has(`AUTO_JADWAL_PENGAJAR::${teacherTarget}`)) {
      const res = await sendDirectWhatsAppText(teacherWa, teacherMsg);
      teacherWaUrl = res.waUrl;
      if (res.sent) {
        sentCount++;
        teacherStatus = `SENT:${res.provider}`;
        await db.execute(
          sql`insert into wa_reminder_logs (reminder_date, kind, target, summary, created_by)
              values (${today}::date, 'AUTO_JADWAL_PENGAJAR', ${teacherTarget}, ${`Pengingat mengajar ${todayLabel} ${timeLabel} WIB via ${res.provider}`}, ${actorId ?? null})`,
        );
      } else {
        manualCount++;
        teacherStatus = res.error ?? "MANUAL";
      }
    } else {
      skippedCount++;
    }

    items.push({
      studentId: String(row.student_id),
      studentName,
      teacherName,
      timeLabel,
      studentStatus,
      teacherStatus,
      studentWaUrl,
      teacherWaUrl,
    });
  }

  return {
    date: today,
    weekday: todayLabel,
    gatewayConfigured: waGatewayConfigured(),
    matchedPairs,
    sentCount,
    manualCount,
    skippedCount,
    items,
  };
}

export async function getPortalDashboardData(actor: Actor) {
  const publicData = await getPublicPortalData();
  const db = getDb();
  const period = currentJakartaPeriod();
  const periodLabel = formatPeriodLabel(period);
  const programById = new Map(publicData.programs.map((p) => [p.id, p]));
  const defaultProgram = publicData.programs[0];

  const actorRow = (
    await db.execute(
      sql`select email, whatsapp, username from users where id = ${actor.id} limit 1`,
    )
  ).rows[0];
  const actorEmail = actorRow?.email ? String(actorRow.email) : "";
  const actorWhatsapp = actorRow?.whatsapp ? String(actorRow.whatsapp) : "";
  const actorUsername = actorRow?.username ? String(actorRow.username) : "";
  const waGatewayReady = waGatewayConfigured();

  if (actor.role === "SUPER_ADMIN" || actor.role === "BENDAHARA") {
    const canSeePasswords = actor.role === "SUPER_ADMIN";
    const today = jakartaDate();
    const todayIso = currentJakartaWeekdayIso(today);
    const todayLabel = formatWeekdaysLabel([todayIso]) || "Hari Ini";

    const teacherRows = (
      await db.execute(
        sql`select tp.id, tp.user_id, tp.teacher_code, tp.gender, tp.domicile, tp.registration_source,
                   tp.bank_name, tp.bank_account_number, tp.bank_account_holder, tp.specialization,
                   u.name, u.username, u.email, u.whatsapp, u.password_encrypted
            from teacher_profiles tp
            join users u on u.id = tp.user_id
            where u.active = true
            order by tp.created_at desc`,
      )
    ).rows;

    const studentRows = (
      await db.execute(
        sql`select sp.id, sp.user_id, sp.student_code, sp.gender, sp.guardian_name, sp.whatsapp,
                   sp.level, sp.program_id, sp.age_category, sp.learning_mode, sp.online_platform,
                   sp.learning_link, sp.schedule_preference, sp.meetings_per_week,
                   sp.schedule_days, sp.schedule_time, sp.domicile, sp.home_address, sp.maps_url,
                   sp.initial_achievement, sp.initial_score, sp.monthly_fee,
                   sp.custom_fee_enabled, sp.admin_fee_note, sp.status,
                   u.name, u.username, u.email, u.password_encrypted,
                   (select ts.teacher_id from teacher_students ts where ts.student_id = sp.id order by ts.created_at desc limit 1) as assigned_teacher_id
            from student_profiles sp
            join users u on u.id = sp.user_id
            where u.active = true and sp.status <> 'NONAKTIF'
            order by sp.created_at desc`,
      )
    ).rows;

    const evalRows = (
      await db.execute(
        sql`select id, student_id, teacher_id, session_date, material, attendance, indicator_scores, average_score, notes
            from session_evaluations
            order by session_date desc, created_at desc`,
      )
    ).rows;

    const invoiceRows = (
      await db.execute(
        sql`select i.id, i.number, i.student_id, i.period, i.amount, i.discount, i.paid, i.due_date,
                   i.status, i.bank_name, i.sender_name, i.proof_file_name, i.proof_data_url,
                   i.proof_uploaded_at, i.payment_note, i.admin_note, i.ui_status, i.last_reminder_sent_at
            from invoices i
            join student_profiles sp on sp.id = i.student_id
            join users u on u.id = sp.user_id
            where u.active = true and sp.status <> 'NONAKTIF'
            order by i.period desc, i.created_at desc`,
      )
    ).rows;

    const allPayrollRows = (
      await db.execute(
        sql`select p.id, p.teacher_id, p.period, p.status, p.paid_date,
                   p.binaan_count, p.rate_per_student, p.base_salary,
                   p.bonus_amount, p.total_salary, p.admin_note,
                   p.proof_file_name, p.proof_data_url, p.proof_uploaded_at,
                   tp.teacher_code, tp.gender as teacher_gender, tp.bank_name,
                   tp.bank_account_number, tp.bank_account_holder,
                   u.name as teacher_name
            from teacher_payrolls p
            join teacher_profiles tp on tp.id = p.teacher_id
            join users u on u.id = tp.user_id
            order by p.period desc, p.updated_at desc`,
      )
    ).rows;

    const inviteRows = (
      await db.execute(
        sql`select id, invite_code, label, gender_target, active, created_at
            from teacher_invites
            where active = true
            order by created_at desc`,
      )
    ).rows;

    const reminderLogRows = (
      await db.execute(
        sql`select id, reminder_date, kind, target, summary
            from wa_reminder_logs
            order by created_at desc
            limit 40`,
      )
    ).rows;

    const evalsByStudent = new Map<string, SessionEvaluationItem[]>();
    for (const r of evalRows) {
      const mapped = mapSessionEvalRow(r);
      const arr = evalsByStudent.get(mapped.studentId) ?? [];
      arr.push(mapped);
      evalsByStudent.set(mapped.studentId, arr);
    }

    const students = studentRows.map((s) => {
      const id = String(s.id);
      const prog =
        (s.program_id ? programById.get(String(s.program_id)) : undefined) ?? defaultProgram;
      const evals = evalsByStudent.get(id) ?? [];
      const autoEval = computeAutomatedEvaluation({
        sessions: evals,
        initialAchievement: s.initial_achievement ? String(s.initial_achievement) : null,
        initialScore:
          s.initial_score !== null && s.initial_score !== undefined
            ? Number(s.initial_score)
            : null,
        indicators: prog?.indicators ?? [],
      });
      const scheduleDays = parseScheduleDays(
        s.schedule_days,
        s.schedule_preference ? String(s.schedule_preference) : null,
      );
      const scheduleTime = s.schedule_time
        ? String(s.schedule_time)
        : extractTimeFromSchedule(s.schedule_preference ? String(s.schedule_preference) : "");
      return {
        id,
        userId: String(s.user_id),
        studentCode: String(s.student_code),
        name: String(s.name),
        username: String(s.username),
        email: s.email ? String(s.email) : "",
        currentPassword: canSeePasswords ? decryptPassword(s.password_encrypted) : null,
        gender: toUiGender(String(s.gender)),
        guardianName: String(s.guardian_name ?? ""),
        whatsapp: String(s.whatsapp ?? ""),
        ageCategory: String(s.age_category || "Anak / Pelajar"),
        learningMode: String(s.learning_mode || "Online"),
        onlinePlatform: String(s.online_platform || "Google Meet"),
        learningLink: String(s.learning_link ?? ""),
        schedulePreference: String(s.schedule_preference ?? ""),
        meetingsPerWeek: Number(s.meetings_per_week ?? (scheduleDays.length || 2)),
        scheduleDays,
        scheduleTime,
        domicile: String(s.domicile ?? ""),
        homeAddress: String(s.home_address ?? ""),
        mapsUrl: String(s.maps_url ?? ""),
        programId: prog?.id ?? "",
        programName: prog?.name ?? String(s.level),
        programDefaultFee: prog?.monthlyFee ?? 150000,
        monthlyFee: Number(s.monthly_fee ?? prog?.monthlyFee ?? 150000),
        customFeeEnabled: Boolean(s.custom_fee_enabled),
        adminFeeNote: String(s.admin_fee_note ?? ""),
        teacherId: s.assigned_teacher_id ? String(s.assigned_teacher_id) : "",
        initialAchievement: s.initial_achievement ? String(s.initial_achievement) : "",
        initialScore:
          s.initial_score !== null && s.initial_score !== undefined
            ? Number(s.initial_score)
            : null,
        autoEval,
      };
    });

    const currentPayrollByTeacher = new Map<string, Record<string, unknown>>();
    for (const p of allPayrollRows) {
      if (String(p.period) === period) {
        currentPayrollByTeacher.set(String(p.teacher_id), p);
      }
    }
    const rate = publicData.settings.honorPerSantriBulan;

    const teachers = teacherRows.map((t) => {
      const id = String(t.id);
      const binaan = students.filter((s) => s.teacherId === id);
      const rec = currentPayrollByTeacher.get(id);
      const isPaid = String(rec?.status) === "SUDAH_DIGAJI";
      const bonusAmount = Number(rec?.bonus_amount ?? 0);
      const storedBase = Number(rec?.base_salary ?? 0);
      const storedTotal = Number(rec?.total_salary ?? 0);
      const liveBase = binaan.length * rate;
      const baseSalary = isPaid && storedBase > 0 ? storedBase : liveBase;
      const totalSalary = isPaid && storedTotal > 0 ? storedTotal : baseSalary + bonusAmount;
      const usedRate = isPaid && Number(rec?.rate_per_student ?? 0) > 0 ? Number(rec?.rate_per_student) : rate;
      const usedCount = isPaid && Number(rec?.binaan_count ?? 0) > 0 ? Number(rec?.binaan_count) : binaan.length;
      return {
        id,
        userId: String(t.user_id),
        teacherCode: String(t.teacher_code ?? ""),
        name: String(t.name),
        username: String(t.username),
        email: t.email ? String(t.email) : "",
        currentPassword: canSeePasswords ? decryptPassword(t.password_encrypted) : null,
        gender: toUiGender(String(t.gender)),
        whatsapp: String(t.whatsapp ?? ""),
        domicile: String(t.domicile ?? ""),
        registrationSource: String(t.registration_source ?? "Didaftarkan Admin"),
        bankName: String(t.bank_name ?? ""),
        bankAccountNumber: String(t.bank_account_number ?? ""),
        bankAccountHolder: String(t.bank_account_holder ?? ""),
        binaanCount: binaan.length,
        binaanNames: binaan.map((b) => b.name),
        salary: {
          period,
          status: String(rec?.status || "BELUM_DIGAJI"),
          statusLabel: isPaid ? "Sudah Digaji" : "Belum Digaji",
          paidDate: rec?.paid_date ? String(rec.paid_date) : "",
          bonusAmount,
          ratePerStudent: usedRate,
          binaanCount: usedCount,
          baseSalary,
          totalSalary,
          adminNote: String(rec?.admin_note ?? ""),
          proofFileName: String(rec?.proof_file_name ?? ""),
          proofDataUrl: String(rec?.proof_data_url ?? ""),
          proofUploadedAt: String(rec?.proof_uploaded_at ?? ""),
        },
      };
    });

    const teacherById = new Map(teachers.map((t) => [t.id, t]));
    const payrollHistory = allPayrollRows.map((p) => {
      const tid = String(p.teacher_id);
      const t = teacherById.get(tid);
      const recPeriod = String(p.period);
      const bonusAmount = Number(p.bonus_amount ?? 0);
      const binaanCount = Number(p.binaan_count ?? 0) || (t?.binaanCount ?? 0);
      const ratePerStudent = Number(p.rate_per_student ?? 0) || rate;
      const baseSalary = Number(p.base_salary ?? 0) || binaanCount * ratePerStudent;
      const totalSalary = Number(p.total_salary ?? 0) || baseSalary + bonusAmount;
      const status = String(p.status || "BELUM_DIGAJI");
      return {
        id: String(p.id),
        teacherId: tid,
        teacherCode: String(p.teacher_code ?? ""),
        teacherName: String(p.teacher_name ?? t?.name ?? "Pengajar"),
        teacherGender: toUiGender(String(p.teacher_gender ?? "LAKI_LAKI")),
        bankName: String(p.bank_name ?? ""),
        bankAccountNumber: String(p.bank_account_number ?? ""),
        bankAccountHolder: String(p.bank_account_holder ?? ""),
        period: recPeriod,
        periodLabel: formatPeriodLabel(recPeriod),
        status,
        statusLabel: status === "SUDAH_DIGAJI" ? "Sudah Digaji" : "Belum Digaji",
        paidDate: p.paid_date ? String(p.paid_date) : "",
        binaanCount,
        ratePerStudent,
        baseSalary,
        bonusAmount,
        totalSalary,
        adminNote: String(p.admin_note ?? ""),
        proofFileName: String(p.proof_file_name ?? ""),
        proofDataUrl: String(p.proof_data_url ?? ""),
        proofUploadedAt: String(p.proof_uploaded_at ?? ""),
      };
    });

    const studentMap = new Map(students.map((s) => [s.id, s]));
    const invoices = invoiceRows.map((i) => {
      const s = studentMap.get(String(i.student_id));
      const invPeriod = String(i.period);
      return {
        id: String(i.id),
        number: String(i.number),
        studentId: String(i.student_id),
        studentName: s?.name ?? "Santri",
        studentGender: s?.gender ?? ("Putra" as UiGender),
        studentWhatsapp: s?.whatsapp ?? "",
        guardianName: s?.guardianName ?? "",
        programName: s?.programName ?? "",
        learningMode: s?.learningMode ?? "Online",
        period: invPeriod,
        periodLabel: formatPeriodLabel(invPeriod),
        amount: Number(i.amount),
        discount: Number(i.discount ?? 0),
        paid: Number(i.paid ?? 0),
        status: String(i.status),
        uiStatus: String(i.ui_status || i.status),
        statusLabel: mapInvoiceStatusLabel(String(i.status), i.ui_status ? String(i.ui_status) : null),
        bankName: String(i.bank_name || publicData.bsi.bankName),
        senderName: String(i.sender_name ?? ""),
        proofFileName: String(i.proof_file_name ?? ""),
        proofDataUrl: String(i.proof_data_url ?? ""),
        proofUploadedAt: String(i.proof_uploaded_at ?? ""),
        paymentNote: String(i.payment_note ?? ""),
        adminNote: String(i.admin_note ?? ""),
        lastReminderSentAt: String(i.last_reminder_sent_at ?? ""),
      };
    });

    // Build monthly & overall finance recap (pendapatan iuran vs pengeluaran gaji pengajar)
    const periodSet = new Set<string>([period]);
    for (const inv of invoices) periodSet.add(inv.period);
    for (const pr of payrollHistory) periodSet.add(pr.period);
    const sortedPeriods = [...periodSet].sort((a, b) => b.localeCompare(a));

    const periodRecaps = sortedPeriods.map((pCode) => {
      const pInvoices = invoices.filter((i) => i.period === pCode);
      const pPayrolls = payrollHistory.filter(
        (pr) => pr.period === pCode && pr.status === "SUDAH_DIGAJI",
      );
      let totalBilled = 0;
      let totalIncome = 0;
      let paidInvoiceCount = 0;
      let waitingInvoiceCount = 0;
      let unpaidInvoiceCount = 0;

      for (const inv of pInvoices) {
        const net = Math.max(0, inv.amount - inv.discount);
        totalBilled += net;
        if (inv.status === "LUNAS" || inv.uiStatus === "LUNAS") {
          paidInvoiceCount++;
          totalIncome += inv.paid > 0 ? inv.paid : net;
        } else if (inv.uiStatus === "MENUNGGU_VERIFIKASI") {
          waitingInvoiceCount++;
          totalIncome += inv.paid;
        } else {
          unpaidInvoiceCount++;
          totalIncome += inv.paid;
        }
      }

      const totalPayrollExpense = pPayrolls.reduce((sum, pr) => sum + pr.totalSalary, 0);
      const totalReceivable = Math.max(0, totalBilled - totalIncome);

      return {
        period: pCode,
        periodLabel: formatPeriodLabel(pCode),
        invoiceCount: pInvoices.length,
        paidInvoiceCount,
        waitingInvoiceCount,
        unpaidInvoiceCount,
        totalBilled,
        totalIncome,
        totalReceivable,
        paidTeacherCount: pPayrolls.length,
        totalPayrollExpense,
        netCashflow: totalIncome - totalPayrollExpense,
      };
    });

    const overallRecap = periodRecaps.reduce(
      (acc, item) => ({
        totalBilled: acc.totalBilled + item.totalBilled,
        totalIncome: acc.totalIncome + item.totalIncome,
        totalReceivable: acc.totalReceivable + item.totalReceivable,
        totalPayrollExpense: acc.totalPayrollExpense + item.totalPayrollExpense,
        netCashflow: acc.netCashflow + item.netCashflow,
        totalPaidInvoices: acc.totalPaidInvoices + item.paidInvoiceCount,
        totalWaitingInvoices: acc.totalWaitingInvoices + item.waitingInvoiceCount,
        totalUnpaidInvoices: acc.totalUnpaidInvoices + item.unpaidInvoiceCount,
        totalPaidPayrolls: acc.totalPaidPayrolls + item.paidTeacherCount,
      }),
      {
        totalBilled: 0,
        totalIncome: 0,
        totalReceivable: 0,
        totalPayrollExpense: 0,
        netCashflow: 0,
        totalPaidInvoices: 0,
        totalWaitingInvoices: 0,
        totalUnpaidInvoices: 0,
        totalPaidPayrolls: 0,
      },
    );

    const todaySchedules = students
      .filter((s) => s.teacherId && s.scheduleDays.includes(todayIso))
      .map((s) => {
        const t = teacherById.get(s.teacherId);
        const teacherName = t?.name ?? "Pengajar";
        const adminWa = publicData.settings.whatsapp || DEFAULT_ADMIN_WA;
        const studentMsg = buildScheduleReminderWaMessage({
          brandName: publicData.settings.name,
          recipientRole: "SANTRI",
          recipientName: s.name,
          partnerName: teacherName,
          programName: s.programName,
          learningMode: s.learningMode,
          meetingsPerWeek: s.meetingsPerWeek,
          dayLabel: todayLabel,
          timeLabel: s.scheduleTime,
          learningLink: s.learningLink,
          domicile: s.domicile,
          homeAddress: s.homeAddress,
          mapsUrl: s.mapsUrl,
          adminWa,
        });
        const teacherMsg = buildScheduleReminderWaMessage({
          brandName: publicData.settings.name,
          recipientRole: "PENGAJAR",
          recipientName: teacherName,
          partnerName: s.name,
          programName: s.programName,
          learningMode: s.learningMode,
          meetingsPerWeek: s.meetingsPerWeek,
          dayLabel: todayLabel,
          timeLabel: s.scheduleTime,
          learningLink: s.learningLink,
          domicile: s.domicile,
          homeAddress: s.homeAddress,
          mapsUrl: s.mapsUrl,
          adminWa,
        });
        const sDigits = normalizeWaDigits(s.whatsapp);
        const tDigits = normalizeWaDigits(t?.whatsapp ?? "");
        return {
          studentId: s.id,
          studentName: s.name,
          studentWhatsapp: s.whatsapp,
          teacherId: s.teacherId,
          teacherName,
          teacherWhatsapp: t?.whatsapp ?? "",
          programName: s.programName,
          learningMode: s.learningMode,
          meetingsPerWeek: s.meetingsPerWeek,
          dayLabel: todayLabel,
          timeLabel: s.scheduleTime,
          studentWaUrl: sDigits
            ? `https://wa.me/${sDigits}?text=${encodeURIComponent(studentMsg)}`
            : `https://wa.me/?text=${encodeURIComponent(studentMsg)}`,
          teacherWaUrl: tDigits
            ? `https://wa.me/${tDigits}?text=${encodeURIComponent(teacherMsg)}`
            : `https://wa.me/?text=${encodeURIComponent(teacherMsg)}`,
        };
      });

    const invites = inviteRows.map((inv) => ({
      id: String(inv.id),
      inviteCode: String(inv.invite_code),
      label: String(inv.label),
      genderTarget: toUiGender(String(inv.gender_target)),
    }));

    const reminderLogs = reminderLogRows.map((log) => ({
      id: String(log.id),
      date: String(log.reminder_date),
      kind: String(log.kind),
      target: String(log.target),
      summary: String(log.summary),
    }));

    return {
      role: actor.role,
      actorName: actor.name,
      actorUsername,
      actorEmail,
      actorWhatsapp,
      waGatewayReady,
      currentPeriod: period,
      currentPeriodLabel: periodLabel,
      ...publicData,
      admin: {
        canEditSettings: actor.role === "SUPER_ADMIN",
        students,
        teachers,
        invoices,
        payrollHistory,
        financeRecap: {
          periods: periodRecaps,
          overall: overallRecap,
        },
        todaySchedules,
        invites,
        reminderLogs,
      },
    };
  }

  if (actor.role === "PENGAJAR") {
    const teacherRow = (
      await db.execute(
        sql`select tp.id, tp.user_id, tp.teacher_code, tp.gender, tp.domicile,
                   tp.bank_name, tp.bank_account_number, tp.bank_account_holder,
                   u.name, u.username, u.email, u.whatsapp
            from teacher_profiles tp
            join users u on u.id = tp.user_id
            where tp.user_id = ${actor.id}
            limit 1`,
      )
    ).rows[0];

    if (!teacherRow) {
      return {
        role: actor.role,
        actorName: actor.name,
        actorUsername,
        actorEmail,
        actorWhatsapp,
        waGatewayReady,
        currentPeriod: period,
        currentPeriodLabel: periodLabel,
        ...publicData,
      };
    }

    const teacherId = String(teacherRow.id);
    const uiGender = toUiGender(String(teacherRow.gender));

    // STRICTLY NO student fee / custom_fee_enabled / admin_fee_note exposed to PENGAJAR
    const binaanRows = (
      await db.execute(
        sql`select sp.id, sp.student_code, sp.gender, sp.program_id, sp.learning_mode,
                   sp.online_platform, sp.learning_link, sp.schedule_preference,
                   sp.meetings_per_week, sp.schedule_days, sp.schedule_time,
                   sp.domicile, sp.home_address, sp.maps_url, sp.initial_achievement, sp.initial_score, u.name
            from teacher_students ts
            join student_profiles sp on sp.id = ts.student_id
            join users u on u.id = sp.user_id
            where ts.teacher_id = ${teacherId} and u.active = true and sp.status <> 'NONAKTIF'
            order by u.name asc`,
      )
    ).rows;

    const studentIds = binaanRows.map((s) => String(s.id));
    const evalRows = studentIds.length
      ? (
          await db.execute(
            sql`select id, student_id, teacher_id, session_date, material, attendance, indicator_scores, average_score, notes
                from session_evaluations
                where student_id in (${sql.join(studentIds.map((id) => sql`${id}::uuid`), sql`, `)})
                order by session_date desc, created_at desc`,
          )
        ).rows
      : [];

    const evalsByStudent = new Map<string, SessionEvaluationItem[]>();
    const evaluations = evalRows.map((r) => {
      const mapped = mapSessionEvalRow(r);
      const list = evalsByStudent.get(mapped.studentId) ?? [];
      list.push(mapped);
      evalsByStudent.set(mapped.studentId, list);
      return mapped;
    });

    const students = binaanRows.map((s) => {
      const id = String(s.id);
      const prog =
        (s.program_id ? programById.get(String(s.program_id)) : undefined) ?? defaultProgram;
      const autoEval = computeAutomatedEvaluation({
        sessions: evalsByStudent.get(id) ?? [],
        initialAchievement: s.initial_achievement ? String(s.initial_achievement) : null,
        initialScore:
          s.initial_score !== null && s.initial_score !== undefined
            ? Number(s.initial_score)
            : null,
        indicators: prog?.indicators ?? [],
      });
      const scheduleDays = parseScheduleDays(
        s.schedule_days,
        s.schedule_preference ? String(s.schedule_preference) : null,
      );
      const scheduleTime = s.schedule_time
        ? String(s.schedule_time)
        : extractTimeFromSchedule(s.schedule_preference ? String(s.schedule_preference) : "");
      return {
        id,
        name: String(s.name),
        gender: toUiGender(String(s.gender)),
        learningMode: String(s.learning_mode || "Online"),
        onlinePlatform: String(s.online_platform || "Google Meet"),
        learningLink: String(s.learning_link ?? ""),
        schedulePreference: String(s.schedule_preference ?? ""),
        meetingsPerWeek: Number(s.meetings_per_week ?? (scheduleDays.length || 2)),
        scheduleDays,
        scheduleTime,
        domicile: String(s.domicile ?? ""),
        homeAddress: String(s.home_address ?? ""),
        mapsUrl: String(s.maps_url ?? ""),
        programId: prog?.id ?? "",
        programName: prog?.name ?? "",
        indicators: prog?.indicators ?? [...DEFAULT_PORTAL_PROGRAMS[0].indicators],
        initialAchievement: s.initial_achievement ? String(s.initial_achievement) : "",
        initialScore:
          s.initial_score !== null && s.initial_score !== undefined
            ? Number(s.initial_score)
            : null,
        autoEval,
      };
    });

    const payrollRows = (
      await db.execute(
        sql`select period, status, paid_date, binaan_count, rate_per_student, base_salary,
                   bonus_amount, total_salary, admin_note, proof_file_name, proof_data_url, proof_uploaded_at
            from teacher_payrolls
            where teacher_id = ${teacherId}
            order by period desc`,
      )
    ).rows;
    const payrollRow = payrollRows.find((r) => String(r.period) === period);

    const rate = publicData.settings.honorPerSantriBulan;
    const bonusAmount = Number(payrollRow?.bonus_amount ?? 0);
    const isPaid = String(payrollRow?.status) === "SUDAH_DIGAJI";
    const baseSalary =
      isPaid && Number(payrollRow?.base_salary ?? 0) > 0
        ? Number(payrollRow?.base_salary)
        : students.length * rate;
    const totalSalary =
      isPaid && Number(payrollRow?.total_salary ?? 0) > 0
        ? Number(payrollRow?.total_salary)
        : baseSalary + bonusAmount;

    return {
      role: actor.role,
      actorName: actor.name,
      actorUsername,
      actorEmail,
      actorWhatsapp,
      waGatewayReady,
      currentPeriod: period,
      currentPeriodLabel: periodLabel,
      ...publicData,
      pengajar: {
        id: teacherId,
        teacherCode: String(teacherRow.teacher_code ?? ""),
        name: String(teacherRow.name),
        username: String(teacherRow.username),
        email: teacherRow.email ? String(teacherRow.email) : "",
        whatsapp: teacherRow.whatsapp ? String(teacherRow.whatsapp) : "",
        gender: uiGender,
        bankName: String(teacherRow.bank_name ?? ""),
        bankAccountNumber: String(teacherRow.bank_account_number ?? ""),
        bankAccountHolder: String(teacherRow.bank_account_holder ?? ""),
        waGroupPengajar:
          uiGender === "Putra"
            ? publicData.settings.waGroups.pengajarPutra
            : publicData.settings.waGroups.pengajarPutri,
        waGroupSantri:
          uiGender === "Putra"
            ? publicData.settings.waGroups.santriPutra
            : publicData.settings.waGroups.santriPutri,
        salary: {
          status: String(payrollRow?.status || "BELUM_DIGAJI"),
          statusLabel: isPaid ? "Sudah Digaji" : "Belum Digaji",
          paidDate: payrollRow?.paid_date ? String(payrollRow.paid_date) : "",
          ratePerStudent:
            isPaid && Number(payrollRow?.rate_per_student ?? 0) > 0
              ? Number(payrollRow?.rate_per_student)
              : rate,
          binaanCount:
            isPaid && Number(payrollRow?.binaan_count ?? 0) > 0
              ? Number(payrollRow?.binaan_count)
              : students.length,
          bonusAmount,
          totalSalary,
          adminNote: String(payrollRow?.admin_note ?? ""),
          proofFileName: String(payrollRow?.proof_file_name ?? ""),
          proofDataUrl: String(payrollRow?.proof_data_url ?? ""),
          proofUploadedAt: String(payrollRow?.proof_uploaded_at ?? ""),
        },
        payrollHistory: payrollRows.map((pr) => ({
          period: String(pr.period),
          periodLabel: formatPeriodLabel(String(pr.period)),
          status: String(pr.status || "BELUM_DIGAJI"),
          statusLabel:
            String(pr.status) === "SUDAH_DIGAJI" ? "Sudah Digaji" : "Belum Digaji",
          paidDate: pr.paid_date ? String(pr.paid_date) : "",
          totalSalary:
            Number(pr.total_salary ?? 0) ||
            (Number(pr.binaan_count ?? students.length) * Number(pr.rate_per_student ?? rate) +
              Number(pr.bonus_amount ?? 0)),
          bonusAmount: Number(pr.bonus_amount ?? 0),
          proofFileName: String(pr.proof_file_name ?? ""),
          proofDataUrl: String(pr.proof_data_url ?? ""),
        })),
        students,
        evaluations,
      },
    };
  }

  // SANTRI or ORANG_TUA: scoped strictly via studentScope
  // STRICTLY NO custom_fee_enabled or admin_fee_note exposed to SANTRI / ORANG_TUA
  const studentRows = (
    await db.execute(
      sql`select sp.id, sp.user_id, sp.student_code, sp.gender, sp.guardian_name, sp.whatsapp,
                 sp.level, sp.program_id, sp.learning_mode, sp.online_platform, sp.learning_link,
                 sp.schedule_preference, sp.meetings_per_week, sp.schedule_days, sp.schedule_time,
                 sp.domicile, sp.initial_achievement, sp.initial_score,
                 u.name, u.username, u.email,
                 (select tu.name from teacher_students ts join teacher_profiles tp on tp.id=ts.teacher_id join users tu on tu.id=tp.user_id where ts.student_id=sp.id order by ts.created_at desc limit 1) as teacher_name
          from student_profiles sp
          join users u on u.id = sp.user_id
          where u.active = true and sp.status <> 'NONAKTIF' and ${studentScope(actor, sql`sp.id`)}
          order by sp.created_at desc`,
    )
  ).rows;

  const firstStudent = studentRows[0];
  if (!firstStudent) {
    return {
      role: actor.role,
      actorName: actor.name,
      actorUsername,
      actorEmail,
      actorWhatsapp,
      waGatewayReady,
      currentPeriod: period,
      currentPeriodLabel: periodLabel,
      ...publicData,
    };
  }
  const studentId = String(firstStudent.id);
  const prog =
    (firstStudent.program_id ? programById.get(String(firstStudent.program_id)) : undefined) ??
    defaultProgram;

  const evalRows = (
    await db.execute(
      sql`select id, student_id, teacher_id, session_date, material, attendance, indicator_scores, average_score, notes
          from session_evaluations
          where student_id = ${studentId}
          order by session_date desc, created_at desc`,
    )
  ).rows;
  const evaluations = evalRows.map(mapSessionEvalRow);
  const autoEval = computeAutomatedEvaluation({
    sessions: evaluations,
    initialAchievement: firstStudent.initial_achievement
      ? String(firstStudent.initial_achievement)
      : null,
    initialScore:
      firstStudent.initial_score !== null && firstStudent.initial_score !== undefined
        ? Number(firstStudent.initial_score)
        : null,
    indicators: prog?.indicators ?? [],
  });

  const invoiceRows = (
    await db.execute(
      sql`select id, number, period, amount, discount, paid, due_date, status, bank_name,
                 sender_name, proof_file_name, proof_data_url, proof_uploaded_at,
                 payment_note, admin_note, ui_status
          from invoices
          where student_id = ${studentId}
          order by period desc, created_at desc`,
    )
  ).rows;

  const uiGender = toUiGender(String(firstStudent.gender));
  const scheduleDays = parseScheduleDays(
    firstStudent.schedule_days,
    firstStudent.schedule_preference ? String(firstStudent.schedule_preference) : null,
  );
  const scheduleTime = firstStudent.schedule_time
    ? String(firstStudent.schedule_time)
    : extractTimeFromSchedule(
        firstStudent.schedule_preference ? String(firstStudent.schedule_preference) : "",
      );

  return {
    role: actor.role,
    actorName: actor.name,
    actorUsername,
    actorEmail,
    actorWhatsapp,
    waGatewayReady,
    currentPeriod: period,
    currentPeriodLabel: periodLabel,
    ...publicData,
    santri: {
      id: studentId,
      studentCode: String(firstStudent.student_code),
      name: String(firstStudent.name),
      username: String(firstStudent.username),
      email: firstStudent.email ? String(firstStudent.email) : "",
      whatsapp: firstStudent.whatsapp ? String(firstStudent.whatsapp) : "",
      gender: uiGender,
      guardianName: String(firstStudent.guardian_name ?? ""),
      programId: prog?.id ?? "",
      programName: prog?.name ?? String(firstStudent.level),
      learningMode: String(firstStudent.learning_mode || "Online"),
      onlinePlatform: String(firstStudent.online_platform || "Google Meet"),
      learningLink: String(firstStudent.learning_link ?? ""),
      schedulePreference: String(firstStudent.schedule_preference ?? ""),
      meetingsPerWeek: Number(firstStudent.meetings_per_week ?? (scheduleDays.length || 2)),
      scheduleDays,
      scheduleTime,
      teacherName: firstStudent.teacher_name ? String(firstStudent.teacher_name) : "",
      waGroupUrl:
        uiGender === "Putra"
          ? publicData.settings.waGroups.santriPutra
          : publicData.settings.waGroups.santriPutri,
      autoEval,
      evaluations,
      invoices: invoiceRows.map((i) => ({
        id: String(i.id),
        number: String(i.number),
        period: String(i.period),
        periodLabel: formatPeriodLabel(String(i.period)),
        amount: Number(i.amount),
        bankName: String(i.bank_name || publicData.bsi.bankName),
        status: String(i.status),
        uiStatus: String(i.ui_status || i.status),
        statusLabel: mapInvoiceStatusLabel(
          String(i.status),
          i.ui_status ? String(i.ui_status) : null,
        ),
        senderName: String(i.sender_name ?? ""),
        proofFileName: String(i.proof_file_name ?? ""),
        proofDataUrl: String(i.proof_data_url ?? ""),
        proofUploadedAt: String(i.proof_uploaded_at ?? ""),
        paymentNote: String(i.payment_note ?? ""),
        adminNote: String(i.admin_note ?? ""),
      })),
    },
  };
}

export async function performPortalAction(actor: Actor, rawInput: unknown) {
  const input = z
    .object({ action: z.string().min(1) })
    .passthrough()
    .parse(rawInput);
  const db = getDb();
  const action = input.action;

  // ------------------------------------------------------------------
  // 0. UNIVERSAL ACCOUNT SELF-SERVICE (SEMUA ROLE: ADMIN, PENGAJAR, SANTRI)
  // ------------------------------------------------------------------
  if (action === "update-own-account") {
    const data = z
      .object({
        currentPassword: z.string().optional().default(""),
        email: z
          .string()
          .trim()
          .email("Format email pribadi tidak valid")
          .max(254)
          .optional()
          .or(z.literal("")),
        whatsapp: z.string().trim().min(7).max(25).optional().or(z.literal("")),
        newPassword: z.string().optional().default(""),
      })
      .parse(input);

    const parsedNewPassword = data.newPassword.trim()
      ? passwordSchema.parse(data.newPassword.trim())
      : undefined;
    const normalizedWa = data.whatsapp?.trim()
      ? normalizePhone(data.whatsapp.trim())
      : undefined;

    return updateOwnAccount(actor, {
      currentPassword: data.currentPassword || undefined,
      email: data.email?.trim() || undefined,
      whatsapp: normalizedWa,
      newPassword: parsedNewPassword,
    });
  }

  // ------------------------------------------------------------------
  // 1. SANTRI / ORANG_TUA ACTIONS
  // ------------------------------------------------------------------
  if (action === "upload-bukti-tf") {
    if (!["SANTRI", "ORANG_TUA"].includes(actor.role))
      fail(403, "Hanya santri atau wali yang dapat mengunggah bukti pembayaran");
    const publicData = await getPublicPortalData();
    const data = z
      .object({
        invoiceId: uuid,
        bankName: z.string().trim().min(2).max(100).optional(),
        senderName: z.string().trim().min(2).max(160),
        proofFileName: z.string().trim().min(1).max(200),
        proofDataUrl: z.string().min(10),
        paymentNote: z.string().trim().max(500).optional().default(""),
      })
      .parse(input);
    const cleanProof = validateImageDataUrl(data.proofDataUrl, "Bukti transfer");
    if (!cleanProof) fail(400, "Silakan pilih foto bukti transfer");

    const chosenBank = data.bankName?.trim() || publicData.bsi.bankName;

    const inv = (
      await db.execute(
        sql`select i.id, i.amount, i.discount, i.status, i.student_id
            from invoices i
            where i.id = ${data.invoiceId} and ${studentScope(actor, sql`i.student_id`)}`,
      )
    ).rows[0];
    if (!inv) fail(404, "Tagihan tidak ditemukan atau bukan milik Anda");
    if (inv.status === "LUNAS" || inv.status === "DIBEBASKAN")
      fail(400, "Tagihan ini sudah berstatus Lunas");

    const nowText = new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });
    await db.transaction(async (tx) => {
      await tx.execute(
        sql`update invoices
            set bank_name = ${chosenBank},
                sender_name = ${data.senderName},
                proof_file_name = ${data.proofFileName},
                proof_data_url = ${cleanProof},
                proof_uploaded_at = ${nowText},
                payment_note = ${data.paymentNote},
                ui_status = 'MENUNGGU_VERIFIKASI',
                updated_at = now()
            where id = ${data.invoiceId}`,
      );
      await audit(tx, actor.id, "UPLOAD_BUKTI_TF", "invoices", data.invoiceId, {
        bankName: chosenBank,
      });
    });
    return { ok: true };
  }

  // ------------------------------------------------------------------
  // 2. PENGAJAR (AND ADMIN) ACTIONS
  // ------------------------------------------------------------------
  if (action === "save-santri-schedule") {
    if (!["PENGAJAR", "SUPER_ADMIN"].includes(actor.role))
      fail(403, "Akses pengajar atau admin diperlukan");
    const data = z
      .object({
        studentId: uuid,
        meetingsPerWeek: z.coerce.number().int().min(1).max(7),
        scheduleDays: z.array(z.coerce.number().int().min(1).max(7)).min(1).max(7),
        scheduleTime: scheduleTimeSchema,
        schedulePreference: z.string().trim().max(160).optional().default(""),
      })
      .parse(input);

    if (actor.role === "PENGAJAR") {
      const owned = (
        await db.execute(
          sql`select ts.id from teacher_students ts
              join teacher_profiles tp on tp.id = ts.teacher_id
              where tp.user_id = ${actor.id} and ts.student_id = ${data.studentId}
              limit 1`,
        )
      ).rows[0];
      if (!owned) fail(403, "Anda hanya dapat mengatur jadwal santri binaan Anda");
    }

    const cleanDays = [...new Set(data.scheduleDays)].sort((a, b) => a - b);
    const prefText =
      data.schedulePreference ||
      `${formatWeekdaysLabel(cleanDays)}, ${data.scheduleTime} WIB (${data.meetingsPerWeek}x/minggu)`;

    await db.transaction(async (tx) => {
      await tx.execute(
        sql`update student_profiles
            set meetings_per_week = ${data.meetingsPerWeek},
                schedule_days = ${JSON.stringify(cleanDays)}::jsonb,
                schedule_time = ${data.scheduleTime},
                schedule_preference = ${prefText},
                updated_at = now()
            where id = ${data.studentId}`,
      );
      await audit(tx, actor.id, "SANTRI_SCHEDULE_UPDATED", "student_profiles", data.studentId, {
        meetingsPerWeek: data.meetingsPerWeek,
        scheduleDays: cleanDays,
        scheduleTime: data.scheduleTime,
      });
    });
    return { ok: true, schedulePreference: prefText };
  }

  if (action === "save-teacher-bank") {
    if (actor.role !== "PENGAJAR") fail(403, "Akses pengajar diperlukan");
    const data = z
      .object({
        bankName: z.string().trim().min(2).max(100),
        bankAccountNumber: z.string().trim().min(4).max(50),
        bankAccountHolder: z.string().trim().min(2).max(160),
      })
      .parse(input);
    await db.transaction(async (tx) => {
      await tx.execute(
        sql`update teacher_profiles
            set bank_name = ${data.bankName},
                bank_account_number = ${data.bankAccountNumber},
                bank_account_holder = ${data.bankAccountHolder},
                updated_at = now()
            where user_id = ${actor.id}`,
      );
      await audit(tx, actor.id, "TEACHER_BANK_UPDATED", "teacher_profiles", actor.id);
    });
    return { ok: true };
  }

  if (action === "save-pemetaan-awal") {
    if (actor.role !== "PENGAJAR") fail(403, "Akses pengajar diperlukan");
    const data = z
      .object({
        studentId: uuid,
        initialAchievement: z.string().trim().min(2).max(1000),
        initialScore: z.coerce.number().int().min(0).max(100),
      })
      .parse(input);
    const owned = (
      await db.execute(
        sql`select ts.id from teacher_students ts
            join teacher_profiles tp on tp.id = ts.teacher_id
            where tp.user_id = ${actor.id} and ts.student_id = ${data.studentId}
            limit 1`,
      )
    ).rows[0];
    if (!owned) fail(403, "Anda hanya dapat memperbarui pemetaan awal santri binaan Anda");

    await db.transaction(async (tx) => {
      await tx.execute(
        sql`update student_profiles
            set initial_achievement = ${data.initialAchievement},
                initial_score = ${data.initialScore},
                updated_at = now()
            where id = ${data.studentId}`,
      );
      await audit(tx, actor.id, "PEMETAAN_AWAL_UPDATED", "student_profiles", data.studentId);
    });
    return { ok: true };
  }

  if (action === "save-pertemuan") {
    if (actor.role !== "PENGAJAR") fail(403, "Akses pengajar diperlukan");
    const data = z
      .object({
        studentId: uuid,
        sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        material: z.string().trim().min(2).max(1000),
        attendance: z.enum(["Hadir", "Izin", "Sakit"]).default("Hadir"),
        scores: z.tuple([
          z.coerce.number().int().min(0).max(100),
          z.coerce.number().int().min(0).max(100),
          z.coerce.number().int().min(0).max(100),
        ]),
        notes: z.string().trim().min(2).max(2000),
      })
      .parse(input);

    const teacherRow = (
      await db.execute(
        sql`select tp.id from teacher_profiles tp
            join teacher_students ts on ts.teacher_id = tp.id
            where tp.user_id = ${actor.id} and ts.student_id = ${data.studentId}
            limit 1`,
      )
    ).rows[0];
    if (!teacherRow)
      fail(403, "Akses ditolak: Anda hanya dapat menilai santri binaan Anda");

    const avg = Math.round((data.scores[0] + data.scores[1] + data.scores[2]) / 3);
    await db.transaction(async (tx) => {
      const inserted = (
        await tx.execute(
          sql`insert into session_evaluations (student_id, teacher_id, session_date, material, attendance, indicator_scores, average_score, notes)
              values (${data.studentId}, ${String(teacherRow.id)}, ${data.sessionDate}::date, ${data.material}, ${data.attendance}, ${JSON.stringify(data.scores)}::jsonb, ${avg}, ${data.notes})
              returning id`,
        )
      ).rows[0];
      await audit(tx, actor.id, "SESSION_EVAL_CREATED", "session_evaluations", String(inserted.id));
    });
    return { ok: true };
  }

  if (action === "delete-pertemuan") {
    if (!["PENGAJAR", "SUPER_ADMIN"].includes(actor.role))
      fail(403, "Akses tidak diizinkan");
    const data = z.object({ id: uuid }).parse(input);
    await db.transaction(async (tx) => {
      const ev = (
        await tx.execute(
          sql`select se.id, tp.user_id as teacher_user_id
              from session_evaluations se
              join teacher_profiles tp on tp.id = se.teacher_id
              where se.id = ${data.id}`,
        )
      ).rows[0];
      if (!ev) fail(404, "Catatan pertemuan tidak ditemukan");
      if (actor.role !== "SUPER_ADMIN" && String(ev.teacher_user_id) !== actor.id)
        fail(403, "Anda tidak berhak menghapus catatan ini");
      await tx.execute(sql`delete from session_evaluations where id = ${data.id}`);
      await audit(tx, actor.id, "SESSION_EVAL_DELETED", "session_evaluations", data.id);
    });
    return { ok: true };
  }

  // ------------------------------------------------------------------
  // 3. FINANCE & ADMIN ACTIONS
  // ------------------------------------------------------------------
  const isFinanceOrAdmin = ["SUPER_ADMIN", "BENDAHARA"].includes(actor.role);
  if (!isFinanceOrAdmin) fail(403, "Akses admin atau bendahara diperlukan");

  if (action === "verify-iuran" || action === "reject-iuran" || action === "unpay-iuran") {
    const data = z.object({ invoiceId: uuid }).parse(input);
    await db.transaction(async (tx) => {
      const inv = (
        await tx.execute(
          sql`select id, amount, discount from invoices where id=${data.invoiceId} for update`,
        )
      ).rows[0];
      if (!inv) fail(404, "Tagihan tidak ditemukan");
      const net = Math.max(0, Number(inv.amount) - Number(inv.discount ?? 0));
      if (action === "verify-iuran") {
        await tx.execute(
          sql`update invoices set paid=${net}, status='LUNAS', ui_status='LUNAS', admin_note='Terverifikasi lunas oleh Bendahara', updated_at=now() where id=${data.invoiceId}`,
        );
      } else if (action === "reject-iuran") {
        await tx.execute(
          sql`update invoices set paid=0, status='BELUM_BAYAR', ui_status='DITOLAK', admin_note='Bukti transfer kurang jelas / nominal belum sesuai. Mohon upload ulang.', updated_at=now() where id=${data.invoiceId}`,
        );
      } else {
        await tx.execute(
          sql`update invoices set paid=0, status='BELUM_BAYAR', ui_status='BELUM_BAYAR', admin_note='', updated_at=now() where id=${data.invoiceId}`,
        );
      }
      await audit(tx, actor.id, action.toUpperCase(), "invoices", data.invoiceId);
    });
    return { ok: true };
  }

  if (action === "delete-iuran") {
    if (actor.role !== "SUPER_ADMIN") fail(403, "Akses admin utama diperlukan");
    const data = z.object({ invoiceId: uuid }).parse(input);
    await db.transaction(async (tx) => {
      await tx.execute(sql`delete from payments where invoice_id = ${data.invoiceId}`);
      await tx.execute(sql`delete from notification_jobs where invoice_id = ${data.invoiceId}`);
      await tx.execute(sql`delete from invoices where id = ${data.invoiceId}`);
      await audit(tx, actor.id, "INVOICE_DELETED", "invoices", data.invoiceId);
    });
    return { ok: true };
  }

  if (action === "sync-monthly-invoices") {
    const data = z
      .object({
        period: periodSchema.optional(),
      })
      .parse(input);
    const publicData = await getPublicPortalData();
    const period = data.period || currentJakartaPeriod();
    const dueDate = `${period}-${String(Math.min(28, Math.max(1, publicData.settings.reminderDayStart + 9))).padStart(2, "0")}`;
    let createdCount = 0;

    await db.transaction(async (tx) => {
      const activeStudents = (
        await tx.execute(
          sql`select sp.id, sp.monthly_fee, sp.custom_fee_enabled, sp.program_id
              from student_profiles sp
              join users u on u.id = sp.user_id
              where u.active = true and sp.status = 'AKTIF'`,
        )
      ).rows;
      const progFeeMap = new Map(publicData.programs.map((p) => [p.id, p.monthlyFee]));
      for (const s of activeStudents) {
        const sid = String(s.id);
        const existing = (
          await tx.execute(
            sql`select id from invoices where student_id=${sid} and period=${period} limit 1`,
          )
        ).rows[0];
        if (!existing) {
          const isCustom = Boolean(s.custom_fee_enabled);
          const progFee = s.program_id ? progFeeMap.get(String(s.program_id)) : undefined;
          const fee = isCustom
            ? Math.max(0, Number(s.monthly_fee ?? 0))
            : Number(progFee ?? s.monthly_fee ?? 150000);
          const number = `INV-${period}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
          await tx.execute(
            sql`insert into invoices (number, student_id, period, amount, discount, paid, due_date, status, bank_name, ui_status)
                values (${number}, ${sid}, ${period}, ${fee}, 0, 0, ${dueDate}::date, 'BELUM_BAYAR', ${publicData.bsi.bankName}, 'BELUM_BAYAR')`,
          );
          createdCount++;
        }
      }
      await audit(tx, actor.id, "MONTHLY_INVOICES_SYNCED", "invoices", period, {
        createdCount,
      });
    });
    return { ok: true, createdCount, period };
  }

  // Multi-bank CRUD (bukan BSI saja)
  if (action === "save-bank") {
    const data = z
      .object({
        id: uuid.optional(),
        bankName: z.string().trim().min(2).max(100),
        bankCode: z.string().trim().min(1).max(16).default("451"),
        accountNumber: z.string().trim().min(4).max(50),
        accountHolder: z.string().trim().min(2).max(160),
        isPrimary: z.boolean().optional().default(false),
      })
      .parse(input);

    await db.transaction(async (tx) => {
      const activeCountRow = (
        await tx.execute(sql`select count(*)::int as n from bank_accounts where active=true`)
      ).rows[0];
      const shouldBePrimary = data.isPrimary || Number(activeCountRow?.n ?? 0) === 0;
      if (shouldBePrimary) {
        await tx.execute(sql`update bank_accounts set is_primary=false, updated_at=now()`);
      }

      if (data.id) {
        await tx.execute(
          sql`update bank_accounts
              set bank_name=${data.bankName},
                  bank_code=${data.bankCode},
                  account_number=${data.accountNumber},
                  account_holder=${data.accountHolder},
                  is_primary=${shouldBePrimary ? true : sql`is_primary`},
                  active=true,
                  updated_at=now()
              where id=${data.id}`,
        );
        await audit(tx, actor.id, "BANK_UPDATED", "bank_accounts", data.id);
      } else {
        const inserted = (
          await tx.execute(
            sql`insert into bank_accounts (bank_name, bank_code, account_number, account_holder, is_primary, active)
                values (${data.bankName}, ${data.bankCode}, ${data.accountNumber}, ${data.accountHolder}, ${shouldBePrimary}, true)
                returning id`,
          )
        ).rows[0];
        await audit(tx, actor.id, "BANK_CREATED", "bank_accounts", String(inserted.id));
      }
    });
    return { ok: true };
  }

  if (action === "delete-bank") {
    const data = z.object({ id: uuid }).parse(input);
    await db.transaction(async (tx) => {
      const activeBanks = (
        await tx.execute(
          sql`select id, is_primary from bank_accounts where active=true order by is_primary desc, created_at asc`,
        )
      ).rows;
      if (activeBanks.length <= 1) {
        fail(400, "Minimal harus ada 1 rekening bank aktif untuk pembayaran iuran.");
      }
      const target = activeBanks.find((b) => String(b.id) === data.id);
      if (!target) fail(404, "Rekening bank tidak ditemukan");
      await tx.execute(
        sql`update bank_accounts set active=false, is_primary=false, updated_at=now() where id=${data.id}`,
      );
      if (Boolean(target.is_primary)) {
        const nextBank = activeBanks.find((b) => String(b.id) !== data.id);
        if (nextBank) {
          await tx.execute(
            sql`update bank_accounts set is_primary=true, updated_at=now() where id=${String(nextBank.id)}`,
          );
        }
      }
      await audit(tx, actor.id, "BANK_DELETED", "bank_accounts", data.id);
    });
    return { ok: true };
  }

  // Backward-compatible alias for updating primary bank
  if (action === "save-bsi") {
    const data = z
      .object({
        bankName: z.string().trim().min(2).max(100),
        bankCode: z.string().trim().min(1).max(16).default("451"),
        accountNumber: z.string().trim().min(4).max(50),
        accountHolder: z.string().trim().min(2).max(160),
      })
      .parse(input);
    await db.transaction(async (tx) => {
      const existing = (
        await tx.execute(
          sql`select id from bank_accounts where active=true order by is_primary desc, created_at asc limit 1`,
        )
      ).rows[0];
      if (existing) {
        await tx.execute(
          sql`update bank_accounts
              set bank_name=${data.bankName}, bank_code=${data.bankCode}, account_number=${data.accountNumber}, account_holder=${data.accountHolder}, is_primary=true, updated_at=now()
              where id=${String(existing.id)}`,
        );
      } else {
        await tx.execute(
          sql`insert into bank_accounts (bank_name, bank_code, account_number, account_holder, is_primary, active)
              values (${data.bankName}, ${data.bankCode}, ${data.accountNumber}, ${data.accountHolder}, true, true)`,
        );
      }
      await audit(tx, actor.id, "BSI_UPDATED", "bank_accounts", undefined);
    });
    return { ok: true };
  }

  if (action === "log-wa-reminder") {
    const data = z
      .object({
        kind: z.string().trim().min(2).max(80),
        target: z.string().trim().min(1).max(160),
        summary: z.string().trim().min(2).max(500),
        invoiceId: uuid.optional(),
      })
      .parse(input);
    const today = jakartaDate();
    await db.transaction(async (tx) => {
      if (data.invoiceId) {
        await tx.execute(
          sql`update invoices set last_reminder_sent_at=${today}, updated_at=now() where id=${data.invoiceId}`,
        );
      }
      await tx.execute(
        sql`insert into wa_reminder_logs (reminder_date, kind, target, summary, created_by)
            values (${today}::date, ${data.kind}, ${data.target}, ${data.summary}, ${actor.id})`,
      );
    });
    return { ok: true };
  }

  if (action === "send-schedule-reminders") {
    const data = z
      .object({
        force: z.boolean().optional().default(false),
      })
      .parse(input);
    const result = await runDailyScheduleReminders(actor.id, { force: data.force });
    return { ok: true, ...result };
  }

  if (action === "pay-teacher") {
    const data = z
      .object({
        teacherId: uuid,
        period: periodSchema.optional(),
        status: z.enum(["SUDAH_DIGAJI", "BELUM_DIGAJI"]),
        bonusAmount: z.coerce.number().int().min(0).default(0),
        ratePerStudent: z.coerce.number().int().min(0).optional(),
        paidDate: z.string().optional().default(""),
        adminNote: z.string().trim().max(500).optional().default(""),
        proofFileName: z.string().trim().max(200).optional().default(""),
        proofDataUrl: z.string().optional().default(""),
      })
      .parse(input);
    const period = data.period || currentJakartaPeriod();
    const effectivePaidDate =
      data.status === "SUDAH_DIGAJI" ? data.paidDate || jakartaDate() : "";
    const cleanProof = data.proofDataUrl
      ? validateImageDataUrl(data.proofDataUrl, "Bukti transfer gaji")
      : "";
    const uploadedAt = cleanProof
      ? new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })
      : "";

    const summary = await db.transaction(async (tx) => {
      const org = (
        await tx.execute(
          sql`select honor_per_santri_bulan from organization_settings where id = 1`,
        )
      ).rows[0];
      const ratePerStudent =
        data.ratePerStudent !== undefined
          ? data.ratePerStudent
          : Number(org?.honor_per_santri_bulan ?? 120000);

      const countRow = (
        await tx.execute(
          sql`select count(*)::int as n
              from teacher_students ts
              join student_profiles sp on sp.id = ts.student_id
              join users u on u.id = sp.user_id
              where ts.teacher_id = ${data.teacherId}
                and u.active = true
                and sp.status <> 'NONAKTIF'`,
        )
      ).rows[0];
      const binaanCount = Number(countRow?.n ?? 0);
      const baseSalary = binaanCount * ratePerStudent;
      const totalSalary = baseSalary + data.bonusAmount;

      await tx.execute(
        sql`insert into teacher_payrolls (
              teacher_id, period, status, paid_date,
              binaan_count, rate_per_student, base_salary,
              bonus_amount, total_salary, admin_note,
              proof_file_name, proof_data_url, proof_uploaded_at
            )
            values (
              ${data.teacherId}, ${period}, ${data.status},
              ${effectivePaidDate ? sql`${effectivePaidDate}::date` : sql`null`},
              ${binaanCount}, ${ratePerStudent}, ${baseSalary},
              ${data.bonusAmount}, ${totalSalary}, ${data.adminNote},
              ${data.proofFileName || null}, ${cleanProof || null}, ${uploadedAt || null}
            )
            on conflict (teacher_id, period) do update
            set status = excluded.status,
                paid_date = excluded.paid_date,
                binaan_count = excluded.binaan_count,
                rate_per_student = excluded.rate_per_student,
                base_salary = excluded.base_salary,
                bonus_amount = excluded.bonus_amount,
                total_salary = excluded.total_salary,
                admin_note = excluded.admin_note,
                proof_file_name = coalesce(excluded.proof_file_name, teacher_payrolls.proof_file_name),
                proof_data_url = coalesce(excluded.proof_data_url, teacher_payrolls.proof_data_url),
                proof_uploaded_at = coalesce(excluded.proof_uploaded_at, teacher_payrolls.proof_uploaded_at),
                updated_at = now()`,
      );
      await audit(tx, actor.id, "TEACHER_PAYROLL_UPDATED", "teacher_payrolls", data.teacherId, {
        period,
        status: data.status,
        binaanCount,
        totalSalary,
      });
      return { period, binaanCount, ratePerStudent, baseSalary, bonusAmount: data.bonusAmount, totalSalary };
    });
    return { ok: true, ...summary };
  }

  // Admin-only mutations below
  if (actor.role !== "SUPER_ADMIN") fail(403, "Akses administrator utama diperlukan");

  // Rahasia Khusus Admin: atur iuran bulanan kustom per santri
  if (action === "save-student-fee") {
    const data = z
      .object({
        studentId: uuid,
        monthlyFee: z.coerce.number().int().min(0),
        customFeeEnabled: z.boolean().default(true),
        adminFeeNote: z.string().trim().max(500).optional().default(""),
        syncCurrentInvoice: z.boolean().optional().default(true),
      })
      .parse(input);

    const period = currentJakartaPeriod();
    await db.transaction(async (tx) => {
      const sp = (
        await tx.execute(
          sql`select sp.id, sp.program_id, p.monthly_fee as prog_fee
              from student_profiles sp
              left join programs p on p.id = sp.program_id
              where sp.id = ${data.studentId} for update`,
        )
      ).rows[0];
      if (!sp) fail(404, "Santri tidak ditemukan");

      const effectiveFee = data.customFeeEnabled
        ? data.monthlyFee
        : Number(sp.prog_fee ?? data.monthlyFee);

      await tx.execute(
        sql`update student_profiles
            set monthly_fee = ${effectiveFee},
                custom_fee_enabled = ${data.customFeeEnabled},
                admin_fee_note = ${data.adminFeeNote || null},
                updated_at = now()
            where id = ${data.studentId}`,
      );

      if (data.syncCurrentInvoice) {
        await tx.execute(
          sql`update invoices
              set amount = ${effectiveFee}, updated_at = now()
              where student_id = ${data.studentId}
                and period = ${period}
                and paid = 0
                and status = 'BELUM_BAYAR'
                and (ui_status is null or ui_status in ('BELUM_BAYAR', 'DITOLAK'))`,
        );
      }

      await audit(tx, actor.id, "STUDENT_CUSTOM_FEE_UPDATED", "student_profiles", data.studentId, {
        customFeeEnabled: data.customFeeEnabled,
        monthlyFee: effectiveFee,
      });
    });
    return { ok: true };
  }

  if (action === "update-honor-rate") {
    const data = z.object({ honorPerSantriBulan: z.coerce.number().int().min(0) }).parse(input);
    await db.transaction(async (tx) => {
      await tx.execute(
        sql`update organization_settings set honor_per_santri_bulan=${data.honorPerSantriBulan}, updated_at=now() where id=1`,
      );
      await audit(tx, actor.id, "HONOR_RATE_UPDATED", "organization_settings", "1");
    });
    return { ok: true };
  }

  if (action === "assign-teacher") {
    const data = z.object({ studentId: uuid, teacherId: z.string().trim() }).parse(input);
    const publicData = await getPublicPortalData();
    await db.transaction(async (tx) => {
      const student = (
        await tx.execute(
          sql`select sp.id, sp.gender, sp.learning_mode, sp.online_platform, sp.learning_link, sp.whatsapp, u.name
              from student_profiles sp join users u on u.id=sp.user_id
              where sp.id=${data.studentId} for update`,
        )
      ).rows[0];
      if (!student) fail(404, "Santri tidak ditemukan");

      await tx.execute(sql`delete from teacher_students where student_id=${data.studentId}`);
      if (data.teacherId) {
        uuid.parse(data.teacherId);
        const teacher = (
          await tx.execute(
            sql`select tp.id, tp.gender from teacher_profiles tp join users u on u.id=tp.user_id where tp.id=${data.teacherId} and u.active=true`,
          )
        ).rows[0];
        if (!teacher) fail(404, "Pengajar tidak ditemukan");
        if (String(teacher.gender) !== String(student.gender)) {
          fail(400, "Validasi Gender: Putra wajib dengan Ustadz, Putri wajib dengan Ustadzah!");
        }
        await tx.execute(
          sql`insert into teacher_students (teacher_id, student_id) values (${data.teacherId}, ${data.studentId}) on conflict do nothing`,
        );
        if (String(student.learning_mode || "Online") === "Online" && !student.learning_link) {
          const link = generateOnlineClassLink(
            String(student.online_platform || "Google Meet"),
            String(student.name),
            student.whatsapp ? String(student.whatsapp) : null,
            publicData.settings.whatsapp,
          );
          await tx.execute(
            sql`update student_profiles set learning_link=${link}, updated_at=now() where id=${data.studentId}`,
          );
        }
      }
      await audit(tx, actor.id, "ASSIGN_TEACHER", "teacher_students", data.studentId, {
        teacherId: data.teacherId || null,
      });
    });
    return { ok: true };
  }

  if (action === "regenerate-link") {
    const data = z.object({ studentId: uuid }).parse(input);
    const publicData = await getPublicPortalData();
    const student = (
      await db.execute(
        sql`select sp.id, sp.online_platform, sp.whatsapp, u.name from student_profiles sp join users u on u.id=sp.user_id where sp.id=${data.studentId}`,
      )
    ).rows[0];
    if (!student) fail(404, "Santri tidak ditemukan");
    const link = generateOnlineClassLink(
      String(student.online_platform || "Google Meet"),
      String(student.name),
      student.whatsapp ? String(student.whatsapp) : null,
      publicData.settings.whatsapp,
    );
    await db.execute(
      sql`update student_profiles set learning_link=${link}, updated_at=now() where id=${data.studentId}`,
    );
    return { ok: true, learningLink: link };
  }

  if (action === "save-santri") {
    const data = z
      .object({
        id: uuid.optional(),
        name: z.string().trim().min(2).max(160),
        gender: z.enum(["Putra", "Putri", "LAKI_LAKI", "PEREMPUAN"]),
        email: z
          .string()
          .trim()
          .email("Format email tidak valid")
          .max(254)
          .optional()
          .or(z.literal("")),
        teacherId: z.string().trim().optional().default(""),
        programId: uuid,
        learningMode: z.string().trim().min(2).max(40).default("Online"),
        meetingsPerWeek: z.coerce.number().int().min(1).max(7).optional().default(2),
        scheduleDays: z.array(z.coerce.number().int().min(1).max(7)).optional().default([]),
        scheduleTime: z.string().trim().max(10).optional().default(""),
        schedulePreference: z.string().trim().min(1).max(160),
        onlinePlatform: z.string().trim().max(40).optional().default("Google Meet"),
        learningLink: z.string().trim().max(500).optional().default(""),
        whatsapp: z.string().trim().max(25).optional().default(""),
        domicile: z.string().trim().max(160).optional().default(""),
        homeAddress: z.string().trim().max(500).optional().default(""),
        mapsUrl: z.string().trim().max(1000).optional().default(""),
        monthlyFee: z.coerce.number().int().min(0).optional(),
        customFeeEnabled: z.boolean().optional(),
        adminFeeNote: z.string().trim().max(500).optional(),
        password: z.string().optional().default(""),
      })
      .parse(input);

    const dbGender = toDbGender(data.gender);
    const uiGender = toUiGender(dbGender);
    const publicData = await getPublicPortalData();
    const prog = publicData.programs.find((p) => p.id === data.programId) ?? publicData.programs[0];
    if (!prog) fail(400, "Program tidak ditemukan");
    if (data.learningMode === "Offline" && data.homeAddress.length < 10) fail(400, "Alamat rumah lengkap wajib diisi untuk belajar offline (minimal 10 karakter)");
    if (data.mapsUrl && !isAllowedMapsUrl(data.mapsUrl)) fail(400, "Gunakan tautan berbagi Google Maps yang aman (https://)");
    const newPassword = data.password.trim()
      ? passwordSchema.parse(data.password.trim())
      : "";
    const phone = data.whatsapp.trim() ? normalizePhone(data.whatsapp.trim()) : null;
    const rawLink = data.learningLink.trim();
    if (rawLink && !isValidHttpUrl(rawLink)) fail(400, "Link kelas harus diawali http:// atau https://");

    const scheduleDays =
      data.scheduleDays.length > 0
        ? [...new Set(data.scheduleDays)].sort((a, b) => a - b)
        : parseWeekdaysFromText(data.schedulePreference);
    const scheduleTime =
      data.scheduleTime && /^([01]?\d|2[0-3]):[0-5]\d$/.test(data.scheduleTime)
        ? data.scheduleTime.padStart(5, "0")
        : extractTimeFromSchedule(data.schedulePreference);
    const meetingsPerWeek = Math.max(1, Math.min(7, data.meetingsPerWeek || scheduleDays.length || 2));

    const finalLink =
      data.learningMode === "Online"
        ? rawLink ||
          (data.teacherId
            ? generateOnlineClassLink(
                data.onlinePlatform || "Google Meet",
                data.name,
                phone,
                publicData.settings.whatsapp,
              )
            : "")
        : "";

    type CreatedSantriCredentials = {
      username: string;
      email: string;
      password: string;
    };

    const createdInfo: CreatedSantriCredentials | null = await db.transaction(async (tx) => {
      let txCreatedInfo: CreatedSantriCredentials | null = null;
      if (data.teacherId) {
        uuid.parse(data.teacherId);
        const teacher = (
          await tx.execute(
            sql`select gender from teacher_profiles where id=${data.teacherId}`,
          )
        ).rows[0];
        if (!teacher || String(teacher.gender) !== dbGender) {
          fail(400, "Validasi Gender: Putra wajib Ustadz, Putri wajib Ustadzah!");
        }
      }

      if (data.id) {
        const sp = (
          await tx.execute(
            sql`select id, user_id, monthly_fee, custom_fee_enabled, admin_fee_note from student_profiles where id=${data.id} for update`,
          )
        ).rows[0];
        if (!sp) fail(404, "Santri tidak ditemukan");
        const uid = String(sp.user_id);

        const cleanEmail = data.email?.trim().toLowerCase() || "";
        if (cleanEmail) {
          const dup = (
            await tx.execute(
              sql`select id from users where lower(email)=${cleanEmail} and id<>${uid} limit 1`,
            )
          ).rows[0];
          if (dup) fail(409, "Email tersebut sudah digunakan akun lain");
        }

        await tx.execute(
          sql`update users
              set name=${data.name},
                  email=coalesce(${cleanEmail || null}, email),
                  whatsapp=coalesce(${phone}, whatsapp),
                  updated_at=now()
              where id=${uid}`,
        );
        if (newPassword) {
          await tx.execute(
            sql`update users set password_hash=${await hashPassword(newPassword)}, password_encrypted=${encryptPassword(newPassword)}, must_change_password=false, updated_at=now() where id=${uid}`,
          );
          await tx.execute(sql`delete from auth_sessions where user_id=${uid}`);
        }

        const customEnabled =
          data.customFeeEnabled !== undefined
            ? data.customFeeEnabled
            : Boolean(sp.custom_fee_enabled);
        const finalFee = customEnabled
          ? (data.monthlyFee ?? Number(sp.monthly_fee ?? prog.monthlyFee))
          : prog.monthlyFee;
        const finalFeeNote =
          data.adminFeeNote !== undefined
            ? data.adminFeeNote
            : String(sp.admin_fee_note ?? "");

        await tx.execute(
          sql`update student_profiles
              set gender=${dbGender},
                  program_id=${prog.id},
                  level=${prog.name},
                  monthly_fee=${finalFee},
                  custom_fee_enabled=${customEnabled},
                  admin_fee_note=${finalFeeNote || null},
                  learning_mode=${data.learningMode},
                  online_platform=${data.learningMode === "Online" ? data.onlinePlatform || "Google Meet" : null},
                  learning_link=${finalLink},
                  schedule_preference=${data.schedulePreference},
                  meetings_per_week=${meetingsPerWeek},
                  schedule_days=${JSON.stringify(scheduleDays)}::jsonb,
                  schedule_time=${scheduleTime},
                  whatsapp=coalesce(${phone}, whatsapp),
                  domicile=coalesce(nullif(${data.domicile}, ''), domicile),
                  home_address=${data.learningMode === "Offline" ? data.homeAddress : null},
                  maps_url=${data.learningMode === "Offline" ? data.mapsUrl || null : null},
                  updated_at=now()
              where id=${data.id}`,
        );
        await tx.execute(sql`delete from teacher_students where student_id=${data.id}`);
        if (data.teacherId) {
          await tx.execute(
            sql`insert into teacher_students (teacher_id, student_id) values (${data.teacherId}, ${data.id})`,
          );
        }
        await audit(tx, actor.id, "ADMIN_SANTRI_UPDATED", "student_profiles", data.id);
      } else {
        const autoPw = newPassword || generateAutoPassword(data.name);
        const domainSlug = getBrandDomainSlug(publicData.settings.name);
        const existingUsers = (await tx.execute(sql`select username, email from users`)).rows;
        const taken: string[] = [];
        for (const r of existingUsers) {
          if (r.username) taken.push(String(r.username));
          if (r.email) taken.push(String(r.email));
        }
        const autoId = buildAutoIdentity(data.name, domainSlug, taken);
        const cleanEmail = data.email?.trim().toLowerCase() || "";
        if (cleanEmail && taken.some((t) => t.toLowerCase() === cleanEmail)) {
          fail(409, "Email tersebut sudah digunakan akun lain");
        }
        const username = autoId.username;
        const email = cleanEmail || autoId.email;
        txCreatedInfo = { username, email, password: autoPw };

        const customEnabled = Boolean(data.customFeeEnabled);
        const finalFee = customEnabled ? (data.monthlyFee ?? prog.monthlyFee) : prog.monthlyFee;

        const user = (
          await tx.execute(
            sql`insert into users (name, username, email, password_hash, password_encrypted, role, active, must_change_password, whatsapp)
                values (${data.name}, ${username}, ${email}, ${await hashPassword(autoPw)}, ${encryptPassword(autoPw)}, 'SANTRI', true, false, ${phone})
                returning id`,
          )
        ).rows[0];
        const uid = String(user.id);
        const studentCode = `NC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
        const today = jakartaDate();
        const student = (
          await tx.execute(
            sql`insert into student_profiles (
                  user_id, student_code, gender, guardian_name, whatsapp, start_date,
                  level, program_id, age_category, learning_mode, online_platform,
                  learning_link, schedule_preference, meetings_per_week, schedule_days,
                  schedule_time, domicile, home_address, maps_url, monthly_fee, custom_fee_enabled, admin_fee_note, status
                )
                values (
                  ${uid}, ${studentCode}, ${dbGender}, ${`Wali ${data.name}`}, ${phone}, ${today}::date,
                  ${prog.name}, ${prog.id}, 'Anak / Pelajar', ${data.learningMode},
                  ${data.learningMode === "Online" ? data.onlinePlatform || "Google Meet" : null},
                  ${finalLink}, ${data.schedulePreference}, ${meetingsPerWeek},
                  ${JSON.stringify(scheduleDays)}::jsonb, ${scheduleTime},
                  ${data.domicile || "Indonesia"}, ${data.learningMode === "Offline" ? data.homeAddress : null}, ${data.learningMode === "Offline" ? data.mapsUrl || null : null}, ${finalFee}, ${customEnabled},
                  ${data.adminFeeNote || null}, 'AKTIF'
                )
                returning id`,
          )
        ).rows[0];
        const sid = String(student.id);
        if (data.teacherId) {
          await tx.execute(
            sql`insert into teacher_students (teacher_id, student_id) values (${data.teacherId}, ${sid})`,
          );
        }
        const period = currentJakartaPeriod();
        const dueDate = `${period}-${String(Math.min(28, Math.max(1, publicData.settings.reminderDayStart + 9))).padStart(2, "0")}`;
        await tx.execute(
          sql`insert into invoices (number, student_id, period, amount, discount, paid, due_date, status, bank_name, ui_status)
              values (${`INV-${period}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`}, ${sid}, ${period}, ${finalFee}, 0, 0, ${dueDate}::date, 'BELUM_BAYAR', ${publicData.bsi.bankName}, 'BELUM_BAYAR')`,
        );
        await audit(tx, actor.id, "ADMIN_SANTRI_CREATED", "student_profiles", sid);
      }
      return txCreatedInfo;
    });

    if (createdInfo && phone) {
      const msg = buildRegistrationSummaryWaMessage({
        brandName: publicData.settings.name,
        name: data.name,
        gender: uiGender,
        email: createdInfo.email,
        username: createdInfo.username,
        password: createdInfo.password,
        programName: prog.name,
        learningMode: data.learningMode,
        meetingsPerWeek,
        schedulePreference: data.schedulePreference,
        domicile: data.domicile || "Indonesia",
        homeAddress: data.learningMode === "Offline" ? data.homeAddress : "",
        mapsUrl: data.learningMode === "Offline" ? data.mapsUrl : "",
        whatsapp: phone,
        waGroupUrl:
          uiGender === "Putra"
            ? publicData.settings.waGroups.santriPutra
            : publicData.settings.waGroups.santriPutri,
        adminWa: publicData.settings.whatsapp || DEFAULT_ADMIN_WA,
      });
      const waDispatch = await sendDirectWhatsAppText(phone, msg);
      return { ok: true, ...createdInfo, waDispatch };
    }

    return { ok: true };
  }

  if (action === "delete-santri") {
    const data = z.object({ id: uuid }).parse(input);
    await db.transaction(async (tx) => {
      const sp = (
        await tx.execute(sql`select id, user_id from student_profiles where id=${data.id}`)
      ).rows[0];
      if (!sp) fail(404, "Santri tidak ditemukan");
      await tx.execute(
        sql`update student_profiles set status='NONAKTIF', updated_at=now() where id=${data.id}`,
      );
      await tx.execute(
        sql`update users set active=false, updated_at=now() where id=${String(sp.user_id)}`,
      );
      await tx.execute(sql`delete from auth_sessions where user_id=${String(sp.user_id)}`);
      await tx.execute(sql`delete from teacher_students where student_id=${data.id}`);
      await audit(tx, actor.id, "SANTRI_ARCHIVED", "student_profiles", data.id);
    });
    return { ok: true };
  }

  if (action === "create-pengajar") {
    const data = z
      .object({
        name: z.string().trim().min(2).max(160),
        gender: z.enum(["Putra", "Putri", "LAKI_LAKI", "PEREMPUAN"]),
        email: z
          .string()
          .trim()
          .email("Format email tidak valid")
          .max(254)
          .optional()
          .or(z.literal("")),
        whatsapp: z.string().trim().min(7).max(25),
        domicile: z.string().trim().max(160).optional().default("Indonesia"),
        bankName: z.string().trim().min(2).max(100),
        bankAccountNumber: z.string().trim().min(4).max(50),
        bankAccountHolder: z.string().trim().min(2).max(160),
        password: z.string().optional().default(""),
      })
      .parse(input);
    const dbGender = toDbGender(data.gender);
    const uiGender = toUiGender(dbGender);
    const phone = normalizePhone(data.whatsapp);
    const publicData = await getPublicPortalData();
    const chosenPassword = data.password.trim()
      ? passwordSchema.parse(data.password.trim())
      : generateAutoPassword(data.name);

    const domainSlug = getBrandDomainSlug(publicData.settings.name);
    const existingUsers = (await db.execute(sql`select username, email from users`)).rows;
    const taken: string[] = [];
    for (const r of existingUsers) {
      if (r.username) taken.push(String(r.username));
      if (r.email) taken.push(String(r.email));
    }
    const autoId = buildAutoIdentity(data.name, domainSlug, taken);
    const cleanEmail = data.email?.trim().toLowerCase() || "";
    if (cleanEmail && taken.some((t) => t.toLowerCase() === cleanEmail)) {
      fail(409, "Email tersebut sudah digunakan akun lain");
    }
    const username = autoId.username;
    const email = cleanEmail || autoId.email;

    const prefix = uiGender === "Putra" ? "UST" : "USTZ";
    const cleanFirst =
      data.name
        .replace(/ustadzah|ustadz/gi, "")
        .trim()
        .split(/\s+/)[0]
        ?.toUpperCase()
        .replace(/[^A-Z]/g, "") || "PENGAJAR";
    const teacherCode = `${prefix}-${cleanFirst.slice(0, 12)}-${Math.floor(10 + Math.random() * 89)}`;
    const period = currentJakartaPeriod();
    const rate = publicData.settings.honorPerSantriBulan;

    await db.transaction(async (tx) => {
      const user = (
        await tx.execute(
          sql`insert into users (name, username, email, password_hash, password_encrypted, role, active, must_change_password, whatsapp)
              values (${data.name}, ${username}, ${email}, ${await hashPassword(chosenPassword)}, ${encryptPassword(chosenPassword)}, 'PENGAJAR', true, false, ${phone})
              returning id`,
        )
      ).rows[0];
      const uid = String(user.id);
      const teacher = (
        await tx.execute(
          sql`insert into teacher_profiles (user_id, teacher_code, gender, domicile, registration_source, bank_name, bank_account_number, bank_account_holder, specialization)
              values (${uid}, ${teacherCode}, ${dbGender}, ${data.domicile}, 'Didaftarkan Admin', ${data.bankName}, ${data.bankAccountNumber}, ${data.bankAccountHolder}, 'Ngaji Privat Online & Offline')
              returning id`,
        )
      ).rows[0];
      const tid = String(teacher.id);
      await tx.execute(
        sql`insert into teacher_payrolls (teacher_id, period, status, binaan_count, rate_per_student, base_salary, bonus_amount, total_salary)
            values (${tid}, ${period}, 'BELUM_DIGAJI', 0, ${rate}, 0, 0, 0) on conflict do nothing`,
      );
      await audit(tx, actor.id, "ADMIN_PENGAJAR_CREATED", "teacher_profiles", tid);
    });

    const waGroupPengajar =
      uiGender === "Putra"
        ? publicData.settings.waGroups.pengajarPutra
        : publicData.settings.waGroups.pengajarPutri;
    const waGroupSantri =
      uiGender === "Putra"
        ? publicData.settings.waGroups.santriPutra
        : publicData.settings.waGroups.santriPutri;

    const msg = buildPengajarRegistrationSummaryWaMessage({
      brandName: publicData.settings.name,
      name: data.name,
      gender: uiGender,
      teacherCode,
      email,
      username,
      password: chosenPassword,
      domicile: data.domicile,
      whatsapp: phone,
      bankName: data.bankName,
      bankAccountNumber: data.bankAccountNumber,
      bankAccountHolder: data.bankAccountHolder,
      waGroupPengajar,
      waGroupSantri,
      adminWa: publicData.settings.whatsapp || DEFAULT_ADMIN_WA,
    });
    const waDispatch = await sendDirectWhatsAppText(phone, msg);

    return {
      ok: true,
      name: data.name,
      gender: uiGender,
      email,
      username,
      password: chosenPassword,
      teacherCode,
      waGroupPengajar,
      waGroupSantri,
      waDispatch,
    };
  }

  if (action === "delete-pengajar") {
    const data = z.object({ id: uuid }).parse(input);
    await db.transaction(async (tx) => {
      const tp = (
        await tx.execute(sql`select id, user_id from teacher_profiles where id=${data.id}`)
      ).rows[0];
      if (!tp) fail(404, "Pengajar tidak ditemukan");
      await tx.execute(sql`delete from teacher_students where teacher_id=${data.id}`);
      await tx.execute(
        sql`update users set active=false, updated_at=now() where id=${String(tp.user_id)}`,
      );
      await tx.execute(sql`delete from auth_sessions where user_id=${String(tp.user_id)}`);
      await audit(tx, actor.id, "PENGAJAR_ARCHIVED", "teacher_profiles", data.id);
    });
    return { ok: true };
  }

  if (action === "create-invite") {
    const data = z
      .object({
        label: z.string().trim().min(2).max(160),
        genderTarget: z.enum(["Putra", "Putri", "LAKI_LAKI", "PEREMPUAN"]),
      })
      .parse(input);
    const dbGender = toDbGender(data.genderTarget);
    const uiGender = toUiGender(dbGender);
    const inviteCode = `INV-${uiGender.toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    await db.transaction(async (tx) => {
      await tx.execute(
        sql`insert into teacher_invites (invite_code, label, gender_target, active, created_by)
            values (${inviteCode}, ${data.label}, ${dbGender}, true, ${actor.id})`,
      );
      await audit(tx, actor.id, "TEACHER_INVITE_CREATED", "teacher_invites", inviteCode);
    });
    return { ok: true, inviteCode };
  }

  if (action === "delete-invite") {
    const data = z.object({ id: uuid }).parse(input);
    await db.execute(sql`delete from teacher_invites where id=${data.id}`);
    return { ok: true };
  }

  if (action === "save-theme") {
    const data = z
      .object({
        themeId: z.enum([
          "emerald_gold",
          "sandstone_olive",
          "royal_sapphire",
          "minimalist_sage",
        ]),
      })
      .parse(input);
    await db.execute(
      sql`update organization_settings set theme_id=${data.themeId}, updated_at=now() where id=1`,
    );
    await audit(db, actor.id, "THEME_UPDATED", "organization_settings", "1", {
      themeId: data.themeId,
    });
    return { ok: true };
  }

  if (action === "save-logo") {
    const data = z
      .object({
        mode: z.enum(["preset", "custom"]),
        presetId: z.string().trim().max(40).default("nun_emerald"),
        customDataUrl: z.string().optional().default(""),
        customName: z.string().trim().max(160).optional().default(""),
        showLogo: z.boolean().default(true),
      })
      .parse(input);
    const cleanUrl = data.customDataUrl
      ? validateImageDataUrl(data.customDataUrl, "Logo kustom")
      : "";
    if (data.mode === "custom" && !cleanUrl) {
      fail(400, "Silakan unggah gambar logo terlebih dahulu");
    }
    const safePreset = Object.hasOwn(LOGO_PRESETS, data.presetId)
      ? data.presetId
      : "nun_emerald";
    const config: LogoConfig = {
      mode: data.mode,
      presetId: safePreset,
      customDataUrl: cleanUrl,
      customName: data.customName,
      showLogo: data.showLogo,
    };
    await db.execute(
      sql`update organization_settings set logo_config=${JSON.stringify(config)}::jsonb, updated_at=now() where id=1`,
    );
    await audit(db, actor.id, "LOGO_UPDATED", "organization_settings", "1");
    return { ok: true };
  }

  if (action === "save-brand-settings") {
    const data = z
      .object({
        name: z.string().trim().min(2).max(160),
        tagline: z.string().trim().min(2).max(300).optional(),
        whatsapp: z.string().trim().min(7).max(25).optional(),
        areaOffline: z.string().trim().min(2).max(300).optional(),
        honorPerSantriBulan: z.coerce.number().int().min(0),
        reminderDayStart: z.coerce.number().int().min(1).max(28),
      })
      .parse(input);
    const normalizedWa = data.whatsapp ? `+${normalizeWaDigits(data.whatsapp)}` : undefined;
    await db.transaction(async (tx) => {
      await tx.execute(
        sql`update organization_settings
            set name=${data.name},
                tagline=coalesce(${data.tagline ?? null}, tagline),
                whatsapp=coalesce(${normalizedWa ?? null}, whatsapp),
                area_offline=coalesce(${data.areaOffline ?? null}, area_offline),
                honor_per_santri_bulan=${data.honorPerSantriBulan},
                reminder_day_start=${data.reminderDayStart},
                updated_at=now()
            where id=1`,
      );
      await audit(tx, actor.id, "BRAND_SETTINGS_UPDATED", "organization_settings", "1");
    });
    return { ok: true };
  }

  // CRUD Program & Metode Belajar fleksibel
  if (action === "create-program") {
    const data = z
      .object({
        name: z.string().trim().min(2).max(100),
        kind: z.string().trim().min(2).max(30).optional(),
        monthlyFee: z.coerce.number().int().min(0),
        description: z.string().trim().min(2).max(1000),
        learningMethods: z
          .array(z.string().trim().min(1).max(40))
          .min(1)
          .default(["Online", "Offline"]),
        indicators: z
          .array(z.string().trim().min(1).max(120))
          .min(3)
          .max(3)
          .default(["Ketepatan Bacaan", "Kelancaran & Adab", "Capaian Target"]),
      })
      .parse(input);

    const kind =
      data.kind?.toUpperCase().replace(/[^A-Z0-9_]/g, "").slice(0, 28) ||
      data.name.toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 28) ||
      "CUSTOM";
    const methods = [...new Set(data.learningMethods.map((m) => m.trim()).filter(Boolean))];

    const createdId = await db.transaction(async (tx) => {
      const maxSort = (
        await tx.execute(sql`select coalesce(max(sort_order), 0)::int as m from programs`)
      ).rows[0];
      const nextSort = Number(maxSort?.m ?? 0) + 1;
      const inserted = (
        await tx.execute(
          sql`insert into programs (name, kind, description, monthly_fee, learning_methods, indicators, sort_order, active)
              values (${data.name}, ${kind}, ${data.description}, ${data.monthlyFee}, ${JSON.stringify(methods)}::jsonb, ${JSON.stringify(data.indicators)}::jsonb, ${nextSort}, true)
              returning id`,
        )
      ).rows[0];
      await audit(tx, actor.id, "PROGRAM_CREATED", "programs", String(inserted.id), {
        name: data.name,
        methods,
      });
      return String(inserted.id);
    });
    return { ok: true, id: createdId };
  }

  if (action === "delete-program") {
    const data = z.object({ id: uuid }).parse(input);
    await db.transaction(async (tx) => {
      const activeCount = (
        await tx.execute(sql`select count(*)::int as n from programs where active=true`)
      ).rows[0];
      if (Number(activeCount?.n ?? 0) <= 1) {
        fail(400, "Minimal harus tersisa 1 program aktif di sistem.");
      }
      await tx.execute(
        sql`update programs set active=false, updated_at=now() where id=${data.id}`,
      );
      await audit(tx, actor.id, "PROGRAM_DELETED", "programs", data.id);
    });
    return { ok: true };
  }

  if (action === "save-programs") {
    const data = z
      .object({
        syncUnpaid: z.boolean().default(true),
        programs: z
          .array(
            z.object({
              id: uuid,
              name: z.string().trim().min(2).max(100),
              monthlyFee: z.coerce.number().int().min(0),
              description: z.string().trim().min(2).max(1000),
              learningMethods: z.array(z.string().trim().min(1).max(40)).min(1).optional(),
              indicators: z.array(z.string().trim().min(1).max(120)).min(3).max(3).optional(),
            }),
          )
          .min(1),
      })
      .parse(input);

    const period = currentJakartaPeriod();
    await db.transaction(async (tx) => {
      for (const prog of data.programs) {
        const cleanMethods = prog.learningMethods
          ? [...new Set(prog.learningMethods.map((m) => m.trim()).filter(Boolean))]
          : null;
        await tx.execute(
          sql`update programs
              set name=${prog.name},
                  monthly_fee=${prog.monthlyFee},
                  description=${prog.description},
                  learning_methods=coalesce(${cleanMethods ? JSON.stringify(cleanMethods) : null}::jsonb, learning_methods),
                  indicators=coalesce(${prog.indicators ? JSON.stringify(prog.indicators) : null}::jsonb, indicators),
                  updated_at=now()
              where id=${prog.id}`,
        );
        if (data.syncUnpaid) {
          // Hormati settingan iuran kustom khusus admin (custom_fee_enabled = false saja yang disinkronkan!)
          await tx.execute(
            sql`update student_profiles
                set monthly_fee=${prog.monthlyFee}, level=${prog.name}, updated_at=now()
                where program_id=${prog.id} and status='AKTIF' and custom_fee_enabled=false`,
          );
          await tx.execute(
            sql`update student_profiles
                set level=${prog.name}, updated_at=now()
                where program_id=${prog.id} and status='AKTIF' and custom_fee_enabled=true`,
          );
          await tx.execute(
            sql`update invoices
                set amount=${prog.monthlyFee}, updated_at=now()
                where period=${period}
                  and paid=0
                  and status='BELUM_BAYAR'
                  and (ui_status is null or ui_status='BELUM_BAYAR')
                  and student_id in (
                    select id from student_profiles where program_id=${prog.id} and custom_fee_enabled=false
                  )`,
          );
        }
      }
      await audit(tx, actor.id, "PROGRAMS_UPDATED", "programs", undefined);
    });
    return { ok: true };
  }

  if (action === "save-wa-groups") {
    const data = z
      .object({
        santriPutra: z.string().trim().url(),
        santriPutri: z.string().trim().url(),
        pengajarPutra: z.string().trim().url(),
        pengajarPutri: z.string().trim().url(),
      })
      .parse(input);
    for (const u of Object.values(data)) {
      if (!isValidHttpUrl(u)) fail(400, "Tautan grup WA harus berupa URL yang valid");
    }
    await db.execute(
      sql`update organization_settings set wa_groups=${JSON.stringify(data)}::jsonb, updated_at=now() where id=1`,
    );
    await audit(db, actor.id, "WA_GROUPS_UPDATED", "organization_settings", "1");
    return { ok: true };
  }

  fail(404, "Aksi portal tidak dikenal");
}
