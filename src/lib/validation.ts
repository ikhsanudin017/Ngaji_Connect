import { z } from "zod";
import {
  dateSchema,
  periodSchema,
  phoneSchema,
  rupiahSchema,
  meetingSchema,
  roles,
  indicators,
} from "./domain";
export const uuid = z.uuid();
export const text = z.string().trim().min(1).max(160);
export const note = z.string().trim().max(5000).nullable().optional();
export const optionalText = z.string().trim().max(160).nullable().optional();
export const optionalPhone = phoneSchema.nullable().optional();
export const passwordSchema = z
  .string()
  .min(12, "Minimal 12 karakter")
  .max(72, "Maksimal 72 karakter")
  .refine(
    (v) => Buffer.byteLength(v, "utf8") <= 72,
    "Password maksimal 72 byte",
  );
export const userSchema = z.object({
  name: text,
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.-]{3,50}$/),
  email: z.email().toLowerCase().nullable().optional(),
  role: z.enum(roles),
  whatsapp: optionalPhone,
  active: z.boolean().default(true),
  password: passwordSchema,
});
export const studentSchema = z
  .object({
    user_id: uuid,
    nickname: optionalText,
    gender: z.enum(["LAKI_LAKI", "PEREMPUAN"]),
    birth_date: dateSchema.nullable().optional(),
    guardian_name: optionalText,
    whatsapp: optionalPhone,
    start_date: dateSchema,
    end_date: dateSchema.nullable().optional(),
    level: text,
    package_id: uuid.nullable().optional(),
    monthly_fee: rupiahSchema,
    status: z.enum(["AKTIF", "NONAKTIF", "LULUS"]).default("AKTIF"),
    notes: note,
  })
  .refine(
    (v) => !v.end_date || v.end_date >= v.start_date,
    "Tanggal akhir harus setelah mulai",
  );
export const scheduleSchema = z.object({
  teacher_id: uuid,
  program_id: uuid,
  class_id: uuid.nullable().optional(),
  student_ids: z.array(uuid).min(1).max(100),
  start_date: dateSchema,
  end_date: dateSchema,
  weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  duration_minutes: z.coerce.number().int().min(10).max(240),
  meeting_url: meetingSchema,
  platform: text,
  notes: note,
});
export const scoresSchema = z.partialRecord(
  z.enum(indicators),
  z.number().int().min(1).max(5).nullable(),
);
export const journalSchema = z
  .object({
    session_id: uuid,
    student_id: uuid,
    attendance: z.enum([
      "HADIR",
      "TERLAMBAT",
      "IZIN",
      "SAKIT",
      "ALFA",
      "BELUM_DIABSEN",
    ]),
    attendance_notes: note,
    material: z.string().trim().min(1).max(5000),
    reading_type: optionalText,
    iqra_volume: z.number().int().min(1).max(6).nullable().optional(),
    page_start: z.number().int().positive().nullable().optional(),
    page_end: z.number().int().positive().nullable().optional(),
    surah: optionalText,
    ayah_start: z.number().int().min(1).max(286).nullable().optional(),
    ayah_end: z.number().int().min(1).max(286).nullable().optional(),
    juz: z.number().int().min(1).max(30).nullable().optional(),
    last_reading: text,
    memorization: note,
    tajwid: note,
    mistakes: note,
    improvement: note,
    homework: note,
    next_target: note,
    category: z.enum([
      "Perlu Bimbingan",
      "Cukup",
      "Baik",
      "Sangat Baik",
      "Istimewa",
    ]),
    status: z.enum(["DRAFT", "PUBLISHED"]),
    scores: scoresSchema,
  })
  .refine(
    (v) => !v.page_start || !v.page_end || v.page_end >= v.page_start,
    "Halaman akhir tidak valid",
  )
  .refine(
    (v) => !v.ayah_start || !v.ayah_end || v.ayah_end >= v.ayah_start,
    "Ayat akhir tidak valid",
  );
export const evaluationSchema = z
  .object({
    student_id: uuid,
    teacher_id: uuid,
    period_start: dateSchema,
    period_end: dateSchema,
    type: z.enum([
      "MINGGUAN",
      "BULANAN",
      "SEMESTER",
      "AKHIR_PROGRAM",
      "KHUSUS",
    ]),
    material: z.string().min(1).max(5000),
    achievements: note,
    strengths: note,
    improvements: note,
    comparison: note,
    next_target: note,
    home_practice: note,
    parent_notes: note,
    scores: scoresSchema,
    status: z.enum(["DRAFT", "PUBLISHED"]),
  })
  .refine((v) => v.period_end >= v.period_start, "Periode tidak valid");
export const invoiceSchema = z
  .object({
    student_id: uuid,
    period: periodSchema,
    amount: rupiahSchema,
    discount: rupiahSchema.default(0),
    due_date: dateSchema,
    notes: note,
  })
  .refine((v) => v.discount <= v.amount, "Potongan melebihi tagihan");
export const paymentSchema = z.object({
  invoice_id: uuid,
  amount: rupiahSchema.refine((v) => v > 0, "Nominal harus lebih dari nol"),
  paid_at: z.iso.datetime({ offset: true }),
  method: z.enum(["TRANSFER", "TUNAI"]),
  reference: text,
  notes: note,
  idempotency_key: uuid,
});
