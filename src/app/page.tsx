import Image from "next/image";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { PublicFooter } from "@/components/public-footer";
import { Button } from "@/components/ui/button";
import { publicOrganization } from "@/services/settings";

export const dynamic = "force-dynamic";

export default async function Home() {
  const org = await publicOrganization();
  return (
    <div className="landing">
      <a className="skip-link" href="#content">Lewati ke konten</a>
      <header className="landing-nav wrap">
        <Link href="/" aria-label="Beranda NgajiConnect" className="landing-logo-link">
          <Image src="/Logo.png" width={96} height={96} alt="NgajiConnect" className="landing-logo" priority />
        </Link>
        <nav aria-label="Navigasi situs">
          <a href="#program">Program</a>
          <a href="#cara-belajar">Cara belajar</a>
          <Link href="/daftar">Daftar</Link>
        </nav>
        <Button asChild variant="outline"><Link href="/login">Masuk</Link></Button>
      </header>

      <main id="content">
        <section className="hero wrap">
          <div className="hero-copy">
            <h1>Mulai belajar Al-Qur’an dengan <span className="hero-accent">bimbingan yang jelas.</span></h1>
            <p>Isi formulir singkat. Pengelola akan menghubungi Anda untuk membahas program, jadwal, dan langkah berikutnya.</p>
            <div className="hero-actions">
              <Button asChild><Link href="/daftar">Daftar sebagai santri</Link></Button>
              <Link href="/login" className="text-link hero-login-link">Sudah punya akun? Masuk</Link>
              <a href="#program" className="text-link hero-program-link">Lihat program</a>
            </div>
          </div>
          <aside className="reading-panel" aria-label="Bacaan Al-Qur’an">
            <blockquote>
              <p lang="ar" dir="rtl" className="arabic-verse">وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا</p>
              <p>“Dan bacalah Al-Qur’an itu<br />dengan perlahan-lahan.”</p>
              <cite>QS. Al-Muzzammil: 4</cite>
            </blockquote>
            <div className="reading-note">
              <b>Belajar, berlatih, mengulang.</b>
              <p>Jadwal dan catatan belajar tersedia setelah akun Anda disetujui.</p>
            </div>
          </aside>
        </section>

        <section id="program" className="section wrap program-section">
          <header className="section-heading">
            <h2>Pilih sesuai kebutuhan.</h2>
            <p>Program dan jadwal disesuaikan bersama.</p>
          </header>
          <div className="program-list">
            {[
              ["Iqra", "Mengenal huruf dan bacaan."],
              ["Tahsin Al-Qur’an", "Memperbaiki makhraj, tajwid, dan kelancaran."],
              ["Tahfidz & Murajaah", "Menambah dan menjaga hafalan bertahap."],
            ].map(([name, text]) => (
              <article className="program-row" key={name}>
                <h3>{name}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="cara-belajar" className="learning-section">
          <div className="wrap learning-grid">
            <header>
              <h2>Belajar berlanjut setelah pertemuan.</h2>
              <p>Jadwal dan catatan belajar tersedia di ruang belajar.</p>
            </header>
            <dl className="learning-list">
              <div><dt>Sebelum mengaji</dt><dd>Lihat jadwal dan tautan pertemuan.</dd></div>
              <div><dt>Setelah pertemuan</dt><dd>Baca catatan dan latihan berikutnya.</dd></div>
              <div><dt>Ikuti perkembangan</dt><dd>Tinjau kehadiran, evaluasi, dan rapor yang diterbitkan.</dd></div>
            </dl>
          </div>
        </section>

        <section id="faq" className="section wrap faq">
          <header>
            <h2>Yang perlu diketahui.</h2>
          </header>
          <div>
            {[
              ["Kapan saya mendapat akun?", "Setelah pengelola meninjau pendaftaran dan menyepakati program belajar."],
              ["Apakah harus langsung membayar?", "Tidak. Rincian program dan biaya dibahas sebelum akun dibuat."],
              ["Sudah punya akun?", "Gunakan tombol Masuk di bagian atas halaman."],
            ].map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
          </div>
        </section>

        {Boolean(org.whatsapp) && (
          <section className="contact-banner wrap">
            <div><h2>Masih ingin bertanya?</h2><p>Hubungi pengelola sebelum mengisi formulir.</p></div>
            <Button asChild><a href={`https://wa.me/${String(org.whatsapp).replace(/\D/g, "")}`} target="_blank" rel="noreferrer"><MessageCircle size={18} /> Hubungi pengelola</a></Button>
          </section>
        )}
      </main>

      <PublicFooter name={String(org.name)} />
    </div>
  );
}
