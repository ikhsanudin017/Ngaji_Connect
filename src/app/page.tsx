import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  Heart,
  ShieldCheck,
  Video,
  Check,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { publicOrganization } from "@/services/settings";
export const dynamic = "force-dynamic";
export default async function Home() {
  const org = await publicOrganization();
  return (
    <div className="landing">
      <header className="landing-nav wrap">
        <Link href="/" aria-label="Beranda">
          <Brand
            name={String(org.name)}
            logo={org.logo_url ? String(org.logo_url) : null}
          />
        </Link>
        <nav>
          <a href="#program">Program</a>
          <a href="#cara-belajar">Cara belajar</a>
          <a href="#faq">Pertanyaan umum</a>
        </nav>
        <Button asChild variant="outline">
          <Link href="/login">Masuk ke aplikasi</Link>
        </Button>
      </header>
      <main>
        <section className="hero wrap">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="tiny-star">✦</span> DEKAT DENGAN AL-QUR’AN, DI
              MANA SAJA
            </span>
            <h1>
              Belajar mengaji
              <br />
              lebih mudah,
              <br />
              <em>terarah, & terpantau.</em>
            </h1>
            <p>
              Temani setiap langkah perjalanan Qurani. Pembelajaran online
              bersama pengajar, dengan perkembangan yang dapat diikuti santri
              dan orang tua.
            </p>
            <div className="hero-actions">
              <Button asChild>
                <Link href="/login">
                  <BookOpen size={19} />
                  Masuk ke aplikasi
                </Link>
              </Button>
              <a href="#program" className="text-link">
                Jelajahi program
              </a>
            </div>
            <div className="hero-trust">
              <span>
                <Check size={16} /> Jadwal fleksibel
              </span>
              <span>
                <Check size={16} /> Catatan belajar personal
              </span>
            </div>
          </div>
          <div className="hero-visual">
            <div className="arch-pattern" />
            <div className="verse">
              <span lang="ar" dir="rtl">
                وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا
              </span>
              <p>
                “Dan bacalah Al-Qur’an itu
                <br />
                dengan perlahan-lahan.”
              </p>
              <small>QS. AL-MUZZAMMIL: 4</small>
            </div>
            <div className="floating-card top">
              <span className="icon-tile">
                <BookOpen size={23} />
              </span>
              <div>
                <b>Belajar dengan hati</b>
                <small>Selangkah lebih dekat setiap hari</small>
              </div>
              <Sparkles size={20} />
            </div>
            <div className="floating-card bottom">
              <span className="check-orb">
                <Check size={19} />
              </span>
              <div>
                <b>Setiap kemajuan berarti.</b>
                <small>Dari mengenal huruf hingga lancar membaca</small>
              </div>
            </div>
            <span className="visual-caption">
              SEBUAH PERJALANAN. BERJUTA KEBAIKAN.
            </span>
          </div>
        </section>
        <section className="value-strip wrap">
          <div>
            <Video />
            <span>
              <b>Belajar dari mana saja</b>
              <small>Melalui Zoom atau Google Meet</small>
            </span>
          </div>
          <div>
            <Heart />
            <span>
              <b>Pendampingan personal</b>
              <small>Sesuai tahap belajar santri</small>
            </span>
          </div>
          <div>
            <ChartNoAxesCombined />
            <span>
              <b>Perkembangan terpantau</b>
              <small>Jurnal, evaluasi, dan rapor digital</small>
            </span>
          </div>
        </section>
        <section id="program" className="section wrap">
          <div className="section-heading">
            <span className="eyebrow">PROGRAM PEMBELAJARAN</span>
            <h2>Mulai dari langkah yang tepat.</h2>
            <p>
              Ruang belajar untuk mengenal, memperbaiki, dan menjaga bacaan
              Al-Qur’an.
            </p>
          </div>
          <div className="program-grid">
            {[
              {
                name: "Iqra",
                tag: "MULAI MENGENAL",
                text: "Mengenal huruf hijaiyah dan membangun fondasi membaca, selangkah demi selangkah.",
                icon: BookOpen,
              },
              {
                name: "Tahsin Al-Qur’an",
                tag: "PERBAIKI BACAAN",
                text: "Memperbaiki makhraj, tajwid, serta kelancaran bacaan dengan pendampingan pengajar.",
                icon: Sparkles,
              },
              {
                name: "Tahfidz & Murajaah",
                tag: "JAGA HAFALAN",
                text: "Menambah hafalan secara bertahap dan menjaganya melalui murajaah yang konsisten.",
                icon: Heart,
              },
            ].map((p) => (
              <article className="program-card" key={p.name}>
                <span className="icon-tile">
                  <p.icon size={25} />
                </span>
                <small>{p.tag}</small>
                <h3>{p.name}</h3>
                <p>{p.text}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="cara-belajar" className="learning-section">
          <div className="wrap learning-grid">
            <div>
              <span className="eyebrow">LEBIH DEKAT, LEBIH TERARAH</span>
              <h2>
                Belajar tenang.
                <br />
                Orang tua ikut mendampingi.
              </h2>
              <p>
                Satu ruang untuk jadwal, catatan pengajar, target belajar, dan
                administrasi. Informasi yang Anda perlukan tersedia dalam portal
                pribadi.
              </p>
              <Button asChild>
                <Link href="/login">Buka portal belajar</Link>
              </Button>
            </div>
            <div className="feature-list">
              {[
                [
                  CalendarDays,
                  "Jadwal sesuai ritme Anda",
                  "Pilih paket dan waktu bersama lembaga. Tautan pertemuan tersedia di jadwal pribadi.",
                ],
                [
                  BookOpen,
                  "Perjalanan yang tercatat",
                  "Lihat batas bacaan terakhir, tugas latihan, dan target pertemuan berikutnya.",
                ],
                [
                  ShieldCheck,
                  "Akses yang terjaga",
                  "Orang tua hanya mengakses data anak yang dihubungkan resmi oleh admin.",
                ],
              ].map(([Icon, title, desc]) => {
                const I = Icon as typeof CalendarDays;
                return (
                  <div key={String(title)}>
                    <I />
                    <span>
                      <h3>{String(title)}</h3>
                      <p>{String(desc)}</p>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
        <section id="faq" className="section wrap faq">
          <div>
            <span className="eyebrow">PERTANYAAN UMUM</span>
            <h2>Kenali ruang belajar Anda.</h2>
          </div>
          <div>
            {[
              [
                "Bagaimana cara mendapatkan akun?",
                "Hubungi pengelola lembaga. Admin akan membuat akun santri dan orang tua, lalu memberikan akses awal yang wajib Anda ubah passwordnya.",
              ],
              [
                "Bagaimana pertemuan mengaji berlangsung?",
                "Pembelajaran dilakukan melalui Zoom atau Google Meet. Setelah masuk, buka Jadwal dan pilih Gabung Mengaji pada pertemuan Anda.",
              ],
              [
                "Apakah orang tua bisa melihat perkembangan anak?",
                "Ya. Setelah akun orang tua dihubungkan oleh admin, Anda dapat melihat catatan belajar, evaluasi, rapor, dan tagihan anak.",
              ],
              [
                "Apakah aplikasi dapat dipasang di ponsel?",
                "Ya. Di Android, gunakan menu Instal aplikasi di browser. Di Safari iPhone, pilih Bagikan lalu Tambah ke Layar Utama. Data pribadi memerlukan koneksi internet.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        {Boolean(org.whatsapp) && (
          <section className="contact-banner wrap">
            <div>
              <h2>Mulai perjalanan Qurani Anda.</h2>
              <p>Diskusikan program dan jadwal yang tepat bersama kami.</p>
            </div>
            <Button asChild>
              <a
                href={`https://wa.me/${String(org.whatsapp).replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle size={19} />
                Hubungi lembaga
              </a>
            </Button>
          </section>
        )}
      </main>
      <footer className="landing-footer wrap">
        <Brand
          name={String(org.name)}
          logo={org.logo_url ? String(org.logo_url) : null}
        />
        <p>{String(org.tagline)}</p>
        <small>
          © {new Date().getFullYear()} {String(org.name)}. Bersama menumbuhkan
          kebaikan.
        </small>
      </footer>
    </div>
  );
}
