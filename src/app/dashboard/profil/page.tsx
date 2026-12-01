import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { requireActor } from "@/lib/auth";
import { PasswordForm } from "@/components/password-form";
import { ConsentForm } from "@/components/consent-form";
import { whatsappConfigured } from "@/services/notifications";
export default async function Profile() {
  const actor = await requireActor();
  const consent = (
    await getDb().execute(
      sql`select phone,granted from notification_consents where user_id=${actor.id}`,
    )
  ).rows[0];
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Profil saya</h1>
          <p>
            {actor.name} · {actor.role.replaceAll("_", " ")}
          </p>
        </div>
      </div>
      <section className="card profile-card">
        <h2>Notifikasi WhatsApp</h2>
        <div className="info-banner">
          {whatsappConfigured()
            ? "Integrasi WhatsApp telah dikonfigurasi. Status pengiriman mengikuti respons provider."
            : "Integrasi WhatsApp belum aktif. Preferensi Anda tetap dapat disimpan."}
        </div>
        <ConsentForm
          phone={String(consent?.phone ?? "")}
          granted={Boolean(consent?.granted)}
        />
      </section>
      <section className="card profile-card">
        <h2>Keamanan akun</h2>
        <PasswordForm />
      </section>
      <section className="card profile-card">
        <h2>Pasang di layar utama</h2>
        <p>
          Android: buka menu browser dan pilih Instal aplikasi. iPhone: gunakan
          Safari, ketuk Bagikan, lalu Tambah ke Layar Utama. Jadwal, rapor, dan
          pembayaran tetap memerlukan koneksi internet.
        </p>
      </section>
    </>
  );
}
