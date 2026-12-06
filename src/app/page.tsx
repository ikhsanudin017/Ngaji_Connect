import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookMarked, BookOpen, MessageCircle, Repeat } from "lucide-react";
import { PublicFooter } from "@/components/public-footer";
import { LandingMotion } from "@/components/landing-motion";
import { Button } from "@/components/ui/button";
import { publicOrganization } from "@/services/settings";

export const dynamic = "force-dynamic";

const programs = [
  {
    icon: BookOpen,
    name: "Iqra",
    summary: "Mulai dari huruf hijaiyah.",
    detail: "Pengenalan makhraj dasar, tanda baca, dan kelancaran merangkai kata secara bertahap.",
  },
  {
    icon: BookMarked,
    name: "Tahsin Al-Qur’an",
    summary: "Perbaiki bacaan dan tajwid.",
    detail: "Pendalaman kaidah tajwid, panjang-pendek mad, dan ketepatan pelafalan setiap ayat.",
  },
  {
    icon: Repeat,
    name: "Tahfidz & Murajaah",
    summary: "Hafalan dan pengulangan.",
    detail: "Setoran hafalan baru serta penjagaan hafalan lama dengan target yang terpantau rapi.",
  },
];

const steps = [
  {
    title: "Daftar",
    detail: "Kirim nama dan nomor WhatsApp melalui formulir pendaftaran singkat.",
  },
  {
    title: "Diskusikan program dan jadwal",
    detail: "Pengelola menghubungi Anda untuk menyelaraskan tahap belajar dan waktu mengaji.",
  },
  {
    title: "Mulai mengaji setelah disetujui",
    detail: "Masuk ke ruang belajar dengan akun resmi dan ikuti sesi terjadwal.",
  },
];

export default async function Home() {
  const org = await publicOrganization();
  return (
    <div className="landing">
      <a className="skip-link" href="#content">Lewati ke konten</a>
      <header className="sticky-nav-bar">
        <div className="landing-nav wrap">
          <Link href="/" aria-label="Beranda NgajiConnect" className="landing-logo-link">
            <Image src="/Logo.png" width={96} height={96} alt="NgajiConnect" className="landing-logo" priority />
          </Link>
          <nav aria-label="Navigasi situs">
            <a href="#program">Program</a>
            <a href="#cara-belajar">Cara belajar</a>
            <Link href="/daftar">Daftar</Link>
          </nav>
          <Button asChild variant="outline"><Link href="/login">Masuk</Link></Button>
        </div>
      </header>

      <main id="content">
        <section className="hero-band">
          <div className="hero wrap">
            <div className="hero-copy">
              <span className="eyebrow hero-eyebrow">Ruang Tumbuh Qurani</span>
              <h1>
                <span className="hero-title-line">Mulai mengaji.</span>{" "}
                <em className="hero-title-line hero-accent">Sesuai tahap Anda.</em>
              </h1>
              <p className="hero-lead">
                Bimbingan Iqra, Tahsin, dan Tahfidz secara terarah dengan jadwal teratur serta catatan perkembangan yang mudah dipantau.
              </p>
              <div className="hero-actions">
                <Button asChild>
                  <Link href="/daftar">Daftar mengaji <ArrowRight size={18} aria-hidden="true" /></Link>
                </Button>
                <Button asChild variant="outline" className="hero-secondary-action">
                  <a href="#program">Lihat program</a>
                </Button>
              </div>
            </div>

            <aside className="reading-panel" aria-label="Bacaan Al-Qur’an">
              <div className="reading-card">
                <blockquote>
                  <p lang="ar" dir="rtl" className="arabic-verse">وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا</p>
                  <span className="reading-divider" aria-hidden="true" />
                  <p className="reading-translation">“Dan bacalah Al-Qur’an itu<br />dengan perlahan-lahan.”</p>
                  <cite>QS. Al-Muzzammil: 4</cite>
                </blockquote>
              </div>
            </aside>
          </div>
        </section>

        <section id="program" className="section wrap program-section">
          <header className="section-heading">
            <h2>Program belajar.</h2>
            <p>Pilihan bimbingan terstruktur yang menyesuaikan kemampuan membaca dan hafalan setiap santri.</p>
          </header>
          <div className="program-grid">
            {programs.map(({ icon: Icon, name, summary, detail }) => (
              <article className="program-card" key={name}>
                <div className="program-card-body">
                  <span className="program-icon" aria-hidden="true">
                    <Icon size={20} strokeWidth={1.85} />
                  </span>
                  <h3>{name}</h3>
                  <p className="program-summary">{summary}</p>
                  <p className="program-detail">{detail}</p>
                </div>
                <Link href="/daftar" className="program-link">
                  Daftar program <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section id="cara-belajar" className="learning-section">
          <div className="wrap learning-grid">
            <div className="learning-intro">
              <h2>Mulai dalam tiga langkah.</h2>
              <p>Alur pendaftaran dibuat ringkas agar program dan jadwal kelas selaras dengan kesiapan Anda.</p>
              <Button asChild variant="outline">
                <Link href="/daftar">Isi formulir pendaftaran <ArrowRight size={16} aria-hidden="true" /></Link>
              </Button>
            </div>
            <ol className="learning-steps">
              {steps.map((step) => (
                <li key={step.title}>
                  <div className="learning-step-copy">
                    <strong>{step.title}</strong>
                    <span>{step.detail}</span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="contact-section wrap">
          <div className="contact-banner">
            <div className="contact-copy">
              <h2>Ada pertanyaan?</h2>
              <p>Hubungi pengelola untuk berkonsultasi mengenai program, penyesuaian jadwal, atau proses pendaftaran.</p>
            </div>
            <Button asChild>
              <a href="https://wa.me/6285236774235" target="_blank" rel="noreferrer">
                <MessageCircle size={18} aria-hidden="true" /> Hubungi pengelola
              </a>
            </Button>
          </div>
        </section>
      </main>

      <LandingMotion />
      <PublicFooter name={String(org.name)} />
    </div>
  );
}
