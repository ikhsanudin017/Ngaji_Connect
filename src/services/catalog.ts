import { z } from "zod";
import { sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { type Actor } from "@/lib/domain";
import { modules } from "@/lib/modules";
import { studentScope, requireStudent, teacherId, requireLesson } from "@/lib/access";
import { fail } from "@/lib/errors";
import { audit, decryptPassword, encryptPassword, hashPassword } from "@/lib/auth";
import { insertRow, updateRow } from "@/lib/sql";
import {
  text,
  note,
  optionalText,
  optionalPhone,
  uuid,
  userSchema,
  studentSchema,
  passwordSchema,
} from "@/lib/validation";
import { dateSchema, rupiahSchema } from "@/lib/domain";

const schemas: Record<string, z.ZodType> = {
  pengguna: userSchema,
  santri: studentSchema,
  pendaftar: z.object({
    name: text,
    whatsapp: optionalPhone,
    email: z.email().nullable().optional(),
    program_interest: optionalText,
    level: optionalText,
    availability: note,
    notes: note,
    status: z.enum(["BARU", "DITINJAU", "DITERIMA", "DITOLAK"]),
    admin_note: note,
  }),
  pengajar: z.object({
    user_id: uuid,
    specialization: optionalText,
    bio: note,
  }),
  wali: z.object({ user_id: uuid, address: note }),
  program: z.object({
    name: text,
    kind: z.enum([
      "IQRA",
      "QURAN",
      "TAHFIDZ",
      "TAJWID",
      "MURAJAAH",
      "DOA",
      "LAINNYA",
    ]),
    description: note,
    active: z.boolean(),
  }),
  paket: z.object({
    name: text,
    program_id: uuid,
    meetings_per_week: z.number().int().min(1).max(7),
    duration_minutes: z.number().int().min(10).max(240),
    monthly_fee: rupiahSchema,
    effective_date: dateSchema,
    description: note,
    active: z.boolean(),
  }),
  kelas: z.object({
    name: text,
    program_id: uuid,
    description: note,
    active: z.boolean(),
  }),
  "relasi-wali": z.object({ parent_id: uuid, student_id: uuid }),
  "relasi-pengajar": z.object({ teacher_id: uuid, student_id: uuid }),
  "anggota-kelas": z.object({ class_id: uuid, student_id: uuid }),
  "pengajar-kelas": z.object({ teacher_id: uuid, class_id: uuid }),
  tugas: z.object({
    student_id: uuid,
    teacher_id: uuid,
    title: text,
    description: note,
    due_date: dateSchema,
    completed: z.boolean(),
  }),
  rekening: z.object({
    bank_name: text,
    account_number: z.string().regex(/^[0-9 -]{4,50}$/),
    account_holder: text,
    instructions: note,
    whatsapp: optionalPhone,
    is_primary: z.boolean(),
    active: z.boolean(),
  }),
  template: z.object({
    kind: z.enum([
      "PAYMENT_REMINDER",
      "PAYMENT_RECEIVED",
      "LESSON_REMINDER",
      "LESSON_RESCHEDULED",
      "LESSON_CANCELLED",
      "REPORT_PUBLISHED",
      "EVALUATION_PUBLISHED",
    ]),
    name: z.string().regex(/^[a-z0-9_]{1,100}$/),
    language: z.string().regex(/^[a-z]{2}(_[A-Z]{2})?$/),
    body: z.string().min(1).max(5000),
    parameter_keys: z
      .array(
        z.enum(["period", "remaining", "due_date", "portal", "amount", "time"]),
      )
      .max(10),
    enabled: z.boolean(),
  }),
  "hari-libur": z.object({ name: text, date: dateSchema }),
};
const tables: Record<string, string> = {
  pengguna: "users",
  santri: "student_profiles",
  pendaftar: "student_applications",
  pengajar: "teacher_profiles",
  wali: "parent_profiles",
  program: "programs",
  paket: "learning_packages",
  kelas: "classes",
  "relasi-wali": "parent_students",
  "relasi-pengajar": "teacher_students",
  "anggota-kelas": "class_members",
  "pengajar-kelas": "teacher_classes",
  jadwal: "lesson_sessions",
  absensi: "attendance_records",
  jurnal: "learning_records",
  tugas: "assignments",
  evaluasi: "evaluations",
  rapor: "report_cards",
  tagihan: "invoices",
  pembayaran: "payments",
  rekening: "bank_accounts",
  template: "notification_templates",
  notifikasi: "notification_jobs",
  audit: "audit_logs",
  otomatisasi: "automation_runs",
  "hari-libur": "holidays",
};
export function checkModule(actor: Actor, key: string, write = false) {
  const meta = modules[key];
  if (!meta || !Object.hasOwn(modules, key)) fail(404, "Modul tidak ditemukan");
  if (!(write ? meta.write : meta.read).includes(actor.role))
    fail(403, "Modul tidak dapat diakses");
  return meta;
}
export function queryModule(
  actor: Actor,
  key: string,
  includeArchived = false,
) {
  checkModule(actor, key);
  let select: SQL = sql`r.*`,
    from: SQL = sql`${sql.identifier(tables[key])} r`,
    where: SQL = sql`true`;
  const selfStudent = studentScope(actor, sql`r.student_id`);
  if (key === "pengguna")
    select = sql`r.id,r.name,r.username,r.email,r.role,r.active,r.whatsapp,r.must_change_password,r.created_at`;
  if (key === "santri") {
    from = sql`student_profiles r join users u on u.id=r.user_id`;
    select =
      actor.role === "BENDAHARA"
        ? sql`r.id,r.student_code,u.name,r.status,r.created_at`
        : actor.role === "PENGAJAR"
          ? sql`r.id,r.student_code,r.nickname,r.gender,r.start_date,r.end_date,r.level,r.status,r.notes,r.created_at,r.learning_mode,r.domicile,r.home_address,r.maps_url,u.name`
          : sql`r.*,u.name,u.username,u.must_change_password`;
    where = studentScope(actor, sql`r.id`);
  }
  if (key === "pendaftar") {
    select = sql`r.id,r.name,r.whatsapp,r.email,r.program_interest,r.level,r.availability,r.notes,r.status,r.admin_note,r.created_at,r.reviewed_at,(select sp.id from student_profiles sp join users u on u.id=sp.user_id where u.active and lower(u.name)=lower(r.name) and (sp.whatsapp=r.whatsapp or sp.whatsapp is null or r.whatsapp is null) order by sp.created_at desc limit 1) as account_student_id`;
  }
  if (key === "pengajar" || key === "wali") {
    from = sql`${sql.identifier(tables[key])} r join users u on u.id=r.user_id`;
    select = sql`r.*,u.name,u.username,u.whatsapp,u.active,u.must_change_password`;
    if (actor.role === "PENGAJAR") where = sql`r.user_id=${actor.id}`;
  }
  if (key === "kelas") {
    from = sql`classes r join programs p on p.id=r.program_id`;
    select = sql`r.*,p.name as program_name`;
    if (actor.role === "PENGAJAR")
      where = sql`r.id in (select tc.class_id from teacher_classes tc join teacher_profiles t on t.id=tc.teacher_id where t.user_id=${actor.id})`;
  }
  if (["relasi-wali", "relasi-pengajar", "anggota-kelas"].includes(key)) {
    from = sql`${sql.identifier(tables[key])} r join student_profiles s on s.id=r.student_id join users su on su.id=s.user_id`;
    if (key === "relasi-wali") {
      from = sql`${from} join parent_profiles p on p.id=r.parent_id join users pu on pu.id=p.user_id`;
      select = sql`r.*,su.name as student_name,pu.name as parent_name`;
    }
    if (key === "relasi-pengajar") {
      from = sql`${from} join teacher_profiles t on t.id=r.teacher_id join users tu on tu.id=t.user_id`;
      select = sql`r.*,su.name as student_name,tu.name as teacher_name`;
    }
    if (key === "anggota-kelas") {
      from = sql`${from} join classes c on c.id=r.class_id`;
      select = sql`r.*,su.name as student_name,c.name as class_name`;
    }
  }
  if (key === "pengajar-kelas") {
    from = sql`teacher_classes r join teacher_profiles t on t.id=r.teacher_id join users u on u.id=t.user_id join classes c on c.id=r.class_id`;
    select = sql`r.*,u.name as teacher_name,c.name as class_name`;
  }
  if (key === "jadwal") {
    from = sql`lesson_sessions r join programs p on p.id=r.program_id join teacher_profiles t on t.id=r.teacher_id join users u on u.id=t.user_id`;
    select = sql`r.*,p.name as program_name,u.name as teacher_name`;
    where =
      actor.role === "SUPER_ADMIN"
        ? sql`true`
        : actor.role === "PENGAJAR"
          ? sql`t.user_id=${actor.id}`
          : sql`exists(select 1 from lesson_participants lp where lp.session_id=r.id and ${studentScope(actor, sql`lp.student_id`)})`;
  }
  if (
    ["absensi", "jurnal", "tugas", "evaluasi", "rapor", "tagihan"].includes(key)
  ) {
    from = sql`${sql.identifier(tables[key])} r join student_profiles s on s.id=r.student_id join users u on u.id=s.user_id`;
    select = sql`r.*,u.name as student_name`;
    where = selfStudent;
    if (key === "absensi" || key === "jurnal") {
      from = sql`${from} join lesson_sessions l on l.id=r.session_id join teacher_profiles t on t.id=r.teacher_id join users tu on tu.id=t.user_id`;
      select = sql`${select},l.starts_at,tu.name as teacher_name`;
      where = sql`${where} and l.status not in ('DIBATALKAN','DIJADWALKAN_ULANG')`;
      if (key === "jurnal")
        select = sql`${select},(select coalesce(jsonb_object_agg(a.indicator,a.score),'{}'::jsonb) from assessment_scores a where a.learning_record_id=r.id) as scores,(select a.status from attendance_records a where a.session_id=r.session_id and a.student_id=r.student_id) as attendance,(select a.notes from attendance_records a where a.session_id=r.session_id and a.student_id=r.student_id) as attendance_notes`;
    }
    if (
      ["jurnal", "evaluasi", "rapor"].includes(key) &&
      ["SANTRI", "ORANG_TUA"].includes(actor.role)
    )
      where = sql`${where} and r.status='PUBLISHED'`;
    if (key === "tagihan")
      select = sql`${select},r.amount-r.discount-r.paid as remaining`;
  }
  if (key === "pembayaran") {
    from = sql`payments r join invoices i on i.id=r.invoice_id join student_profiles s on s.id=i.student_id join users u on u.id=s.user_id`;
    select = sql`r.*,u.name as student_name,i.number as invoice_number,i.student_id`;
    where = studentScope(actor, sql`i.student_id`);
  }
  if (key === "rekening" && ["SANTRI", "ORANG_TUA"].includes(actor.role))
    where = sql`r.active`;
  if (key === "audit") {
    from = sql`audit_logs r left join users u on u.id=r.actor_id`;
    select = sql`r.*,u.name as actor_name`;
  }
  if (!includeArchived) {
    if (key === "pengguna") where = sql`${where} and r.active`;
    if (key === "santri") where = sql`${where} and r.status<>'NONAKTIF' and u.active`;
    if (key === "pengajar" || key === "wali") where = sql`${where} and u.active`;
    if (["program", "paket", "kelas", "rekening"].includes(key))
      where = sql`${where} and r.active`;
    if (key === "template") where = sql`${where} and r.enabled`;
    if (["relasi-wali", "relasi-pengajar", "anggota-kelas"].includes(key))
      where = sql`${where} and s.status<>'NONAKTIF' and su.active`;
    if (key === "relasi-wali") where = sql`${where} and pu.active`;
    if (key === "relasi-pengajar") where = sql`${where} and tu.active`;
    if (key === "pengajar-kelas") where = sql`${where} and u.active and c.active`;
  }
  return { select, from, where };
}
export async function listModule(
  actor: Actor,
  key: string,
  params: URLSearchParams,
  exportAll = false,
) {
  const includeArchived = params.get("archived") === "1" || params.get("status") === "NONAKTIF";
  const { select, from, where: base } = queryModule(actor, key, includeArchived);
  let where = base;
  const id = params.get("id");
  if (id) where = sql`${where} and r.id=${uuid.parse(id)}`;
  const student = params.get("student_id");
  if (student) {
    uuid.parse(student);
    await requireStudent(actor, student);
    if (key === "santri") where = sql`${where} and r.id=${student}`;
    else if (key === "jadwal")
      where = sql`${where} and exists(select 1 from lesson_participants sp where sp.session_id=r.id and sp.student_id=${student})`;
    else if (key === "pembayaran")
      where = sql`${where} and i.student_id=${student}`;
    else if (
      ["absensi", "jurnal", "tugas", "evaluasi", "rapor", "tagihan"].includes(
        key,
      )
    )
      where = sql`${where} and r.student_id=${student}`;
  }
  const status = params.get("status");
  if (
    status &&
    [
      "santri",
      "jadwal",
      "absensi",
      "jurnal",
      "evaluasi",
      "rapor",
      "tagihan",
      "pembayaran",
      "notifikasi",
    ].includes(key)
  )
    where = sql`${where} and r.status::text=${status}`;
  const period = params.get("period");
  if (period && key === "tagihan") where = sql`${where} and r.period=${period}`;
  const filterColumns: Record<string, SQL | undefined> = {
    teacher_id: [
      "jadwal",
      "jurnal",
      "absensi",
      "tugas",
      "evaluasi",
      "rapor",
    ].includes(key)
      ? sql`r.teacher_id`
      : undefined,
    program_id:
      key === "jadwal"
        ? sql`r.program_id`
        : ["jurnal", "absensi"].includes(key)
          ? sql`l.program_id`
          : undefined,
    class_id:
      key === "jadwal"
        ? sql`r.class_id`
        : ["jurnal", "absensi"].includes(key)
          ? sql`l.class_id`
          : undefined,
  };
  for (const [name, column] of Object.entries(filterColumns)) {
    const value = params.get(name);
    if (!value) continue;
    uuid.parse(value);
    if (!column) fail(400, "Filter tidak tersedia untuk modul ini");
    where = sql`${where} and ${column}=${value}::uuid`;
  }
  const fromDate = params.get("from"),
    toDate = params.get("to");
  if (fromDate) dateSchema.parse(fromDate);
  if (toDate) dateSchema.parse(toDate);
  if (fromDate && toDate && toDate < fromDate)
    fail(400, "Rentang tanggal tidak valid");
  const dateExpression =
    key === "jadwal"
      ? sql`(r.starts_at at time zone 'Asia/Jakarta')::date`
      : ["jurnal", "absensi"].includes(key)
        ? sql`(l.starts_at at time zone 'Asia/Jakarta')::date`
        : key === "pembayaran"
          ? sql`(r.paid_at at time zone 'Asia/Jakarta')::date`
          : key === "tagihan"
            ? sql`r.due_date`
            : key === "evaluasi"
              ? sql`r.period_start`
              : key === "santri"
                ? sql`r.start_date`
                : key === "tugas"
                  ? sql`r.due_date`
                  : sql`(r.created_at at time zone 'Asia/Jakarta')::date`;
  if (fromDate) where = sql`${where} and ${dateExpression}>=${fromDate}::date`;
  if (toDate) where = sql`${where} and ${dateExpression}<=${toDate}::date`;
  const search = params.get("q")?.trim().slice(0, 100);
  let query = sql`select ${select} from ${from} where ${where}`;
  // Search the already-authorized projection, never password hashes or unrelated identities.
  if (search)
    query = sql`select * from (${query}) scoped where to_jsonb(scoped)::text ilike ${"%" + search.replace(/[\\%_]/g, "\\$&") + "%"}`;
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(100000)
    .parse(params.get("page") ?? 1);
  const pageSize = exportAll ? 5000 : 20;
  const total = await getDb().execute(
    sql`select count(*)::int as count from (${query}) counted`,
  );
  const dateColumn = ["jadwal", "jurnal", "absensi"].includes(key)
    ? "starts_at"
    : "created_at";
  const result = await getDb().execute(
    sql`select * from (${query}) data order by ${sql.identifier(dateColumn)} desc,id desc limit ${pageSize} offset ${exportAll ? 0 : (page - 1) * pageSize}`,
  );
  const passwordByUser = new Map<string, string | null>();
  if (
    actor.role === "SUPER_ADMIN" &&
    !exportAll &&
    ["santri", "pengajar", "wali", "pengguna"].includes(key) &&
    result.rows.length > 0
  ) {
    const userIds = [
      ...new Set(
        result.rows
          .map((row) => String(key === "pengguna" ? row.id : row.user_id ?? ""))
          .filter(Boolean),
      ),
    ];
    if (userIds.length > 0) {
      const secrets = await getDb().execute(
        sql`select id, password_encrypted from users where id in (${sql.join(
          userIds.map((u) => sql`${u}::uuid`),
          sql`, `,
        )})`,
      );
      for (const secretRow of secrets.rows) {
        passwordByUser.set(
          String(secretRow.id),
          decryptPassword(secretRow.password_encrypted),
        );
      }
    }
  }
  return {
    rows: result.rows.map((row): Record<string, unknown> => {
      const targetUserId = String(key === "pengguna" ? row.id : row.user_id ?? "");
      const mapped: Record<string, unknown> = Object.fromEntries(
        Object.entries(row).map(([colKey, value]) => [
          colKey,
          [
            "starts_at",
            "ends_at",
            "paid_at",
            "created_at",
            "updated_at",
            "published_at",
            "scheduled_at",
            "sent_at",
            "locked_at",
            "verified_at",
          ].includes(colKey) && value
            ? new Date(String(value)).toISOString()
            : value,
        ]),
      );
      if (passwordByUser.size > 0) {
        mapped.current_password = passwordByUser.get(targetUserId) ?? null;
      }
      return mapped;
    }),
    total: Number(total.rows[0].count),
    page,
    pageSize,
  };
}
export async function writeCatalog(
  actor: Actor,
  key: string,
  input: unknown,
  id?: string,
) {
  const meta = checkModule(actor, key, true);
  if (!schemas[key]) fail(400, "Gunakan alur khusus modul ini");
  if (id && !meta.editable)
    fail(400, "Data ini tidak dapat diedit melalui formulir umum");
  const rawInput =
    typeof input === "object" && input !== null
      ? { ...(input as Record<string, unknown>) }
      : input;
  let newPassword: string | undefined;
  let forcePasswordChange = false;
  if (rawInput && typeof rawInput === "object") {
    if ("must_change_password" in rawInput) {
      forcePasswordChange = rawInput.must_change_password === true;
      delete rawInput.must_change_password;
    }
    if (
      ["santri", "pengajar", "wali"].includes(key) &&
      id &&
      "new_password" in rawInput
    ) {
      const candidate = rawInput.new_password;
      delete rawInput.new_password;
      if (typeof candidate === "string" && candidate.trim().length > 0) {
        if (actor.role !== "SUPER_ADMIN") fail(403, "Akses admin diperlukan");
        newPassword = passwordSchema.parse(candidate);
      }
    }
  }
  const validator =
    key === "pengguna" && id
      ? userSchema.omit({ password: true, role: true })
      : schemas[key];
  const data = validator.parse(rawInput) as Record<string, unknown>;
  if (key === "pendaftar") {
    data.reviewed_by = actor.id;
    data.reviewed_at = new Date().toISOString();
  }
  return getDb().transaction(async (tx) => {
    if (key === "rekening")
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended('bank-primary',0))`,
      );
    if (id) {
      uuid.parse(id);
      if (
        !(
          await tx.execute(
            sql`select id from ${sql.identifier(tables[key])} where id=${id} for update`,
          )
        ).rows.length
      )
        fail(404, "Data tidak ditemukan");
    }
    if (key === "pengguna" && !id) {
      const password = String(data.password);
      delete data.password;
      data.password_hash = await hashPassword(password);
      data.password_encrypted = encryptPassword(password);
      data.must_change_password = forcePasswordChange;
    }
    if (key === "pengguna" && id) {
      if (id === actor.id && data.active === false)
        fail(400, "Anda tidak dapat menonaktifkan akun sendiri");
      if (data.active === false)
        await tx.execute(sql`delete from auth_sessions where user_id=${id}`);
    }
    if (["santri", "pengajar", "wali"].includes(key)) {
      const expected =
        key === "santri"
          ? "SANTRI"
          : key === "pengajar"
            ? "PENGAJAR"
            : "ORANG_TUA";
      if (
        !(
          await tx.execute(
            sql`select id from users where id=${data.user_id} and role=${expected}`,
          )
        ).rows.length
      )
        fail(400, "Peran akun tidak sesuai dengan profil");
      if (id) {
        const previous = (
          await tx.execute(
            sql`select user_id from ${sql.identifier(tables[key])} where id=${id}`,
          )
        ).rows[0];
        if (previous.user_id !== data.user_id)
          fail(400, "Akun profil tidak dapat diganti");
      }
      if (key === "santri" && !id)
        data.student_code = `NC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    }
    if (key === "tugas") {
      await requireStudent(actor, String(data.student_id), tx);
      const teacher = await teacherId(actor, String(data.teacher_id), tx);
      if (teacher !== data.teacher_id) fail(403, "Pengajar tidak sesuai");
      if (id && actor.role !== "SUPER_ADMIN") {
        const previous = (
          await tx.execute(
            sql`select teacher_id,student_id from assignments where id=${id}`,
          )
        ).rows[0];
        if (
          previous.teacher_id !== teacher ||
          previous.student_id !== data.student_id
        )
          fail(403, "Tugas bukan milik Anda");
      }
    }
    if (key === "rekening" && data.is_primary) {
      await tx.execute(
        sql`update bank_accounts set is_primary=false where is_primary=true`,
      );
    }
    const row = id
      ? await updateRow(tx, tables[key], id, data)
      : await insertRow(tx, tables[key], data);
    if (newPassword && id) {
      const targetUserId = String(data.user_id);
      if (targetUserId === actor.id)
        fail(400, "Gunakan halaman profil untuk akun sendiri");
      await tx.execute(
        sql`update users set password_hash=${await hashPassword(newPassword)},password_encrypted=${encryptPassword(newPassword)},must_change_password=${forcePasswordChange},updated_at=now() where id=${targetUserId}`,
      );
      await tx.execute(
        sql`delete from auth_sessions where user_id=${targetUserId}`,
      );
      await audit(tx, actor.id, "RESET-PASSWORD", "users", targetUserId);
    }
    await audit(
      tx,
      actor.id,
      id ? "UPDATED" : "CREATED",
      tables[key],
      String(row.id),
    );
    return { id: row.id };
  });
}
export async function removeRelation(actor: Actor, key: string, id: string) {
  if (
    actor.role !== "SUPER_ADMIN" ||
    ![
      "relasi-wali",
      "relasi-pengajar",
      "anggota-kelas",
      "pengajar-kelas",
    ].includes(key)
  )
    fail(403, "Hubungan tidak dapat dihapus");
  return getDb().transaction(async (tx) => {
    await tx.execute(
      sql`delete from ${sql.identifier(tables[key])} where id=${uuid.parse(id)}`,
    );
    await audit(tx, actor.id, "RELATION_REMOVED", tables[key], id);
    return { id };
  });
}

// One transaction: a new login, its profile and explicitly selected relationships.
export async function registerProfile(actor: Actor, key: string, input: unknown) {
  if (actor.role !== "SUPER_ADMIN") fail(403, "Akses admin diperlukan");
  if (!["santri", "pengajar", "wali"].includes(key))
    fail(400, "Jenis pendaftaran tidak tersedia");
  const role = key === "santri" ? "SANTRI" : key === "pengajar" ? "PENGAJAR" : "ORANG_TUA";
  const request = z.object({
    account: userSchema.omit({ role: true, active: true }),
    profile: z.record(z.string(), z.unknown()),
    must_change_password: z.boolean().optional(),
    teacher_id: uuid.nullable().optional(),
    parent_id: uuid.nullable().optional(),
    student_id: uuid.nullable().optional(),
    application_id: uuid.nullable().optional(),
  }).parse(input);
  const { password, ...account } = request.account;
  const password_hash = await hashPassword(password);
  const password_encrypted = encryptPassword(password);
  return getDb().transaction(async (tx) => {
    const user = await insertRow(tx, "users", {
      ...account,
      role,
      active: true,
      must_change_password: Boolean(request.must_change_password),
      password_hash,
      password_encrypted,
    });
    await audit(tx, actor.id, "CREATED", "users", String(user.id));
    const data = schemas[key].parse({ ...request.profile, user_id: user.id }) as Record<string, unknown>;
    if (key === "santri") data.student_code = `NC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const profile = await insertRow(tx, tables[key], data);
    await audit(tx, actor.id, "CREATED", tables[key], String(profile.id));
    if (key === "santri" && request.teacher_id) {
      await teacherId(actor, request.teacher_id, tx);
      const link = await insertRow(tx, "teacher_students", { teacher_id: request.teacher_id, student_id: profile.id });
      await audit(tx, actor.id, "CREATED", "teacher_students", String(link.id));
    }
    if (key === "santri" && request.parent_id) {
      const parent = (await tx.execute(sql`select p.id from parent_profiles p join users u on u.id=p.user_id where p.id=${request.parent_id} and u.active`)).rows[0];
      if (!parent) fail(400, "Wali tidak aktif atau tidak ditemukan");
      const link = await insertRow(tx, "parent_students", { parent_id: parent.id, student_id: profile.id });
      await audit(tx, actor.id, "CREATED", "parent_students", String(link.id));
    }
    if (key !== "santri" && request.student_id) {
      await requireStudent(actor, request.student_id, tx);
      const table = key === "pengajar" ? "teacher_students" : "parent_students";
      const link = await insertRow(tx, table, {
        [key === "pengajar" ? "teacher_id" : "parent_id"]: profile.id,
        student_id: request.student_id,
      });
      await audit(tx, actor.id, "CREATED", table, String(link.id));
    }
    if (key === "santri" && request.application_id) {
      const updated = (
        await tx.execute(
          sql`update student_applications set status='DITERIMA', reviewed_by=${actor.id}, reviewed_at=now(), updated_at=now() where id=${request.application_id} returning id`,
        )
      ).rows[0];
      if (updated) {
        await audit(tx, actor.id, "UPDATED", "student_applications", request.application_id);
      }
    }
    return { id: profile.id, user_id: user.id };
  });
}

// Removal deliberately preserves historical records and their foreign keys.
export async function removeRecord(actor: Actor, key: string, id: string) {
  checkModule(actor, key, true);
  uuid.parse(id);
  const relations = ["relasi-wali", "relasi-pengajar", "anggota-kelas", "pengajar-kelas"];
  if (relations.includes(key)) return removeRelation(actor, key, id);
  const archivable = ["pengguna", "santri", "pengajar", "wali", "program", "paket", "kelas", "rekening", "template"];
  const removable = ["hari-libur", "tugas", "jurnal", "evaluasi", "rapor", "pendaftar"];
  if (!archivable.includes(key) && !removable.includes(key))
    fail(403, "Riwayat ini tidak dapat dihapus");
  const table = tables[key];
  return getDb().transaction(async (tx) => {
    if (key === "rekening")
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('bank-primary',0))`);
    // Journal changes lock the lesson first, just as saveJournal does.
    if (key === "jurnal") {
      const ref = (await tx.execute(sql`select session_id from learning_records where id=${id}`)).rows[0];
      if (!ref) fail(404, "Jurnal tidak ditemukan");
      await requireLesson(actor, String(ref.session_id), tx, true);
      await tx.execute(sql`select id from lesson_sessions where id=${ref.session_id} for update`);
    }
    const row = (await tx.execute(sql`select * from ${sql.identifier(table)} where id=${id} for update`)).rows[0];
    if (!row) fail(404, "Data tidak ditemukan");
    if (key === "pendaftar" && row.status !== "DITOLAK")
      fail(400, "Pendaftar hanya dapat dihapus setelah ditolak");
    if (archivable.includes(key)) {
      if (key === "pengguna" || ["santri", "pengajar", "wali"].includes(key)) {
        const user = key === "pengguna" ? id : String(row.user_id);
        if (user === actor.id) fail(400, "Anda tidak dapat menonaktifkan akun sendiri");
        await tx.execute(sql`update users set active=false,updated_at=now() where id=${user}`);
        await tx.execute(sql`delete from auth_sessions where user_id=${user}`);
        if (key === "santri")
          await tx.execute(sql`update student_profiles set status='NONAKTIF',updated_at=now() where id=${id}`);
        if (key === "pengguna")
          await tx.execute(sql`update student_profiles set status='NONAKTIF',updated_at=now() where user_id=${user}`);
      } else {
        await updateRow(tx, table, id, key === "template" ? { enabled: false } : key === "rekening" ? { active: false, is_primary: false } : { active: false });
      }
      await audit(tx, actor.id, "ARCHIVED", table, id);
      return { id, archived: true };
    }
    if (["tugas", "jurnal", "evaluasi", "rapor"].includes(key)) {
      await requireStudent(actor, String(row.student_id), tx);
      if (actor.role !== "SUPER_ADMIN" && String(row.teacher_id) !== await teacherId(actor, undefined, tx))
        fail(403, "Catatan bukan milik Anda");
      if (key !== "tugas" && row.status !== "DRAFT")
        fail(409, "Catatan terbit harus dipertahankan sebagai riwayat");
      if (key === "tugas" && row.completed)
        fail(409, "Tugas yang sudah selesai harus dipertahankan");
      if (key === "evaluasi" && (await tx.execute(sql`select id from report_cards where evaluation_id=${id} limit 1`)).rows.length)
        fail(409, "Hapus draft rapor yang terkait terlebih dahulu");
    }
    await tx.execute(sql`delete from ${sql.identifier(table)} where id=${id}`);
    await audit(tx, actor.id, "DELETED", table, id);
    return { id, archived: false };
  });
}
