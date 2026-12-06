import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { type Actor, money, dateLabel } from "@/lib/domain";
import { requireFinance } from "./finance";
import { fail } from "@/lib/errors";
import { uuid } from "@/lib/validation";
import { whatsappConfigured } from "./notifications";
export async function previewReminder(actor: Actor, id: string) {
  requireFinance(actor);
  uuid.parse(id);
  const db = getDb();
  const invoice = (
    await db.execute(
      sql`select i.*,u.name from invoices i join student_profiles s on s.id=i.student_id join users u on u.id=s.user_id where i.id=${id}`,
    )
  ).rows[0];
  if (!invoice) fail(404, "Tagihan tidak ditemukan");
  if (["LUNAS", "DIBEBASKAN", "DIBATALKAN"].includes(String(invoice.status)))
    fail(400, "Tagihan sudah ditutup");
  const org = (
    await db.execute(
      sql`select name,whatsapp from organization_settings where id=1`,
    )
  ).rows[0] ?? { name: "NgajiConnect" };
  const bank = (
    await db.execute(
      sql`select bank_name,account_number,account_holder from bank_accounts where active order by is_primary desc,created_at limit 1`,
    )
  ).rows[0];
  const portal = `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/tagihan`;
  const message = `*Assalamu’alaikum Warahmatullahi Wabarakatuh* 🌙\n\nBapak/Ibu wali dari Ananda *${invoice.name}*, berikut kami sampaikan pengingat SPP mengaji:\n\n📖 *Rincian Tagihan*\n• Periode       : ${invoice.period}\n• Total Tagihan : ${money(Number(invoice.amount) - Number(invoice.discount))}\n• Sisa Tagihan  : *${money(Number(invoice.amount) - Number(invoice.discount) - Number(invoice.paid))}*\n• Jatuh Tempo   : ${dateLabel(String(invoice.due_date))}\n\n${bank ? `🏦 *Rekening Pembayaran*\n• Bank          : ${bank.bank_name}\n• No. Rekening  : ${bank.account_number}\n• Atas Nama     : ${bank.account_holder}\n\n` : ""}📌 Konfirmasi pembayaran melalui portal:\n${portal}\n\n_Jazakumullahu khairan katsiran atas perhatian dan kerja samanya._ 🤲\n*Wassalamu’alaikum Warahmatullahi Wabarakatuh*\n_${org.name}_`;
  const recipients = (
    await db.execute(
      sql`select u.name,c.phone from notification_consents c join users u on u.id=c.user_id where c.granted and u.active and (u.id in (select user_id from student_profiles where id=${invoice.student_id}) or u.id in (select p.user_id from parent_students ps join parent_profiles p on p.id=ps.parent_id where ps.student_id=${invoice.student_id}))`,
    )
  ).rows;
  return {
    message,
    configured: whatsappConfigured(),
    recipients: recipients.map((r) => ({
      name: r.name,
      url: `https://wa.me/${String(r.phone).replace(/\D/g, "")}?text=${encodeURIComponent(message)}`,
    })),
  };
}
