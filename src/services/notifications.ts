import { createHmac, timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb, type Executor } from "@/db";
import { type Actor, jakartaDate } from "@/lib/domain";
import { fail } from "@/lib/errors";
import { audit } from "@/lib/auth";
import { requireStudent } from "@/lib/access";
import { normalizeWaDigits } from "@/lib/portal";

export function whatsappConfigured() {
  return (
    process.env.WHATSAPP_ENABLED === "true" &&
    [
      "WHATSAPP_API_VERSION",
      "WHATSAPP_ACCESS_TOKEN",
      "WHATSAPP_PHONE_NUMBER_ID",
      "WHATSAPP_APP_SECRET",
    ].every((k) => Boolean(process.env[k]))
  );
}

export function waGatewayConfigured() {
  return Boolean(
    process.env.FONNTE_TOKEN?.trim() ||
      process.env.WHATSAPP_GATEWAY_URL?.trim() ||
      whatsappConfigured(),
  );
}

export type DirectWaResult = {
  sent: boolean;
  provider: "FONNTE" | "GATEWAY" | "META_CLOUD" | "MANUAL";
  messageId?: string;
  error?: string;
  waUrl: string;
};

export async function sendDirectWhatsAppText(
  phone: string | null | undefined,
  message: string,
): Promise<DirectWaResult> {
  const digits = normalizeWaDigits(phone ?? "");
  const waUrl = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;

  if (!digits || digits.length < 9) {
    return {
      sent: false,
      provider: "MANUAL",
      error: "INVALID_PHONE",
      waUrl,
    };
  }

  // 1. Fonnte Gateway (paling praktis untuk nomor WA bisnis/pribadi Indonesia seperti +62 852-3677-4235)
  const fonnteToken = process.env.FONNTE_TOKEN?.trim();
  if (fonnteToken) {
    try {
      const response = await fetch("https://api.fonnte.com/send", {
        method: "POST",
        headers: {
          Authorization: fonnteToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          target: digits,
          message,
          countryCode: "62",
        }),
        signal: AbortSignal.timeout(10000),
      });
      const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (response.ok && json.status !== false) {
        const idRaw = Array.isArray(json.id) ? json.id[0] : json.id;
        return {
          sent: true,
          provider: "FONNTE",
          messageId: idRaw ? String(idRaw) : undefined,
          waUrl,
        };
      }
      return {
        sent: false,
        provider: "FONNTE",
        error: String(json.reason ?? `FONNTE_HTTP_${response.status}`),
        waUrl,
      };
    } catch {
      return {
        sent: false,
        provider: "FONNTE",
        error: "FONNTE_TIMEOUT_OR_NETWORK",
        waUrl,
      };
    }
  }

  // 2. Generic Custom WA Gateway (Wablas / Starsender / WAHA / self-hosted)
  const gatewayUrl = process.env.WHATSAPP_GATEWAY_URL?.trim();
  if (gatewayUrl) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      const gatewayToken = process.env.WHATSAPP_GATEWAY_TOKEN?.trim();
      if (gatewayToken) {
        headers.Authorization = gatewayToken;
      }
      const response = await fetch(gatewayUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          target: digits,
          phone: `+${digits}`,
          message,
        }),
        signal: AbortSignal.timeout(10000),
      });
      const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (response.ok && json.status !== false) {
        return {
          sent: true,
          provider: "GATEWAY",
          messageId: json.id ? String(json.id) : undefined,
          waUrl,
        };
      }
      return {
        sent: false,
        provider: "GATEWAY",
        error: `GATEWAY_HTTP_${response.status}`,
        waUrl,
      };
    } catch {
      return {
        sent: false,
        provider: "GATEWAY",
        error: "GATEWAY_TIMEOUT_OR_NETWORK",
        waUrl,
      };
    }
  }

  // 3. Meta WhatsApp Business Cloud API
  if (whatsappConfigured()) {
    const version = process.env.WHATSAPP_API_VERSION;
    if (version && /^v\d+\.\d+$/.test(version)) {
      try {
        const response = await fetch(
          `https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: digits,
              type: "text",
              text: { preview_url: false, body: message },
            }),
            signal: AbortSignal.timeout(10000),
          },
        );
        const json = (await response.json().catch(() => ({}))) as {
          messages?: { id?: string }[];
        };
        const id = json.messages?.[0]?.id;
        if (response.ok && typeof id === "string") {
          return {
            sent: true,
            provider: "META_CLOUD",
            messageId: id,
            waUrl,
          };
        }
        return {
          sent: false,
          provider: "META_CLOUD",
          error: `META_HTTP_${response.status}`,
          waUrl,
        };
      } catch {
        return {
          sent: false,
          provider: "META_CLOUD",
          error: "META_TIMEOUT_OR_NETWORK",
          waUrl,
        };
      }
    }
  }

  return {
    sent: false,
    provider: "MANUAL",
    error: "GATEWAY_NOT_CONFIGURED",
    waUrl,
  };
}

export async function queueForStudent(
  db: Executor,
  student: string,
  kind: string,
  key: string,
  payload: Record<string, string>,
  refs: { invoiceId?: string; sessionId?: string } = {},
) {
  const recipients = (
    await db.execute(
      sql`select s.user_id as id from student_profiles s where s.id=${student} union select p.user_id as id from parent_students ps join parent_profiles p on p.id=ps.parent_id where ps.student_id=${student}`,
    )
  ).rows;
  for (const r of recipients)
    await db.execute(
      sql`insert into notification_jobs(recipient_id,kind,invoice_id,session_id,payload,scheduled_at,idempotency_key) values(${r.id},${kind},${refs.invoiceId ?? null},${refs.sessionId ?? null},${JSON.stringify({ ...payload, _student_id: student })}::jsonb,now(),${key + ":" + r.id}) on conflict(idempotency_key) do nothing`,
    );
}
export async function queueReminders() {
  return getDb().transaction(async (tx) => {
    const settings = (
      await tx.execute(
        sql`select reminder_days,reminders_enabled from organization_settings where id=1`,
      )
    ).rows[0];
    if (settings?.reminders_enabled === false) return { count: 0 };
    const offsets = (settings?.reminder_days ?? [-7, -3, 0, 3]) as number[];
    const invoices = (
      await tx.execute(
        sql`select id,student_id,period,amount-discount-paid as remaining,due_date from invoices where status in ('BELUM_BAYAR','SEBAGIAN','JATUH_TEMPO') and amount-discount-paid>0 and (${jakartaDate()}::date-due_date) in (${sql.join(
          offsets.map((n) => sql`${n}`),
          sql`, `,
        )})`,
      )
    ).rows;
    for (const inv of invoices)
      await queueForStudent(
        tx,
        String(inv.student_id),
        "PAYMENT_REMINDER",
        `reminder:${inv.id}:${jakartaDate()}`,
        {
          period: String(inv.period),
          remaining: String(inv.remaining),
          due_date: String(inv.due_date),
          portal: "/dashboard/tagihan",
        },
        { invoiceId: String(inv.id) },
      );
    const lessons = (
      await tx.execute(
        sql`select l.id,p.student_id,l.starts_at from lesson_sessions l join lesson_participants p on p.session_id=l.id where l.status='TERJADWAL' and l.starts_at>now() and (l.starts_at at time zone 'Asia/Jakarta')::date=${jakartaDate()}::date`,
      )
    ).rows;
    for (const lesson of lessons)
      await queueForStudent(
        tx,
        String(lesson.student_id),
        "LESSON_REMINDER",
        `lesson-reminder:${lesson.id}`,
        {
          time: new Date(String(lesson.starts_at)).toISOString(),
          portal: "/dashboard/jadwal",
        },
        { sessionId: String(lesson.id) },
      );
    return { count: invoices.length + lessons.length };
  });
}
export async function manualReminder(actor: Actor, id: string) {
  if (!["SUPER_ADMIN", "BENDAHARA"].includes(actor.role))
    fail(403, "Akses keuangan diperlukan");
  return getDb().transaction(async (tx) => {
    const inv = (
      await tx.execute(sql`select * from invoices where id=${id} for update`)
    ).rows[0];
    if (!inv) fail(404, "Tagihan tidak ditemukan");
    await requireStudent(actor, String(inv.student_id), tx);
    if (["LUNAS", "DIBEBASKAN", "DIBATALKAN"].includes(String(inv.status)))
      fail(400, "Tagihan sudah ditutup");
    await queueForStudent(
      tx,
      String(inv.student_id),
      "PAYMENT_REMINDER",
      `manual:${id}:${jakartaDate()}`,
      {
        period: String(inv.period),
        remaining: String(
          Number(inv.amount) - Number(inv.discount) - Number(inv.paid),
        ),
        due_date: String(inv.due_date),
        portal: "/dashboard/tagihan",
      },
      { invoiceId: id },
    );
    await audit(tx, actor.id, "REMINDER_QUEUED", "invoices", id);
    return { queued: true, configured: whatsappConfigured() };
  });
}
export type SendResult = {
  messageId?: string;
  retryable?: boolean;
  ambiguous?: boolean;
  error?: string;
};
export interface NotificationProvider {
  send(
    phone: string,
    template: string,
    language: string,
    parameters: string[],
  ): Promise<SendResult>;
}
export class WhatsAppProvider implements NotificationProvider {
  async send(
    phone: string,
    template: string,
    language: string,
    parameters: string[],
  ): Promise<SendResult> {
    const version = process.env.WHATSAPP_API_VERSION;
    if (!version || !/^v\d+\.\d+$/.test(version))
      return { error: "API_VERSION_INVALID" };
    try {
      const response = await fetch(
        `https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: phone.replace(/^\+/, ""),
            type: "template",
            template: {
              name: template,
              language: { code: language },
              components: parameters.length
                ? [
                    {
                      type: "body",
                      parameters: parameters.map((text) => ({
                        type: "text",
                        text,
                      })),
                    },
                  ]
                : [],
            },
          }),
          signal: AbortSignal.timeout(10000),
        },
      );
      if (response.status === 429)
        return { retryable: true, error: "PROVIDER_RATE_LIMIT" };
      if (response.status >= 500)
        return { ambiguous: true, error: "PROVIDER_UNCERTAIN" };
      if (!response.ok) return { error: `PROVIDER_HTTP_${response.status}` };
      const json = await response.json();
      const id = json.messages?.[0]?.id;
      return typeof id === "string"
        ? { messageId: id }
        : { ambiguous: true, error: "PROVIDER_NO_MESSAGE_ID" };
    } catch {
      return { ambiguous: true, error: "PROVIDER_TIMEOUT_OR_NETWORK" };
    }
  }
}
export async function processQueue(
  provider: NotificationProvider = new WhatsAppProvider(),
) {
  if (!whatsappConfigured())
    return { processed: 0, integration: "NOT_CONFIGURED" };
  // Unknown outcomes are quarantined instead of re-sent: Meta does not guarantee request idempotency.
  await getDb().execute(
    sql`update notification_jobs set status='UNKNOWN',error='STALE_PROCESSING_REQUIRES_REVIEW',updated_at=now() where status='PROCESSING' and locked_at<now()-interval '10 minutes'`,
  );
  let processed = 0;
  for (let n = 0; n < 4; n++) {
    const claimed = await getDb().transaction(async (tx) => {
      const job = (
        await tx.execute(
          sql`select * from notification_jobs where status='PENDING' and scheduled_at<=now() and attempts<3 order by scheduled_at for update skip locked limit 1`,
        )
      ).rows[0];
      if (!job) return null;
      await tx.execute(
        sql`update notification_jobs set status='PROCESSING',attempts=attempts+1,locked_at=now() where id=${job.id}`,
      );
      return job;
    });
    if (!claimed) break;
    const result = await getDb()
      .transaction(async (tx) => {
        const job = claimed;
        await tx.execute(
          sql`select id from notification_jobs where id=${job.id} for update`,
        );
        let skip: string | undefined;
        const recipient = (
          await tx.execute(
            sql`select c.phone,c.granted,u.active from notification_consents c join users u on u.id=c.user_id where c.user_id=${job.recipient_id}`,
          )
        ).rows[0];
        const studentId = (job.payload as Record<string, string>)._student_id;
        const owns =
          studentId &&
          (
            await tx.execute(
              sql`select s.id from student_profiles s where s.id=${studentId} and (s.user_id=${job.recipient_id} or exists(select 1 from parent_students ps join parent_profiles p on p.id=ps.parent_id where ps.student_id=s.id and p.user_id=${job.recipient_id}))`,
            )
          ).rows.length;
        if (!owns) skip = "RECIPIENT_RELATION_REVOKED";
        const template = (
          await tx.execute(
            sql`select * from notification_templates where kind=${job.kind} and enabled`,
          )
        ).rows[0];
        if (!recipient?.granted || !recipient.active)
          skip = "CONSENT_MISSING_OR_REVOKED";
        if (!template) skip = "TEMPLATE_DISABLED";
        if (job.invoice_id) {
          const inv = (
            await tx.execute(
              sql`select * from invoices where id=${job.invoice_id} for update`,
            )
          ).rows[0];
          if (
            job.kind === "PAYMENT_REMINDER" &&
            (!inv ||
              ["LUNAS", "DIBEBASKAN", "DIBATALKAN"].includes(
                String(inv.status),
              ) ||
              Number(inv.paid) >= Number(inv.amount) - Number(inv.discount))
          )
            skip = "INVOICE_CLOSED";
          if (inv && job.kind === "PAYMENT_REMINDER")
            (job.payload as Record<string, string>).remaining = String(
              Number(inv.amount) - Number(inv.discount) - Number(inv.paid),
            );
        }
        if (job.session_id && job.kind === "LESSON_REMINDER") {
          const lesson = (
            await tx.execute(
              sql`select status,starts_at from lesson_sessions where id=${job.session_id}`,
            )
          ).rows[0];
          if (
            !lesson ||
            lesson.status !== "TERJADWAL" ||
            new Date(String(lesson.starts_at)) <= new Date()
          )
            skip = "LESSON_NO_LONGER_ELIGIBLE";
        }
        if (skip) {
          await tx.execute(
            sql`update notification_jobs set status='SKIPPED',error=${skip},updated_at=now() where id=${job.id}`,
          );
          await tx.execute(
            sql`insert into notification_logs(job_id,status,detail) values(${job.id},'SKIPPED',${skip})`,
          );
          return true;
        }
        const payload = job.payload as Record<string, string>;
        const keys = template.parameter_keys as string[];
        const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
        const params = keys.map((k) =>
          k === "portal"
            ? base + (payload[k] ?? "/dashboard")
            : (payload[k] ?? ""),
        );
        const sent = await provider.send(
          String(recipient.phone),
          String(template.name),
          String(template.language),
          params,
        );
        const status = sent.messageId
          ? "SENT"
          : sent.ambiguous
            ? "UNKNOWN"
            : sent.retryable && Number(job.attempts) < 2
              ? "PENDING"
              : "FAILED";
        await tx.execute(
          sql`update notification_jobs set status=${status},provider_message_id=${sent.messageId ?? null},sent_at=${sent.messageId ? new Date() : null},error=${sent.error ?? null},scheduled_at=case when ${status}='PENDING' then now()+interval '15 minutes' else scheduled_at end,updated_at=now() where id=${job.id}`,
        );
        await tx.execute(
          sql`insert into notification_logs(job_id,status,detail) values(${job.id},${status},${sent.error ?? null})`,
        );
        return true;
      })
      .catch(async () => {
        await getDb().execute(
          sql`update notification_jobs set status='UNKNOWN',error='TRANSACTION_OUTCOME_UNCERTAIN',updated_at=now() where id=${claimed.id} and status='PROCESSING'`,
        );
        return true;
      });
    if (!result) break;
    processed++;
  }
  return { processed, integration: "ACTIVE" };
}
export function verifyWebhook(
  raw: string,
  signature: string | null,
  secret: string | undefined,
) {
  if (!secret || !signature || !/^sha256=[a-f0-9]{64}$/.test(signature))
    return false;
  const actual = Buffer.from(signature.slice(7), "hex"),
    expected = createHmac("sha256", secret).update(raw).digest();
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
