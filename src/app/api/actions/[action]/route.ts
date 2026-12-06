import { z } from "zod";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  checkOrigin,
  requireActor,
  audit,
  hashPassword,
  encryptPassword,
  rateLimit,
} from "@/lib/auth";
import { body, errorResponse, fail } from "@/lib/errors";
import { passwordSchema, uuid } from "@/lib/validation";
import {
  generateInvoices,
  verifyPayment,
  cancelInvoice,
  requireFinance,
} from "@/services/finance";
import { manualReminder } from "@/services/notifications";
import { changeLesson } from "@/services/academic";
import { phoneSchema } from "@/lib/domain";
export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> },
) {
  try {
    checkOrigin(request);
    const actor = await requireActor();
    await rateLimit(`action:${actor.id}`, 100, 5);
    const { action } = await context.params,
      input = await body(request);
    if (action === "generate-invoices") {
      requireFinance(actor);
      return Response.json(
        await generateInvoices(
          z.object({ period: z.string() }).parse(input).period,
          actor.id,
        ),
      );
    }
    if (action === "verify-payment") {
      const data = z.object({ id: uuid, approve: z.boolean() }).parse(input);
      return Response.json(await verifyPayment(actor, data.id, data.approve));
    }
    if (action === "cancel-invoice")
      return Response.json(
        await cancelInvoice(actor, z.object({ id: uuid }).parse(input).id),
      );
    if (action === "reminder")
      return Response.json(
        await manualReminder(actor, z.object({ id: uuid }).parse(input).id),
      );
    if (action === "lesson")
      return Response.json(await changeLesson(actor, input));
    if (action === "consent") {
      const data = z
        .object({ phone: phoneSchema, granted: z.boolean() })
        .parse(input);
      await getDb().transaction(async (tx) => {
        await tx.execute(
          sql`insert into notification_consents(user_id,phone,granted,source) values(${actor.id},${data.phone},${data.granted},'SELF_PORTAL') on conflict(user_id) do update set phone=excluded.phone,granted=excluded.granted,updated_at=now()`,
        );
        await audit(
          tx,
          actor.id,
          "CONSENT_UPDATED",
          "notification_consents",
          actor.id,
        );
      });
      return Response.json({ ok: true });
    }
    if (action === "reset-password" || action === "toggle-user") {
      if (actor.role !== "SUPER_ADMIN") fail(403, "Akses admin diperlukan");
      const data = z
        .object({
          id: uuid,
          password: passwordSchema.optional(),
          active: z.boolean().optional(),
          must_change_password: z.boolean().optional(),
        })
        .parse(input);
      if (data.id === actor.id)
        fail(400, "Gunakan halaman profil untuk akun sendiri");
      await getDb().transaction(async (tx) => {
        const target = (
          await tx.execute(
            sql`select id from users where id=${data.id} for update`,
          )
        ).rows[0];
        if (!target) fail(404, "Pengguna tidak ditemukan");
        if (action === "reset-password") {
          if (!data.password) fail(400, "Password baru diperlukan");
          const mustChange = Boolean(data.must_change_password);
          await tx.execute(
            sql`update users set password_hash=${await hashPassword(data.password)},password_encrypted=${encryptPassword(data.password)},must_change_password=${mustChange},updated_at=now() where id=${data.id}`,
          );
        } else {
          if (data.active === undefined) fail(400, "Status diperlukan");
          await tx.execute(
            sql`update users set active=${data.active},updated_at=now() where id=${data.id}`,
          );
        }
        await tx.execute(
          sql`delete from auth_sessions where user_id=${data.id}`,
        );
        await audit(tx, actor.id, action.toUpperCase(), "users", data.id);
      });
      return Response.json({ ok: true });
    }
    fail(404, "Aksi tidak ditemukan");
  } catch (error) {
    return errorResponse(error);
  }
}
