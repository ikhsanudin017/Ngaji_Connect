import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { requireActor } from "@/lib/auth";
import { ModuleShell } from "@/components/module-shell";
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
    <ModuleShell>
      <div className="page-heading">
        <div>
          <h1>Profil saya</h1>
          <p>
            {actor.name} ·{" "}
            {
              {
                SUPER_ADMIN: "Administrator",
                PENGAJAR: "Pengajar",
                SANTRI: "Santri",
                ORANG_TUA: "Orang tua",
                BENDAHARA: "Bendahara",
              }[actor.role]
            }
          </p>
        </div>
      </div>
      <section className="settings-section">
        <header>
          <h2>Notifikasi WhatsApp</h2>
          <p>Pilih nomor dan preferensi pengingat Anda.</p>
        </header>
        <div className="settings-section-body">
          <div className="info-banner">
            {whatsappConfigured()
              ? "Integrasi WhatsApp telah dikonfigurasi. Status pengiriman mengikuti respons provider."
              : "Integrasi WhatsApp belum aktif. Preferensi Anda tetap dapat disimpan."}
          </div>
          <ConsentForm
            phone={String(consent?.phone ?? "")}
            granted={Boolean(consent?.granted)}
          />
        </div>
      </section>
      <section className="settings-section">
        <header>
          <h2>Keamanan akun</h2>
          <p>Gunakan password yang hanya dipakai untuk akun ini.</p>
        </header>
        <div className="settings-section-body">
          <PasswordForm />
        </div>
      </section>
      <section className="settings-section">
        <header>
          <h2>Pasang di layar utama</h2>
          <p>Akses ruang belajar dari ponsel Anda.</p>
        </header>
        <p>
          Android: buka menu browser dan pilih Instal aplikasi. iPhone: gunakan
          Safari, ketuk Bagikan, lalu Tambah ke Layar Utama. Jadwal, rapor, dan
          pembayaran tetap memerlukan koneksi internet.
        </p>
      </section>
    </ModuleShell>
  );
}
