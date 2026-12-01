import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { verifyWebhook } from "@/services/notifications";
import { errorResponse } from "@/lib/errors";
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  if (
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN &&
    p.get("hub.mode") === "subscribe" &&
    p.get("hub.verify_token") === process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN
  )
    return new Response(p.get("hub.challenge"), {
      headers: { "Content-Type": "text/plain" },
    });
  return new Response("Forbidden", { status: 403 });
}
export async function POST(request: Request) {
  try {
    const raw = await request.text();
    if (raw.length > 1_048_576)
      return new Response("Too large", { status: 413 });
    if (
      !verifyWebhook(
        raw,
        request.headers.get("x-hub-signature-256"),
        process.env.WHATSAPP_APP_SECRET,
      )
    )
      return new Response("Forbidden", { status: 403 });
    const payload = JSON.parse(raw);
    for (const entry of payload.entry ?? [])
      for (const change of entry.changes ?? [])
        for (const status of change.value?.statuses ?? []) {
          if (
            typeof status.id !== "string" ||
            !["delivered", "read", "failed"].includes(status.status)
          )
            continue;
          const next = status.status === "failed" ? "FAILED" : "DELIVERED";
          await getDb().transaction(async (tx) => {
            const row = (
              await tx.execute(
                sql`update notification_jobs set status=${next},updated_at=now() where provider_message_id=${status.id} and status in ('SENT','UNKNOWN') returning id`,
              )
            ).rows[0];
            if (row)
              await tx.execute(
                sql`insert into notification_logs(job_id,status,detail) values(${row.id},${next},'VERIFIED_WEBHOOK')`,
              );
          });
        }
    return Response.json({ received: true });
  } catch (error) {
    return errorResponse(error);
  }
}
