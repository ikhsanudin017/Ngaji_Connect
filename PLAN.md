# NgajiConnect — rencana dan status

Target: Next.js App Router, PostgreSQL/Neon, Drizzle, Vercel. Data riil, tanpa fallback dummy. UI Bahasa Indonesia, bisnis Asia/Jakarta.

## Fase

- [x] 1. Fondasi: konfigurasi, design system, 33 tabel dan migration, autentikasi sesi opaque, RBAC/ownership.
- [x] 2. Master inti: pengguna, santri, pengajar, orang tua, relasi eksplisit, program/paket/kelas, import CSV/Excel transaksional.
- [x] 3. Akademik inti: recurrence/occurrence, deteksi bentrok, revisi pola mendatang, agenda mingguan, absensi, jurnal dengan edit skor sebelumnya, target, evaluasi.
- [x] 4. Laporan inti: dashboard database, filter tanggal/pengajar/program/kelas, rapor snapshot, indikator visual PDF, CSV/Excel.
- [x] 5. Keuangan inti: invoice bulanan idempotent dengan lock per periode, konfirmasi/verifikasi, pembayaran parsial, rekening, kuitansi.
- [x] 6. Kode otomatisasi: provider WhatsApp resmi, consent, queue, webhook signature, cron terproteksi, log otomatisasi.
- [ ] 6b. Verifikasi eksternal: template Meta disetujui dan pesan riil beserta webhook delivery (membutuhkan konfigurasi akun).
- [x] 7. Kualitas lokal: PWA safe-list, test unit/integrasi/browser, lint, TypeScript, production build, dokumentasi deployment.
- [ ] 7b. Operasional production: Neon/Vercel, smoke test deployment, restore drill, perangkat fisik, load test dan audit independen.

Pembaruan deployment 1 Desember 2026: Neon sudah dimigrasikan, Vercel production **Ready** di https://ngajiconnect.vercel.app, GitHub terhubung, admin awal dibuat, dan smoke test production lulus. Item 7b tetap terbuka untuk restore drill, perangkat fisik, load test, dan audit independen. Bootstrap CLI telah diperbaiki untuk parameter UUID/text pada audit; regresi integrasi kini **29 lulus**.

Checkbox fase inti mencatat alur yang sudah diimplementasikan, bukan klaim seluruh butir master prompt selesai. Fitur lanjutan yang tersisa tercantum di [docs/STATUS.md](docs/STATUS.md).

## Prinsip implementasi

- Semua akses data privat diverifikasi server; guru tidak mengakses keuangan.
- Akun hanya dibuat admin; reset oleh admin; password sementara wajib diganti.
- Uang integer Rupiah; transaksi dan constraint PostgreSQL melindungi konkurensi.
- Tidak ada seed otomatis saat build; bootstrap admin eksplisit tanpa password bawaan.
- Integrasi eksternal dinyatakan belum teruji sampai kredensial dan smoke test tersedia.

## Verifikasi

Pembaruan final 1 Desember 2026:

| Pemeriksaan                                 | Hasil                                                                                                                                   |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                                  | **26 lulus**, termasuk parsing CSV/XLSX, arsip dengan ukuran palsu, tanggal/waktu, uang, dan signature webhook                          |
| PostgreSQL integration harness              | **29 lulus**, termasuk bootstrap admin dan perlindungan bootstrap ulang                                                                 |
| Playwright Chromium production server       | **16 lulus**, termasuk lima role, ownership, CSRF, CRUD, edit jurnal/pola, import Excel atomik, PDF, PWA assets, mobile, reset password |
| `npm run lint`                              | Lulus tanpa error/warning ESLint                                                                                                        |
| `npm run typecheck` / TypeScript saat build | Lulus                                                                                                                                   |
| `npm run build`                             | Lulus, termasuk route agenda mingguan dan API pola jadwal                                                                               |
| `npm audit --omit=dev`                      | 0 vulnerabilities yang dilaporkan                                                                                                       |

Screenshot pengujian lokal berada di `test-results/`; screenshot dan ringkasan verifikasi production berada di `.local/` (semuanya diabaikan Git). Dashboard dan agenda mobile telah ditinjau visual. Server pengujian dan PostgreSQL telah dihentikan dengan normal. CI remote tersedia di GitHub Actions; status run terbaru menjadi acuan untuk commit berikutnya. Lockfile telah diselaraskan dengan npm 10 bawaan Node.js 22 di runner Linux tanpa mengubah versi dependency. Unit runner mengeluarkan peringatan kompatibilitas loader konfigurasi Vitest untuk versi Vite mendatang; hasil test tetap lulus.

## Kelanjutan sesi

- Sumber utama: `src/app`, `src/components`, `src/services`, `src/lib`, `src/db/schema.ts`.
- Migration: `drizzle/0000_classy_black_crow.sql`; harness: `scripts/integration.ts`; unit/browser: `tests/`.
- `.env` lokal dan environment production Vercel sudah dikonfigurasi; keduanya tidak masuk Git. Password admin awal hanya ada di `.local/admin-bootstrap.json`. Tidak ada pesan WhatsApp riil. Fixture pengujian tetap terisolasi di `.local/`.
- Jangan mengulang inisialisasi. Gunakan README untuk setup; backlog terperinci di STATUS; ERD dan panduan deployment tersedia di `docs/`.
