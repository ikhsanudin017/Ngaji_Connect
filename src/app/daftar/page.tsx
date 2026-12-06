import Image from "next/image";
import Link from "next/link";
import { ApplicationForm } from "@/components/application-form";
import { PublicFooter } from "@/components/public-footer";
import { Button } from "@/components/ui/button";
import { publicOrganization } from "@/services/settings";

export const dynamic = "force-dynamic";

export default async function RegistrationPage() {
  const org = await publicOrganization();
  return (
    <div className="registration-page">
      <a className="skip-link" href="#content">Lewati ke konten</a>
      <header className="sticky-nav-bar">
        <div className="registration-nav wrap">
          <Link href="/" aria-label="Beranda NgajiConnect" className="landing-logo-link">
            <Image src="/Logo.png" width={96} height={96} alt="NgajiConnect" className="landing-logo" priority />
          </Link>
          <div className="registration-nav-actions">
            <Link href="/">Kembali ke beranda</Link>
            <Button asChild variant="outline"><Link href="/login">Masuk</Link></Button>
          </div>
        </div>
      </header>
      <main id="content" className="registration-main wrap">
        <section className="registration-layout" aria-labelledby="registration-title">
          <header className="registration-intro">
            <h1 id="registration-title">Ingin mulai mengaji?</h1>
            <p>Isi data singkat. Pengelola akan menghubungi Anda untuk membahas program dan jadwal.</p>
            <ol className="registration-points">
              <li><b>Kirim minat belajar</b><span>Nama dan nomor WhatsApp sudah cukup untuk memulai.</span></li>
              <li><b>Diskusikan pilihan</b><span>Program dan waktu belajar disesuaikan bersama pengelola.</span></li>
              <li><b>Dapatkan akun via WhatsApp</b><span>Admin membuatkan akun resmi setelah disetujui, lalu mengirimkan username, password sementara, dan link masuk melalui WhatsApp.</span></li>
            </ol>
          </header>
          <section className="registration-form" aria-labelledby="form-title">
            <h2 id="form-title">Data calon santri</h2>
            <p className="registration-form-note">Kolom bertanda opsional boleh dikosongkan.</p>
            <ApplicationForm />
          </section>
        </section>
      </main>
      <PublicFooter name={String(org.name)} />
    </div>
  );
}
