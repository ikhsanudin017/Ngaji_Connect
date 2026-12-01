import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb, type Executor } from "@/db";
import {
  type Actor,
  invoiceState,
  jakartaDate,
  periodSchema,
} from "@/lib/domain";
import { financeRoles, requireStudent } from "@/lib/access";
import { fail } from "@/lib/errors";
import { invoiceSchema, paymentSchema } from "@/lib/validation";
import { insertRow } from "@/lib/sql";
import { audit } from "@/lib/auth";
import { queueForStudent } from "./notifications";

export function requireFinance(actor: Actor) {
  if (!financeRoles.includes(actor.role as (typeof financeRoles)[number]))
    fail(403, "Akses keuangan diperlukan");
}
export async function createInvoice(actor: Actor, input: unknown) {
  requireFinance(actor);
  const data = invoiceSchema.parse(input);
  return getDb().transaction(async (tx) => {
    await requireStudent(actor, data.student_id, tx);
    const row = await insertRow(tx, "invoices", {
      ...data,
      number: `INV-${data.period}-${randomUUID().slice(0, 8).toUpperCase()}`,
      status: invoiceState(data.amount, data.discount, 0, data.due_date),
    });
    await audit(tx, actor.id, "INVOICE_CREATED", "invoices", String(row.id));
    return { id: row.id };
  });
}
export async function generateInvoices(
  period: string,
  actorId: string | null = null,
) {
  periodSchema.parse(period);
  return getDb().transaction(async (tx) => {
    // Serialize generators for the same period across both unique invoice indexes.
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${"invoice-period:" + period},0))`,
    );
    const settings = (
      await tx.execute(
        sql`select due_day from organization_settings where id=1`,
      )
    ).rows[0];
    const dueDate = `${period}-${String(settings?.due_day ?? 10).padStart(2, "0")}`;
    const result =
      await tx.execute(sql`insert into invoices(number,student_id,period,amount,discount,paid,due_date,status)
   select 'INV-'||${period}||'-'||s.student_code,s.id,${period},s.monthly_fee,0,0,${dueDate}::date,
   case when s.monthly_fee=0 then 'DIBEBASKAN'::invoice_status when ${dueDate}::date<${jakartaDate()}::date then 'JATUH_TEMPO'::invoice_status else 'BELUM_BAYAR'::invoice_status end
   from student_profiles s join users u on u.id=s.user_id where s.status='AKTIF' and u.active and s.start_date<(${period + "-01"}::date+interval '1 month') and (s.end_date is null or s.end_date>=${period + "-01"}::date)
   order by s.id on conflict(student_id,period) do nothing returning id`);
    await audit(tx, actorId, "INVOICES_GENERATED", "invoices", period, {
      count: result.rowCount,
    });
    return { count: result.rowCount };
  });
}
export async function recordPayment(actor: Actor, input: unknown) {
  if (actor.role === "PENGAJAR")
    fail(403, "Pengajar tidak memiliki akses keuangan");
  const data = paymentSchema.parse(input);
  return getDb().transaction(async (tx) => {
    const invoice = (
      await tx.execute(
        sql`select * from invoices where id=${data.invoice_id} for update`,
      )
    ).rows[0];
    if (!invoice) fail(404, "Tagihan tidak ditemukan");
    await requireStudent(actor, String(invoice.student_id), tx);
    const previous = (
      await tx.execute(
        sql`select * from payments where idempotency_key=${data.idempotency_key}`,
      )
    ).rows[0];
    if (previous) {
      if (
        previous.invoice_id !== data.invoice_id ||
        previous.created_by !== actor.id ||
        Number(previous.amount) !== data.amount
      )
        fail(409, "Kunci transaksi sudah digunakan");
      return { id: previous.id };
    }
    if (["DIBATALKAN", "DIBEBASKAN", "LUNAS"].includes(String(invoice.status)))
      fail(400, "Tagihan tidak menerima pembayaran");
    if (
      data.amount >
      Number(invoice.amount) - Number(invoice.discount) - Number(invoice.paid)
    )
      fail(400, "Pembayaran melebihi sisa tagihan");
    if (new Date(data.paid_at) > new Date(Date.now() + 5 * 60000))
      fail(400, "Tanggal pembayaran tidak boleh di masa depan");
    const row = await insertRow(tx, "payments", {
      ...data,
      number: `TRX-${randomUUID().slice(0, 12).toUpperCase()}`,
      created_by: actor.id,
    });
    await audit(tx, actor.id, "PAYMENT_SUBMITTED", "payments", String(row.id));
    return { id: row.id };
  });
}
export async function verifyPayment(
  actor: Actor,
  id: string,
  approve: boolean,
) {
  requireFinance(actor);
  return getDb().transaction(async (tx) => {
    const reference = (
      await tx.execute(sql`select invoice_id from payments where id=${id}`)
    ).rows[0];
    if (!reference) fail(404, "Pembayaran tidak ditemukan");
    // Every financial mutation acquires invoice before payment to avoid lock-order deadlocks.
    const invoice = (
      await tx.execute(
        sql`select * from invoices where id=${reference.invoice_id} for update`,
      )
    ).rows[0];
    const payment = (
      await tx.execute(sql`select * from payments where id=${id} for update`)
    ).rows[0];
    if (payment.status !== "PENDING") fail(409, "Pembayaran sudah diproses");
    if (approve) {
      if (
        ["DIBATALKAN", "DIBEBASKAN", "LUNAS"].includes(String(invoice.status))
      )
        fail(409, "Tagihan sudah ditutup");
      const paid = Number(invoice.paid) + Number(payment.amount);
      if (paid > Number(invoice.amount) - Number(invoice.discount))
        fail(
          409,
          "Nominal melebihi sisa tagihan; tolak atau koreksi konfirmasi",
        );
      const status = invoiceState(
        Number(invoice.amount),
        Number(invoice.discount),
        paid,
        String(invoice.due_date),
      );
      await tx.execute(
        sql`update invoices set paid=${paid},status=${status},updated_at=now() where id=${invoice.id}`,
      );
      await queueForStudent(
        tx,
        String(invoice.student_id),
        "PAYMENT_RECEIVED",
        `payment:${id}`,
        {
          period: String(invoice.period),
          amount: String(payment.amount),
          portal: "/dashboard/pembayaran",
        },
        { invoiceId: String(invoice.id) },
      );
    }
    await tx.execute(
      sql`update payments set status=${approve ? "VERIFIED" : "REJECTED"},verified_by=${actor.id},verified_at=now(),updated_at=now() where id=${id}`,
    );
    await audit(
      tx,
      actor.id,
      approve ? "PAYMENT_VERIFIED" : "PAYMENT_REJECTED",
      "payments",
      id,
    );
    return { id };
  });
}
export async function cancelInvoice(actor: Actor, id: string) {
  requireFinance(actor);
  return getDb().transaction(async (tx) => {
    const row = (
      await tx.execute(sql`select * from invoices where id=${id} for update`)
    ).rows[0];
    if (!row) fail(404, "Tagihan tidak ditemukan");
    if (Number(row.paid) > 0)
      fail(
        409,
        "Tagihan dengan pembayaran terverifikasi tidak dapat dibatalkan",
      );
    await tx.execute(
      sql`update invoices set status='DIBATALKAN',updated_at=now() where id=${id}`,
    );
    await tx.execute(
      sql`update payments set status='REJECTED',verified_by=${actor.id},verified_at=now() where invoice_id=${id} and status='PENDING'`,
    );
    await audit(tx, actor.id, "INVOICE_CANCELLED", "invoices", id);
    return { id };
  });
}
export async function markOverdue(db: Executor) {
  await db.execute(
    sql`update invoices set status='JATUH_TEMPO',updated_at=now() where due_date<${jakartaDate()}::date and paid<amount-discount and status in ('BELUM_BAYAR','SEBAGIAN')`,
  );
}


// A financial record can be corrected only before it has been processed.
export async function editInvoice(actor: Actor, id: string, input: unknown) {
  requireFinance(actor);
  const data = invoiceSchema.parse(input);
  return getDb().transaction(async (tx) => {
    const row = (await tx.execute(sql`select * from invoices where id=${id} for update`)).rows[0];
    if (!row) fail(404, "Tagihan tidak ditemukan");
    if (row.student_id !== data.student_id || row.period !== data.period)
      fail(400, "Santri dan periode tagihan tidak dapat diganti");
    if (Number(row.paid) !== 0 || ["LUNAS", "DIBATALKAN"].includes(String(row.status)) ||
      (await tx.execute(sql`select id from payments where invoice_id=${id} and status in ('PENDING','VERIFIED') limit 1`)).rows.length)
      fail(409, "Tagihan dengan pembayaran aktif atau yang telah ditutup tidak dapat diedit");
    await tx.execute(sql`update invoices set amount=${data.amount},discount=${data.discount},due_date=${data.due_date},notes=${data.notes ?? null},status=${invoiceState(data.amount,data.discount,0,data.due_date)},updated_at=now() where id=${id}`);
    await audit(tx, actor.id, "INVOICE_UPDATED", "invoices", id);
    return { id };
  });
}
export async function editPayment(actor: Actor, id: string, input: unknown) {
  if (actor.role === "PENGAJAR") fail(403, "Akses keuangan diperlukan");
  const data = paymentSchema.parse(input);
  return getDb().transaction(async (tx) => {
    const ref = (await tx.execute(sql`select invoice_id from payments where id=${id}`)).rows[0];
    if (!ref) fail(404, "Pembayaran tidak ditemukan");
    const invoice = (await tx.execute(sql`select * from invoices where id=${ref.invoice_id} for update`)).rows[0];
    const row = (await tx.execute(sql`select * from payments where id=${id} for update`)).rows[0];
    if (!row || !invoice) fail(404, "Pembayaran tidak ditemukan");
    await requireStudent(actor, String(invoice.student_id), tx);
    if (!financeRoles.includes(actor.role as (typeof financeRoles)[number]) && row.created_by !== actor.id)
      fail(403, "Konfirmasi pembayaran bukan milik Anda");
    if (row.status !== "PENDING" || ["LUNAS","DIBATALKAN","DIBEBASKAN"].includes(String(invoice.status)))
      fail(409, "Pembayaran sudah diproses atau tagihan telah ditutup");
    if (data.invoice_id !== row.invoice_id) fail(400, "Tagihan tidak dapat diganti");
    if (data.amount > Number(invoice.amount) - Number(invoice.discount) - Number(invoice.paid))
      fail(400, "Pembayaran melebihi sisa tagihan");
    if (new Date(data.paid_at) > new Date(Date.now() + 5 * 60000))
      fail(400, "Tanggal pembayaran tidak boleh di masa depan");
    await tx.execute(sql`update payments set amount=${data.amount},paid_at=${data.paid_at},method=${data.method},reference=${data.reference},notes=${data.notes ?? null},updated_at=now() where id=${id}`);
    await audit(tx, actor.id, "PAYMENT_UPDATED", "payments", id);
    return { id };
  });
}
