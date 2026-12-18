import { sql } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  date,
  integer,
  jsonb,
  uniqueIndex,
  index,
  check,
  primaryKey,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("user_role", [
  "SUPER_ADMIN",
  "PENGAJAR",
  "SANTRI",
  "ORANG_TUA",
  "BENDAHARA",
]);
export const studentStatus = pgEnum("student_status", [
  "AKTIF",
  "NONAKTIF",
  "LULUS",
]);
export const applicationStatus = pgEnum("student_application_status", [
  "BARU",
  "DITINJAU",
  "DITERIMA",
  "DITOLAK",
]);
export const sessionStatus = pgEnum("lesson_status", [
  "TERJADWAL",
  "BERLANGSUNG",
  "SELESAI",
  "DIBATALKAN",
  "DIJADWALKAN_ULANG",
]);
export const attendanceStatus = pgEnum("attendance_status", [
  "HADIR",
  "TERLAMBAT",
  "IZIN",
  "SAKIT",
  "ALFA",
  "BELUM_DIABSEN",
]);
export const publishStatus = pgEnum("publish_status", ["DRAFT", "PUBLISHED"]);
export const invoiceStatus = pgEnum("invoice_status", [
  "BELUM_BAYAR",
  "SEBAGIAN",
  "LUNAS",
  "JATUH_TEMPO",
  "DIBEBASKAN",
  "DIBATALKAN",
]);
export const paymentStatus = pgEnum("payment_status", [
  "PENDING",
  "VERIFIED",
  "REJECTED",
]);
export const jobStatus = pgEnum("notification_status", [
  "PENDING",
  "PROCESSING",
  "SENT",
  "DELIVERED",
  "FAILED",
  "SKIPPED",
  "UNKNOWN",
]);
const id = () => uuid("id").defaultRandom().primaryKey();
const times = () => ({
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const users = pgTable(
  "users",
  {
    id: id(),
    name: varchar("name", { length: 160 }).notNull(),
    username: varchar("username", { length: 80 }).notNull(),
    email: varchar("email", { length: 254 }),
    passwordHash: text("password_hash").notNull(),
    passwordEncrypted: text("password_encrypted"),
    role: roleEnum("role").notNull(),
    active: boolean("active").default(true).notNull(),
    mustChangePassword: boolean("must_change_password").default(true).notNull(),
    whatsapp: varchar("whatsapp", { length: 16 }),
    ...times(),
  },
  (t) => [
    uniqueIndex("users_username_unique").on(t.username),
    uniqueIndex("users_email_unique").on(t.email),
  ],
);
export const authSessions = pgTable(
  "auth_sessions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...times(),
  },
  (t) => [index("auth_sessions_user").on(t.userId)],
);
export const loginLimits = pgTable("login_limits", {
  key: text("key").primaryKey(),
  attempts: integer("attempts").notNull().default(0),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});
export const programs = pgTable("programs", {
  id: id(),
  name: varchar("name", { length: 100 }).notNull(),
  kind: varchar("kind", { length: 30 }).notNull().default("QURAN"),
  description: text("description"),
  monthlyFee: integer("monthly_fee").notNull().default(150000),
  learningMethods: jsonb("learning_methods")
    .$type<string[]>()
    .notNull()
    .default(["Online", "Offline"]),
  indicators: jsonb("indicators")
    .$type<string[]>()
    .notNull()
    .default([
      "Pengenalan Huruf & Harakat",
      "Kelancaran Membaca Sambung",
      "Ketepatan Panjang Pendek (Mad Dasar)",
    ]),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  ...times(),
});
export const learningPackages = pgTable(
  "learning_packages",
  {
    id: id(),
    name: varchar("name", { length: 100 }).notNull(),
    programId: uuid("program_id")
      .notNull()
      .references(() => programs.id),
    meetingsPerWeek: integer("meetings_per_week").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    monthlyFee: integer("monthly_fee").notNull(),
    description: text("description"),
    effectiveDate: date("effective_date").notNull(),
    active: boolean("active").notNull().default(true),
    ...times(),
  },
  (t) => [
    check(
      "package_valid",
      sql`${t.monthlyFee} >= 0 and ${t.meetingsPerWeek} between 1 and 7 and ${t.durationMinutes} between 10 and 240`,
    ),
  ],
);
export const teacherProfiles = pgTable("teacher_profiles", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id),
  teacherCode: varchar("teacher_code", { length: 40 }),
  gender: varchar("gender", { length: 12 }).notNull().default("LAKI_LAKI"),
  domicile: varchar("domicile", { length: 160 }),
  registrationSource: varchar("registration_source", { length: 120 }).default(
    "Didaftarkan Admin",
  ),
  bankName: varchar("bank_name", { length: 100 }),
  bankAccountNumber: varchar("bank_account_number", { length: 50 }),
  bankAccountHolder: varchar("bank_account_holder", { length: 160 }),
  specialization: text("specialization"),
  bio: text("bio"),
  ...times(),
});
export const parentProfiles = pgTable("parent_profiles", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id),
  address: text("address"),
  ...times(),
});
export const studentProfiles = pgTable(
  "student_profiles",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id),
    studentCode: varchar("student_code", { length: 30 }).notNull().unique(),
    nickname: varchar("nickname", { length: 80 }),
    gender: varchar("gender", { length: 12 }).notNull(),
    birthDate: date("birth_date"),
    guardianName: varchar("guardian_name", { length: 160 }),
    whatsapp: varchar("whatsapp", { length: 16 }),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    level: varchar("level", { length: 100 }).notNull(),
    programId: uuid("program_id").references(() => programs.id),
    packageId: uuid("package_id").references(() => learningPackages.id),
    ageCategory: varchar("age_category", { length: 60 })
      .notNull()
      .default("Anak / Pelajar"),
    learningMode: varchar("learning_mode", { length: 20 })
      .notNull()
      .default("Online"),
    onlinePlatform: varchar("online_platform", { length: 40 }).default(
      "Google Meet",
    ),
    learningLink: text("learning_link"),
    schedulePreference: varchar("schedule_preference", { length: 160 }),
    meetingsPerWeek: integer("meetings_per_week").notNull().default(2),
    scheduleDays: jsonb("schedule_days").$type<number[]>().notNull().default([]),
    scheduleTime: varchar("schedule_time", { length: 10 }).default("16:00"),
    domicile: varchar("domicile", { length: 160 }),
    homeAddress: text("home_address"),
    mapsUrl: text("maps_url"),
    initialAchievement: text("initial_achievement"),
    initialScore: integer("initial_score"),
    monthlyFee: integer("monthly_fee").notNull().default(0),
    customFeeEnabled: boolean("custom_fee_enabled").notNull().default(false),
    adminFeeNote: text("admin_fee_note"),
    status: studentStatus("status").notNull().default("AKTIF"),
    notes: text("notes"),
    ...times(),
  },
  (t) => [
    check("student_fee", sql`${t.monthlyFee} >= 0`),
    check(
      "student_dates",
      sql`${t.endDate} is null or ${t.endDate} >= ${t.startDate}`,
    ),
    index("student_status_idx").on(t.status),
  ],
);
export const studentApplications = pgTable(
  "student_applications",
  {
    id: id(),
    name: varchar("name", { length: 160 }).notNull(),
    whatsapp: varchar("whatsapp", { length: 16 }).notNull(),
    email: varchar("email", { length: 254 }),
    programInterest: varchar("program_interest", { length: 100 }),
    level: varchar("level", { length: 100 }),
    availability: text("availability"),
    notes: text("notes"),
    status: applicationStatus("status").notNull().default("BARU"),
    adminNote: text("admin_note"),
    reviewedBy: uuid("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    ...times(),
  },
  (t) => [index("student_application_status_idx").on(t.status)],
);
export const parentStudents = pgTable(
  "parent_students",
  {
    id: id(),
    parentId: uuid("parent_id")
      .notNull()
      .references(() => parentProfiles.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => studentProfiles.id),
    ...times(),
  },
  (t) => [uniqueIndex("parent_student_unique").on(t.parentId, t.studentId)],
);
export const teacherStudents = pgTable(
  "teacher_students",
  {
    id: id(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teacherProfiles.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => studentProfiles.id),
    ...times(),
  },
  (t) => [uniqueIndex("teacher_student_unique").on(t.teacherId, t.studentId)],
);
export const classes = pgTable("classes", {
  id: id(),
  name: varchar("name", { length: 100 }).notNull(),
  programId: uuid("program_id")
    .notNull()
    .references(() => programs.id),
  active: boolean("active").notNull().default(true),
  description: text("description"),
  ...times(),
});
export const classMembers = pgTable(
  "class_members",
  {
    id: id(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => studentProfiles.id),
    ...times(),
  },
  (t) => [
    uniqueIndex("class_member_unique").on(t.classId, t.studentId),
    index("class_student_idx").on(t.studentId),
  ],
);
export const teacherClasses = pgTable(
  "teacher_classes",
  {
    id: id(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teacherProfiles.id),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id),
    ...times(),
  },
  (t) => [uniqueIndex("teacher_class_unique").on(t.teacherId, t.classId)],
);
export const scheduleRules = pgTable("schedule_rules", {
  id: id(),
  teacherId: uuid("teacher_id")
    .notNull()
    .references(() => teacherProfiles.id),
  programId: uuid("program_id")
    .notNull()
    .references(() => programs.id),
  classId: uuid("class_id").references(() => classes.id),
  weekdays: jsonb("weekdays").$type<number[]>().notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  startTime: varchar("start_time", { length: 5 }).notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  meetingUrl: text("meeting_url").notNull(),
  active: boolean("active").notNull().default(true),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => users.id),
  ...times(),
});
export const holidays = pgTable("holidays", {
  id: id(),
  date: date("date").notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  ...times(),
});
export const lessonSessions = pgTable(
  "lesson_sessions",
  {
    id: id(),
    ruleId: uuid("rule_id").references(() => scheduleRules.id),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teacherProfiles.id),
    programId: uuid("program_id")
      .notNull()
      .references(() => programs.id),
    classId: uuid("class_id").references(() => classes.id),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    meetingUrl: text("meeting_url").notNull(),
    platform: varchar("platform", { length: 40 })
      .notNull()
      .default("Google Meet"),
    notes: text("notes"),
    status: sessionStatus("status").notNull().default("TERJADWAL"),
    replacesId: uuid("replaces_id"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    ...times(),
  },
  (t) => [
    uniqueIndex("rule_occurrence_unique").on(t.ruleId, t.startsAt),
    index("lesson_teacher_date").on(t.teacherId, t.startsAt),
    index("lesson_date_idx").on(t.startsAt),
    check("lesson_duration", sql`${t.endsAt} > ${t.startsAt}`),
  ],
);
export const lessonParticipants = pgTable(
  "lesson_participants",
  {
    sessionId: uuid("session_id")
      .notNull()
      .references(() => lessonSessions.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => studentProfiles.id),
  },
  (t) => [
    primaryKey({ columns: [t.sessionId, t.studentId] }),
    index("participant_student_idx").on(t.studentId),
  ],
);
export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: id(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => lessonSessions.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => studentProfiles.id),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teacherProfiles.id),
    status: attendanceStatus("status").notNull(),
    arrivedAt: timestamp("arrived_at", { withTimezone: true }),
    notes: text("notes"),
    ...times(),
  },
  (t) => [
    uniqueIndex("attendance_session_student_unique").on(
      t.sessionId,
      t.studentId,
    ),
  ],
);
export const learningRecords = pgTable(
  "learning_records",
  {
    id: id(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => lessonSessions.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => studentProfiles.id),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teacherProfiles.id),
    programId: uuid("program_id")
      .notNull()
      .references(() => programs.id),
    material: text("material").notNull(),
    readingType: varchar("reading_type", { length: 40 }),
    iqraVolume: integer("iqra_volume"),
    pageStart: integer("page_start"),
    pageEnd: integer("page_end"),
    surah: varchar("surah", { length: 80 }),
    ayahStart: integer("ayah_start"),
    ayahEnd: integer("ayah_end"),
    juz: integer("juz"),
    lastReading: text("last_reading").notNull(),
    memorization: text("memorization"),
    tajwid: text("tajwid"),
    mistakes: text("mistakes"),
    improvement: text("improvement"),
    homework: text("homework"),
    nextTarget: text("next_target"),
    category: varchar("category", { length: 40 }).notNull(),
    status: publishStatus("status").notNull().default("DRAFT"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    ...times(),
  },
  (t) => [
    uniqueIndex("journal_session_student_unique").on(t.sessionId, t.studentId),
    index("journal_student_published").on(t.studentId, t.publishedAt),
  ],
);
export const assessmentScores = pgTable(
  "assessment_scores",
  {
    id: id(),
    learningRecordId: uuid("learning_record_id")
      .notNull()
      .references(() => learningRecords.id, { onDelete: "cascade" }),
    indicator: varchar("indicator", { length: 40 }).notNull(),
    score: integer("score"),
    ...times(),
  },
  (t) => [
    uniqueIndex("assessment_indicator_unique").on(
      t.learningRecordId,
      t.indicator,
    ),
    check("score_range", sql`${t.score} between 1 and 5`),
  ],
);
export const assignments = pgTable("assignments", {
  id: id(),
  studentId: uuid("student_id")
    .notNull()
    .references(() => studentProfiles.id),
  teacherId: uuid("teacher_id")
    .notNull()
    .references(() => teacherProfiles.id),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description"),
  dueDate: date("due_date").notNull(),
  completed: boolean("completed").notNull().default(false),
  ...times(),
});
export const evaluations = pgTable(
  "evaluations",
  {
    id: id(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => studentProfiles.id),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teacherProfiles.id),
    periodStart: date("period_start").notNull(),
    periodEnd: date("period_end").notNull(),
    type: varchar("type", { length: 30 }).notNull(),
    material: text("material").notNull(),
    achievements: text("achievements"),
    strengths: text("strengths"),
    improvements: text("improvements"),
    comparison: text("comparison"),
    nextTarget: text("next_target"),
    homePractice: text("home_practice"),
    parentNotes: text("parent_notes"),
    scores: jsonb("scores")
      .$type<Record<string, number | null>>()
      .notNull()
      .default({}),
    status: publishStatus("status").notNull().default("DRAFT"),
    ...times(),
  },
  (t) => [check("evaluation_dates", sql`${t.periodEnd} >= ${t.periodStart}`)],
);
export const reportCards = pgTable("report_cards", {
  id: id(),
  studentId: uuid("student_id")
    .notNull()
    .references(() => studentProfiles.id),
  teacherId: uuid("teacher_id")
    .notNull()
    .references(() => teacherProfiles.id),
  evaluationId: uuid("evaluation_id")
    .notNull()
    .references(() => evaluations.id),
  title: varchar("title", { length: 160 }).notNull(),
  status: publishStatus("status").notNull().default("DRAFT"),
  snapshot: jsonb("snapshot").$type<Record<string, unknown>>(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  ...times(),
});
export const invoices = pgTable(
  "invoices",
  {
    id: id(),
    number: varchar("number", { length: 50 }).notNull().unique(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => studentProfiles.id),
    period: varchar("period", { length: 7 }).notNull(),
    amount: integer("amount").notNull(),
    discount: integer("discount").notNull().default(0),
    paid: integer("paid").notNull().default(0),
    dueDate: date("due_date").notNull(),
    status: invoiceStatus("status").notNull().default("BELUM_BAYAR"),
    bankName: varchar("bank_name", { length: 100 }).default(
      "Bank Syariah Indonesia (BSI)",
    ),
    senderName: varchar("sender_name", { length: 160 }),
    proofFileName: varchar("proof_file_name", { length: 200 }),
    proofDataUrl: text("proof_data_url"),
    proofUploadedAt: varchar("proof_uploaded_at", { length: 80 }),
    paymentNote: text("payment_note"),
    adminNote: text("admin_note"),
    uiStatus: varchar("ui_status", { length: 40 }),
    lastReminderSentAt: varchar("last_reminder_sent_at", { length: 30 }),
    notes: text("notes"),
    ...times(),
  },
  (t) => [
    uniqueIndex("invoice_student_period_unique").on(t.studentId, t.period),
    index("invoice_status_period").on(t.status, t.period),
    check(
      "invoice_amounts",
      sql`${t.amount} >= 0 and ${t.discount} between 0 and ${t.amount} and ${t.paid} between 0 and (${t.amount} - ${t.discount})`,
    ),
  ],
);
export const payments = pgTable(
  "payments",
  {
    id: id(),
    number: varchar("number", { length: 50 }).notNull().unique(),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id),
    amount: integer("amount").notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }).notNull(),
    method: varchar("method", { length: 30 }).notNull(),
    reference: varchar("reference", { length: 160 }).notNull(),
    status: paymentStatus("status").notNull().default("PENDING"),
    notes: text("notes"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    verifiedBy: uuid("verified_by").references(() => users.id),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    idempotencyKey: uuid("idempotency_key").notNull().unique(),
    ...times(),
  },
  (t) => [
    check("payment_positive", sql`${t.amount} > 0`),
    index("payment_invoice_idx").on(t.invoiceId),
  ],
);
export const bankAccounts = pgTable("bank_accounts", {
  id: id(),
  bankName: varchar("bank_name", { length: 100 }).notNull(),
  bankCode: varchar("bank_code", { length: 16 }).notNull().default("451"),
  accountNumber: varchar("account_number", { length: 50 }).notNull(),
  accountHolder: varchar("account_holder", { length: 160 }).notNull(),
  instructions: text("instructions"),
  whatsapp: varchar("whatsapp", { length: 16 }),
  isPrimary: boolean("is_primary").notNull().default(false),
  active: boolean("active").notNull().default(true),
  ...times(),
});
export const notificationTemplates = pgTable("notification_templates", {
  id: id(),
  kind: varchar("kind", { length: 40 }).notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  language: varchar("language", { length: 10 }).notNull().default("id"),
  body: text("body").notNull(),
  parameterKeys: jsonb("parameter_keys")
    .$type<string[]>()
    .notNull()
    .default([]),
  enabled: boolean("enabled").notNull().default(false),
  ...times(),
});
export const notificationConsents = pgTable("notification_consents", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id),
  phone: varchar("phone", { length: 16 }).notNull(),
  granted: boolean("granted").notNull(),
  source: text("source").notNull(),
  ...times(),
});
export const notificationJobs = pgTable(
  "notification_jobs",
  {
    id: id(),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => users.id),
    kind: varchar("kind", { length: 40 }).notNull(),
    invoiceId: uuid("invoice_id").references(() => invoices.id),
    sessionId: uuid("session_id").references(() => lessonSessions.id),
    payload: jsonb("payload").$type<Record<string, string>>().notNull(),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    status: jobStatus("status").notNull().default("PENDING"),
    attempts: integer("attempts").notNull().default(0),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    providerMessageId: text("provider_message_id"),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    error: text("error"),
    ...times(),
  },
  (t) => [index("notification_queue_idx").on(t.status, t.scheduledAt)],
);
export const notificationLogs = pgTable("notification_logs", {
  id: id(),
  jobId: uuid("job_id")
    .notNull()
    .references(() => notificationJobs.id),
  status: jobStatus("status").notNull(),
  detail: text("detail"),
  ...times(),
});
export const organizationSettings = pgTable(
  "organization_settings",
  {
    id: integer("id").primaryKey().default(1),
    name: varchar("name", { length: 160 }).notNull().default("NgajiConnect"),
    tagline: text("tagline")
      .notNull()
      .default("Bersama menumbuhkan generasi Qurani"),
    logoUrl: text("logo_url"),
    address: text("address"),
    whatsapp: varchar("whatsapp", { length: 16 }).default("+6285236774235"),
    email: varchar("email", { length: 254 }),
    principal: varchar("principal", { length: 160 }),
    city: varchar("city", { length: 100 }).notNull().default("Jakarta"),
    dueDay: integer("due_day").notNull().default(10),
    reminderDays: jsonb("reminder_days")
      .$type<number[]>()
      .notNull()
      .default([-7, -3, 0, 3]),
    remindersEnabled: boolean("reminders_enabled").notNull().default(true),
    retentionDays: integer("retention_days").notNull().default(365),
    themeId: varchar("theme_id", { length: 40 })
      .notNull()
      .default("emerald_gold"),
    logoConfig: jsonb("logo_config")
      .$type<{
        mode: "preset" | "custom";
        presetId: string;
        customDataUrl: string;
        customName: string;
        showLogo: boolean;
      }>()
      .notNull()
      .default({
        mode: "preset",
        presetId: "nun_emerald",
        customDataUrl: "",
        customName: "",
        showLogo: true,
      }),
    areaOffline: text("area_offline")
      .notNull()
      .default(
        "Yogyakarta & Sekitarnya, Kec. Gantiwarno, Klaten Kota, Prambanan & Sekitarnya",
      ),
    honorPerSantriBulan: integer("honor_per_santri_bulan")
      .notNull()
      .default(120000),
    reminderDayStart: integer("reminder_day_start").notNull().default(1),
    waGroups: jsonb("wa_groups")
      .$type<{
        santriPutra: string;
        santriPutri: string;
        pengajarPutra: string;
        pengajarPutri: string;
      }>()
      .notNull()
      .default({
        santriPutra: "https://chat.whatsapp.com/NgajiConnectSantriPutra2026",
        santriPutri: "https://chat.whatsapp.com/NgajiConnectSantriPutri2026",
        pengajarPutra: "https://chat.whatsapp.com/NgajiConnectPengajarPutra2026",
        pengajarPutri: "https://chat.whatsapp.com/NgajiConnectPengajarPutri2026",
      }),
    ...times(),
  },
  (t) => [
    check("organization_singleton", sql`${t.id}=1`),
    check("due_day_range", sql`${t.dueDay} between 1 and 28`),
  ],
);
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    actorId: uuid("actor_id").references(() => users.id),
    action: varchar("action", { length: 100 }).notNull(),
    entity: varchar("entity", { length: 80 }).notNull(),
    entityId: text("entity_id"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    ...times(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);
export const automationRuns = pgTable("automation_runs", {
  id: id(),
  kind: varchar("kind", { length: 40 }).notNull(),
  success: boolean("success").notNull(),
  summary: jsonb("summary").$type<Record<string, unknown>>().notNull(),
  ...times(),
});
export const teacherInvites = pgTable("teacher_invites", {
  id: id(),
  inviteCode: varchar("invite_code", { length: 60 }).notNull().unique(),
  label: varchar("label", { length: 160 }).notNull(),
  genderTarget: varchar("gender_target", { length: 12 })
    .notNull()
    .default("LAKI_LAKI"),
  active: boolean("active").notNull().default(true),
  createdBy: uuid("created_by").references(() => users.id),
  ...times(),
});
export const teacherPayrolls = pgTable(
  "teacher_payrolls",
  {
    id: id(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teacherProfiles.id, { onDelete: "cascade" }),
    period: varchar("period", { length: 7 }).notNull(),
    status: varchar("status", { length: 30 }).notNull().default("BELUM_DIGAJI"),
    paidDate: date("paid_date"),
    binaanCount: integer("binaan_count").notNull().default(0),
    ratePerStudent: integer("rate_per_student").notNull().default(120000),
    baseSalary: integer("base_salary").notNull().default(0),
    bonusAmount: integer("bonus_amount").notNull().default(0),
    totalSalary: integer("total_salary").notNull().default(0),
    adminNote: text("admin_note"),
    proofFileName: varchar("proof_file_name", { length: 200 }),
    proofDataUrl: text("proof_data_url"),
    proofUploadedAt: varchar("proof_uploaded_at", { length: 80 }),
    ...times(),
  },
  (t) => [uniqueIndex("teacher_payroll_period_unique").on(t.teacherId, t.period)],
);
export const sessionEvaluations = pgTable(
  "session_evaluations",
  {
    id: id(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => studentProfiles.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teacherProfiles.id, { onDelete: "cascade" }),
    sessionDate: date("session_date").notNull(),
    material: text("material").notNull(),
    attendance: varchar("attendance", { length: 20 }).notNull().default("Hadir"),
    indicatorScores: jsonb("indicator_scores").$type<number[]>().notNull(),
    averageScore: integer("average_score").notNull(),
    notes: text("notes"),
    ...times(),
  },
  (t) => [index("session_eval_student_idx").on(t.studentId, t.sessionDate)],
);
export const waReminderLogs = pgTable("wa_reminder_logs", {
  id: id(),
  reminderDate: date("reminder_date").notNull(),
  kind: varchar("kind", { length: 80 }).notNull(),
  target: varchar("target", { length: 160 }).notNull(),
  summary: text("summary").notNull(),
  createdBy: uuid("created_by").references(() => users.id),
  ...times(),
});
