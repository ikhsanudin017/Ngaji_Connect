import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { PublicFooter } from "@/components/public-footer";
import { LandingMotion } from "@/components/landing-motion";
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
            <h1><span className="hero-title-line">Mulai mengaji.</span>{" "}<span className="hero-title-line hero-accent">Sesuai tahap Anda.</span></h1>
            <div className="hero-actions">
              <Button asChild><Link href="/daftar">Daftar mengaji <ArrowRight size={18} aria-hidden="true" /></Link></Button>
            </div>
          </div>
          <aside className="reading-panel" aria-label="Bacaan Al-Qur’an">
            <blockquote>
              <p lang="ar" dir="rtl" className="arabic-verse">وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا</p>
              <p>“Dan bacalah Al-Qur’an itu<br />dengan perlahan-lahan.”</p>
              <cite>QS. Al-Muzzammil: 4</cite>
            </blockquote>
          </aside>
        </section>

        <section id="program" className="section wrap program-section">
          <header className="section-heading">
            <h2>Program belajar.</h2>
          </header>
          <div className="program-list">
            {[
              ["Iqra", "Mulai dari huruf hijaiyah."],
              ["Tahsin Al-Qur’an", "Perbaiki bacaan dan tajwid."],
              ["Tahfidz & Murajaah", "Hafalan dan pengulangan."],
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
            <h2>Mulai dalam tiga langkah.</h2>
            <ol className="learning-steps">
              <li>Daftar</li>
              <li>Diskusikan program dan jadwal</li>
              <li>Mulai mengaji setelah disetujui</li>
            </ol>
          </div>
        </section>

        {Boolean(org.whatsapp) && (
          <section className="contact-banner wrap">
            <h2>Ada pertanyaan?</h2>
            <Button asChild><a href={`https://wa.me/${String(org.whatsapp).replace(/\D/g, "")}`} target="_blank" rel="noreferrer"><MessageCircle size={18} /> Hubungi pengelola</a></Button>
          </section>
        )}
      </main>

      <LandingMotion />
      <PublicFooter name={String(org.name)} />
    </div>
  );
}
