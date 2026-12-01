import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { publicOrganization } from "@/services/settings";
export const dynamic = "force-dynamic";
export default async function Home() {
  const org = await publicOrganization();
  return (
    <div className="landing">
      <a className="skip-link" href="#content">
        Lewati ke konten
      </a>
      <header className="landing-nav wrap">
        <Link href="/" aria-label="Beranda">
          <Brand
            name={String(org.name)}
            logo={org.logo_url ? String(org.logo_url) : null}
          />
        </Link>
        <nav aria-label="Navigasi situs">
          <a href="#program">Program</a>
          <a href="#cara-belajar">Cara belajar</a>
          <a href="#faq">Bantuan</a>
        </nav>
        <Button asChild variant="outline">
          <Link href="/login">Masuk</Link>
        </Button>
      </header>
      <main id="content">
        <section className="hero wrap">
          <div className="hero-copy">
            <span className="eyebrow">Ruang belajar Al-Qur’an</span>
            <h1>
              Belajar mengaji.
              <br />
              <em>Setahap demi setahap.</em>
            </h1>
            <p>
              Dari mengenal huruf hingga menjaga hafalan, belajar bersama
              pengajar dengan catatan yang bisa Anda ikuti setelah setiap
              pertemuan.
            </p>
            <div className="hero-actions">
              <Button asChild>
                <Link href="/login">Buka ruang belajar</Link>
              </Button>
              <a href="#program" className="text-link">
                Kenali program
              </a>
            </div>
            <p className="hero-note">
              Sudah terdaftar? Gunakan akun yang diberikan oleh pengelola
              lembaga.
            </p>
          </div>
          <aside className="reading-panel" aria-label="Tentang cara belajar">
            <span className="eyebrow">Baca dengan tartil</span>
            <blockquote>
              <p lang="ar" dir="rtl" className="arabic-verse">
                وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا
              </p>
              <p>
                “Dan bacalah Al-Qur’an itu
                <br />
                dengan perlahan-lahan.”
              </p>
              <cite>QS. Al-Muzzammil: 4</cite>
            </blockquote>
            <div className="reading-note">
              <b>Belajar, berlatih, mengulang.</b>
              <p>
                Jadwal pertemuan, arahan pengajar, dan latihan berikutnya
                tersimpan di ruang belajar Anda.
              </p>
            </div>
          </aside>
        </section>
        <section id="program" className="section wrap program-section">
          <header className="section-heading">
            <span className="eyebrow">Program pembelajaran</span>
            <h2>
              Mulai dari
              <br />
              kemampuan Anda.
            </h2>
            <p>
              Diskusikan tahap belajar dan pilihan program bersama pengelola
              lembaga.
            </p>
          </header>
          <div className="program-list">
            {[
              [
                "Iqra",
                "Mengenal huruf & bacaan",
                "Mengenal huruf hijaiyah, merangkai bacaan, dan membangun kebiasaan membaca dengan pendampingan pengajar.",
              ],
              [
                "Tahsin Al-Qur’an",
                "Memperbaiki cara membaca",
                "Melatih makhraj, penerapan tajwid, dan kelancaran membaca. Catatan pengajar menjadi panduan latihan Anda.",
              ],
              [
                "Tahfidz & Murajaah",
                "Menambah & menjaga hafalan",
                "Menyetorkan hafalan secara bertahap dan mengulang bacaan sesuai target yang disepakati bersama pengajar.",
              ],
            ].map(([name, tag, text]) => (
              <article className="program-row" key={name}>
                <div>
                  <span className="eyebrow">{tag}</span>
                  <h3>{name}</h3>
                </div>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="cara-belajar" className="learning-section">
          <div className="wrap learning-grid">
            <header>
              <span className="eyebrow">Di dalam ruang belajar</span>
              <h2>
                Pertemuan selesai.
                <br />
                Belajar berlanjut.
              </h2>
              <p>
                Santri tahu apa yang perlu dilatih. Orang tua dapat mengikuti
                catatan pengajar melalui akun yang terhubung.
              </p>
              <Button asChild variant="outline">
                <Link href="/login">Masuk ke portal</Link>
              </Button>
            </header>
            <dl className="learning-list">
              <div>
                <dt>Sebelum mengaji</dt>
                <dd>
                  Lihat jadwal dan buka tautan Zoom atau Google Meet pada waktu
                  pertemuan.
                </dd>
              </div>
              <div>
                <dt>Setelah pertemuan</dt>
                <dd>
                  Baca jurnal pengajar: batas bacaan terakhir, hal yang perlu
                  diperbaiki, dan latihan untuk pertemuan berikutnya.
                </dd>
              </div>
              <div>
                <dt>Ikuti perkembangan</dt>
                <dd>
                  Tinjau kehadiran, evaluasi, dan rapor yang telah diterbitkan.
                  Orang tua melihat informasi anak yang terhubung ke akunnya.
                </dd>
              </div>
            </dl>
          </div>
        </section>
        <section id="faq" className="section wrap faq">
          <header>
            <span className="eyebrow">Bantuan</span>
            <h2>Sebelum mulai.</h2>
            <p>Beberapa hal tentang akun dan pembelajaran.</p>
          </header>
          <div>
            {[
              [
                "Bagaimana cara mendapatkan akun?",
                "Hubungi pengelola lembaga. Admin akan membuat akun santri dan orang tua, lalu memberikan password sementara yang wajib diganti saat pertama masuk.",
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
              <h2>Diskusikan rencana belajar Anda.</h2>
              <p>
                Hubungi pengelola untuk informasi program, jadwal, dan
                pendaftaran.
              </p>
            </div>
            <Button asChild>
              <a
                href={`https://wa.me/${String(org.whatsapp).replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle size={18} />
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
          © {new Date().getFullYear()} {String(org.name)}
        </small>
      </footer>
    </div>
  );
}
