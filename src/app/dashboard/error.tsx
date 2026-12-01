"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="status-error">
      <h2>Halaman belum dapat dimuat</h2>
      <p>
        Periksa koneksi atau konfigurasi database. Data yang sudah tersimpan
        tetap aman.
      </p>
      <Button onClick={reset} variant="outline">
        Coba kembali
      </Button>
    </div>
  );
}
