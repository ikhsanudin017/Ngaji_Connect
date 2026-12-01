import { z } from "zod";
export const roles = [
  "SUPER_ADMIN",
  "PENGAJAR",
  "SANTRI",
  "ORANG_TUA",
  "BENDAHARA",
] as const;
export type Role = (typeof roles)[number];
export type Actor = {
  id: string;
  name: string;
  role: Role;
  mustChangePassword: boolean;
};
export const indicators = [
  "kelancaran",
  "makhraj",
  "tajwid",
  "panjang_pendek",
  "hafalan",
  "adab",
  "konsentrasi",
] as const;
export const money = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
export function jakartaDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function dateLabel(value: string | Date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(parseDate(value));
}
export function parseDate(value: string | Date) {
  // PostgreSQL raw queries may return an offset such as +07; browsers expect +07:00.
  return new Date(
    typeof value === "string"
      ? value
          .replace(/^(\d{4}-\d{2}-\d{2}) /, "$1T")
          .replace(/(T\d{2}:\d{2}:[\d.]+[+-]\d{2})$/, "$1:00")
      : value,
  );
}
export function timeLabel(value: string | Date) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Jakarta",
  }).format(parseDate(value));
}
export function normalizePhone(value: string) {
  let v = value.replace(/[\s()-]/g, "");
  if (v.startsWith("0")) v = "+62" + v.slice(1);
  else if (v.startsWith("62")) v = "+" + v;
  if (!/^\+[1-9]\d{7,14}$/.test(v))
    throw new Error("Nomor WhatsApp tidak valid. Gunakan format +62812…");
  return v;
}
export const phoneSchema = z.string().transform((v, ctx) => {
  try {
    return normalizePhone(v);
  } catch {
    ctx.addIssue({ code: "custom", message: "Nomor WhatsApp tidak valid" });
    return z.NEVER;
  }
});
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (v) =>
      !Number.isNaN(Date.parse(v)) &&
      new Date(v).toISOString().slice(0, 10) === v,
    "Tanggal tidak valid",
  );
export const periodSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const meetingSchema = z.url().refine((v) => {
  const u = new URL(v);
  return (
    u.protocol === "https:" &&
    !u.username &&
    !u.password &&
    (u.hostname === "meet.google.com" ||
      u.hostname === "zoom.us" ||
      u.hostname.endsWith(".zoom.us") ||
      u.hostname === "teams.microsoft.com")
  );
}, "Gunakan tautan HTTPS Google Meet, Zoom, atau Microsoft Teams");
export const rupiahSchema = z.coerce.number().int().min(0).max(2_000_000_000);
export function invoiceState(
  amount: number,
  discount: number,
  paid: number,
  dueDate: string,
  today = jakartaDate(),
) {
  if (
    amount < 0 ||
    discount < 0 ||
    discount > amount ||
    paid < 0 ||
    paid > amount - discount
  )
    throw new Error("Nominal pembayaran tidak valid");
  if (amount === discount) return "DIBEBASKAN";
  if (paid === amount - discount) return "LUNAS";
  if (dueDate < today) return "JATUH_TEMPO";
  return paid > 0 ? "SEBAGIAN" : "BELUM_BAYAR";
}
export function occurrences(
  start: string,
  end: string,
  weekdays: number[],
  time: string,
  duration: number,
  holidays: string[] = [],
) {
  const first = new Date(`${start}T00:00:00Z`),
    last = new Date(`${end}T00:00:00Z`);
  if (last < first || (+last - +first) / 86400000 > 366)
    throw new Error("Periode jadwal maksimal 366 hari");
  const out: { startsAt: Date; endsAt: Date }[] = [];
  for (const d = new Date(first); d <= last; d.setUTCDate(d.getUTCDate() + 1)) {
    const day = d.toISOString().slice(0, 10);
    if (weekdays.includes(d.getUTCDay()) && !holidays.includes(day)) {
      const startsAt = new Date(`${day}T${time}:00+07:00`);
      out.push({ startsAt, endsAt: new Date(+startsAt + duration * 60000) });
    }
  }
  return out;
}
export function safeCell(value: unknown) {
  const s = String(value ?? "");
  return /^[\s]*[=+\-@\t\r]/.test(s) ? "'" + s : s;
}
