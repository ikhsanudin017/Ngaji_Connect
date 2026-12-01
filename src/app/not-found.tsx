import Link from "next/link";
import { Brand } from "@/components/brand";
export default function NotFound() {
  return (
    <main className="setup-page">
      <Brand />
      <h1>Halaman tidak ditemukan</h1>
      <p>Halaman ini tidak tersedia atau Anda tidak memiliki akses.</p>
      <Link className="button button-primary" href="/dashboard">
        Kembali ke beranda
      </Link>
    </main>
  );
}
