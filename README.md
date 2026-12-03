# NgajiConnect

Aplikasi manajemen pembelajaran mengaji online berbasis **Next.js App Router + TypeScript strict + PostgreSQL/Neon + Drizzle**. Antarmuka Indonesia, waktu bisnis Asia/Jakarta (WIB), uang integer Rupiah. Data akademik dan keuangan tidak menggunakan localStorage atau fallback dummy.

## Memulai lokal

Prasyarat: Node.js 22 LTS, npm, serta database PostgreSQL kosong (Neon development disarankan). Jangan gunakan database production untuk pengembangan/pengujian.

```powershell
npm ci
Copy-Item .env.example .env
# Isi DATABASE_URL, DATABASE_URL_UNPOOLED, AUTH_SECRET, NEXT_PUBLIC_APP_URL, CRON_SECRET.
npm run db:migrate
```

Hasilkan `AUTH_SECRET` dan `CRON_SECRET` yang berbeda, masing-masing minimal 32 karakter, dengan password manager atau `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Simpan hanya di `.env` atau secret manager. Jangan gunakan awalan `NEXT_PUBLIC_` untuk secret.

Isi sementara `ADMIN_USERNAME`, `ADMIN_EMAIL` (opsional), `ADMIN_NAME`, dan `ADMIN_PASSWORD` (minimal 12 karakter) pada environment CLI, kemudian:

```powershell
npm run db:admin
# Hapus ADMIN_PASSWORD dari environment setelah berhasil.
npm run dev
```

Buka `http://localhost:3000`. Admin pertama wajib mengganti password saat masuk. Bootstrap menolak jika sudah ada super admin. Akun lain dibuat melalui **Pengguna & akses**. Tidak ada password default, registrasi publik, atau seed otomatis saat build.

Opsional, untuk membuat daftar program umum pada PostgreSQL lokal: set `SEED_DEVELOPMENT=true`, lalu jalankan `npm run db:seed`. Perintah ini menolak host database jarak jauh.

### Demo lokal dengan data contoh

Jalankan `npm run demo` untuk membuka aplikasi di `http://127.0.0.1:3101`. Untuk melihat data contoh pada port pengembangan biasa, hentikan `npm run dev` lalu jalankan `npm run demo -- --port 3000`. Perintah demo membuat PostgreSQL terpisah di `.local/demo-pg`, menjalankan migration, lalu mengisi contoh santri, pengajar, wali, kelas, jadwal (termasuk hari penyiapan), absensi, jurnal, tugas, evaluasi, rapor, pendaftaran, tagihan, dan pembayaran. Contoh rekening sengaja nonaktif dan template WhatsApp dinonaktifkan agar tidak dianggap sebagai instruksi transfer atau pesan yang siap dikirim. Akun tersedia sebagai `demo.admin`, `demo.maryam`, `demo.ahmad`, `demo.santri1` sampai `demo.santri5`, `demo.rahma`, `demo.hasan`, dan `demo.bendahara`. Kata sandi acak bersama akun demo ada di properti `loginPassword` pada `.local/demo-access.json` (berkas ini diabaikan Git). Tekan Ctrl+C untuk menutup server demo; data lokal tetap tersedia untuk sesi berikutnya. `npm run demo:prepare` hanya menyiapkan database tanpa membuka aplikasi.

Perintah `npm run demo` berjalan pada database dan port terpisah dari aplikasi biasa; proses demo tidak memakai URL Neon pada `.env`. Jika pemilik mengisi data contoh langsung pada Neon, data itu terlihat melalui akun admin utama dan dipisahkan dari database demo lokal. URL koneksi `sslmode=require` dinormalkan secara internal menjadi `sslmode=verify-full` agar verifikasi sertifikat dan nama host tetap eksplisit serta peringatan driver tidak muncul.

## Alur penggunaan

1. Admin mengisi **Pengaturan lembaga**, membuat **Program**, **Paket**, dan **Rekening**.
2. Dari dashboard **Mulai dari sini**, daftarkan pengajar, santri, dan wali. Form pendaftaran default membuat akun login dan profil sekaligus; gunakan opsi akun lama jika akun sudah tersedia. Password sementara tetap wajib diganti saat pertama masuk.
3. Saat mendaftarkan santri, pilih pengajar/wali yang sudah ada bila diperlukan. Dari profil santri, lanjutkan ke daftar wali baru, penugasan, jadwal atau tagihan dengan santri terpilih. Hubungan tambahan tetap tersedia di **Hubungan & penugasan**. Untuk kelas, atur **Anggota kelas** dan **Pengajar kelas**.
4. Buat jadwal dengan peserta, periode, hari mingguan, waktu WIB, serta tautan Google Meet/Zoom/Teams. Hari libur dilewati saat generate. Pertemuan tersimpan sebagai occurrence terpisah.
5. Pengajar membuka **Jadwal mengaji → Isi jurnal**, memilih peserta pertemuan, lalu mengisi absensi, bacaan, penilaian, latihan, dan target dalam satu formulir. Catatan draft belum terlihat oleh santri/wali.
6. Buat **Evaluasi** draft; publikasikan agar santri/wali dapat melihat. Buat **Rapor** dari evaluasi. PDF terbit memakai snapshot dan tidak ikut berubah setelah jurnal/evaluasi diedit.
7. Admin/bendahara membuat **Tagihan SPP** individual atau bulanan. Santri/wali membuka **Tagihan SPP → Konfirmasi bayar**; bendahara memverifikasi setelah mengecek penerimaan dana. Konfirmasi sendiri tidak mengubah saldo tagihan.
8. Pengguna menyimpan persetujuan WhatsApp melalui **Profil saya**. Admin mengaktifkan template yang telah disetujui Meta. Cron menghasilkan antrean dan memprosesnya.

Jadwal menyediakan tampilan **Mingguan**, kalender tanggal, dan daftar. **Ubah pola** mengganti hanya pertemuan terjadwal mulai tanggal efektif (paling cepat besok); histori sebelumnya dipertahankan. Jurnal dapat diedit dengan skor dan absensi sebelumnya terisi. Filter tanggal serta pengajar/program/kelas pada modul akademik juga diterapkan saat export. Admin dapat melihat hasil cron di **Log otomatisasi**.

## Import santri

Gunakan **Data santri → Import CSV / Excel**. Header wajib: `name,username,temporary_password,gender,start_date,level,monthly_fee`. Kolom opsional: `email,guardian_name,whatsapp,end_date`. Format tanggal `YYYY-MM-DD`, gender `LAKI_LAKI` / `PEREMPUAN`, nominal Rupiah tanpa tanda ribuan, password sementara minimal 12 karakter. Pengguna wajib menggantinya saat masuk.

Maksimal 100 baris; CSV 512 KB atau Excel `.xlsx` 2 MB, satu worksheet, tanpa formula/hyperlink/macro. Sel Excel tanggal juga diterima. Seluruh import dibatalkan jika salah satu akun duplikat atau tidak valid. File import berisi password sementara: simpan dan distribusikan melalui kanal lembaga yang aman, lalu hapus salinannya sesuai kebijakan.

## Struktur folder

```text
src/
  app/                  App Router, landing, login, dashboard, API routes
  components/           UI responsif, formulir, tabel, grafik, PDF
    ui/                 Primitif shadcn-compatible berbasis Radix
  db/                   Drizzle schema dan pool PostgreSQL
  lib/                  Autentikasi, otorisasi, validasi, metadata modul
  services/             Akademik, keuangan, notifikasi, statistik, katalog
drizzle/                Migration SQL versioned dan snapshot Drizzle
scripts/                Migration, bootstrap, seed, harness integrasi PostgreSQL
tests/unit/             Aturan bisnis murni dan keamanan input
tests/e2e/              Playwright terhadap production server
public/                 PWA manifest assets, ikon, offline fallback, service worker
docs/                   ERD, deployment, WhatsApp, keamanan, status dan batasan
PLAN.md                 Checklist implementasi dan hasil verifikasi
```

## Pengujian

```powershell
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run build
npx playwright install chromium
npm run test:e2e
```

Integration harness menjalankan PostgreSQL sungguhan yang terisolasi di port 55432, menerapkan migration, dan membuat fixture dengan password acak. `test:e2e` menjalankan harness tersebut, lalu production server di port 3100 dan Playwright. Build terlebih dahulu. Kredensial fixture hanya diteruskan melalui environment proses. Server pengujian ditutup setelah selesai. Database uji disimpan di `.local/` yang diabaikan Git.

`npm run db:generate` membuat migration baru setelah perubahan schema. Jangan gunakan `drizzle-kit push` atau reset pada production.

## Konfigurasi

Daftar lengkap ada di [.env.example](.env.example).

| Variabel                        | Fungsi                                                                             |
| ------------------------------- | ---------------------------------------------------------------------------------- |
| `DATABASE_URL`                  | Koneksi runtime Neon pooled PostgreSQL, termasuk TLS sesuai connection string Neon |
| `DATABASE_URL_UNPOOLED`         | Koneksi Neon direct/unpooled untuk migration                                       |
| `DIRECT_DATABASE_URL`           | Alias unpooled lama; fallback terakhir ke DATABASE_URL                             |
| `AUTH_SECRET`                   | HMAC untuk hash sesi opaque dan kunci rate limit; minimal 32 karakter              |
| `NEXT_PUBLIC_APP_URL`           | Origin aplikasi yang tepat, tanpa path; wajib untuk pemeriksaan CSRF               |
| `CRON_SECRET`                   | Bearer secret cron, minimal 32 karakter                                            |
| `WHATSAPP_ENABLED`              | `false` sampai integrasi siap                                                      |
| `WHATSAPP_API_VERSION`          | Versi Graph API yang didukung akun Meta, misalnya bentuk `vNN.0`                   |
| `WHATSAPP_ACCESS_TOKEN`         | System-user access token Meta, hanya server                                        |
| `WHATSAPP_PHONE_NUMBER_ID`      | ID nomor pengirim Meta                                                             |
| `WHATSAPP_BUSINESS_ACCOUNT_ID`  | Identitas WABA untuk konfigurasi operasional Meta                                  |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | Token verifikasi subscription webhook                                              |
| `WHATSAPP_APP_SECRET`           | App secret untuk signature webhook                                                 |
| `ADMIN_*`                       | Bootstrap CLI saja; tidak diperlukan runtime                                       |
| `SEED_DEVELOPMENT`              | Gate seed development eksplisit                                                    |

## Dokumentasi operasional

- [ERD dan arsitektur database](docs/ERD.md)
- [Deployment Vercel + Neon](docs/DEPLOYMENT.md)
- [Konfigurasi WhatsApp](docs/WHATSAPP.md)
- [Keamanan, backup, dan pemulihan](docs/SECURITY.md)
- [Cakupan, hasil uji, dan keterbatasan](docs/STATUS.md)
- [Identitas visual dan design system](DESIGN.md)
- [Alat bantu audit dan desain UI/UX](docs/UIUX-TOOLS.md)
- [Aturan pengembangan antarmuka](AGENTS.md)
- [Audit redesign, daftar file, dan hasil QA](docs/REDESIGN-QA.md)

Tidak ada deployment eksternal atau pengiriman WhatsApp riil yang dilakukan tanpa konfigurasi akun. Baca STATUS sebelum penggunaan operasional; implementasi inti tidak sama dengan penyelesaian seluruh butir master prompt.

# Ngaji_Connect
