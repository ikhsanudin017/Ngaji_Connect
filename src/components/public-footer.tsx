import Image from "next/image";
import Link from "next/link";

export function PublicFooter({ name = "NgajiConnect" }: { name?: string }) {
  return (
    <footer className="landing-footer">
      <div className="footer-inner wrap">
        <div className="footer-brand">
          <Image src="/Logo.png" width={48} height={48} alt="NgajiConnect" className="footer-logo" />
          <div className="footer-brand-copy">
            <span className="footer-name">{name}</span>
            <small>Ruang belajar Al-Qur&apos;an</small>
          </div>
        </div>
        <nav className="footer-nav" aria-label="Tautan footer">
          <Link href="/daftar">Daftar</Link>
          <Link href="/login">Masuk</Link>
        </nav>
        <small className="footer-copy">&copy; {new Date().getFullYear()}</small>
      </div>
    </footer>
  );
}
