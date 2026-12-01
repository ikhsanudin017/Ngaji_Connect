import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { type Actor, phoneSchema } from "@/lib/domain";
import { fail } from "@/lib/errors";
import { audit } from "@/lib/auth";
import { updateRow } from "@/lib/sql";
export async function publicOrganization() {
  if (!process.env.DATABASE_URL)
    return {
      name: "NgajiConnect",
      tagline: "Bersama menumbuhkan generasi Qurani",
      whatsapp: null,
      address: null,
      email: null,
      logo_url: null,
    };
  const row = (
    await getDb().execute(
      sql`select name,tagline,whatsapp,address,email,logo_url from organization_settings where id=1`,
    )
  ).rows[0];
  return (
    row ?? {
      name: "NgajiConnect",
      tagline: "Bersama menumbuhkan generasi Qurani",
      whatsapp: null,
      address: null,
      email: null,
      logo_url: null,
    }
  );
}
export async function getSettings(actor: Actor) {
  if (actor.role !== "SUPER_ADMIN") fail(403, "Akses admin diperlukan");
  return (
    (await getDb().execute(sql`select * from organization_settings where id=1`))
      .rows[0] ?? {}
  );
}
export const settingsSchema = z.object({
  name: z.string().min(1).max(160),
  tagline: z.string().min(1).max(300),
  logo_url: z
    .url()
    .refine((v) => new URL(v).protocol === "https:")
    .nullable(),
  address: z.string().max(2000).nullable(),
  whatsapp: phoneSchema.nullable(),
  email: z.email().nullable(),
  principal: z.string().max(160).nullable(),
  city: z.string().min(1).max(100),
  due_day: z.number().int().min(1).max(28),
  reminder_days: z.array(z.number().int().min(-30).max(90)).min(1).max(10),
  reminders_enabled: z.boolean(),
  retention_days: z.number().int().min(90).max(3650),
});
export async function saveSettings(actor: Actor, input: unknown) {
  if (actor.role !== "SUPER_ADMIN") fail(403, "Akses admin diperlukan");
  const data = settingsSchema.parse(input);
  return getDb().transaction(async (tx) => {
    await tx.execute(
      sql`insert into organization_settings(id) values(1) on conflict do nothing`,
    );
    await updateRow(tx, "organization_settings", 1, data);
    await audit(tx, actor.id, "SETTINGS_UPDATED", "organization_settings", "1");
    return { saved: true };
  });
}
