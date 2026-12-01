# Status implementasi dan keterbatasan

Pembaruan 1 Desember 2026. Implementasi inti sudah terhubung ke Neon dan live di https://ngajiconnect.vercel.app. Smoke test production telah lulus. **Belum seluruh butir master prompt terpenuhi**; WhatsApp riil dan pemeriksaan operasional lanjutan belum selesai.

## Sudah diimplementasikan

| Area            | Perilaku yang tersedia                                                                                                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fondasi         | Next.js App Router, React, TypeScript strict, Tailwind, Radix/shadcn-style primitives, Lucide, font lokal Plus Jakarta Sans dan Noto Naskh Arabic                                            |
| Database        | 33 tabel PostgreSQL, Drizzle, SQL migration, FK/unique/check/index, transaksi dan audit                                                                                                      |
| Autentikasi     | Username/email, bcrypt, sesi opaque database, remember me, logout, reset admin, wajib ganti password sementara, aktivasi akun, rate limit, CSRF                                              |
| Otorisasi       | Lima role; scope santri/wali/pengajar di query server; bendahara tidak melihat akademik; pengajar tidak melihat keuangan; export/PDF terproteksi                                             |
| Master data     | CRUD profil, akun, program/paket, kelas, relasi wali/guru/anggota kelas; arsip santri; pencarian, pagination, import CSV transaksional                                                       |
| Jadwal          | Privat/kelompok, hari mingguan, libur, periode program, actual calendar occurrence, bentrok concurrent, reschedule/batal/selesai, daftar dan date-picker bulanan, tombol meeting             |
| Akademik        | Absensi seluruh peserta dalam satu formulir; jurnal plus absensi individual; field Iqra/Quran/Tahfidz; tujuh indikator opsional; batas bacaan; tugas; evaluasi draft/published               |
| Dashboard       | Statistik scoped periode, kehadiran, grafik nilai santri/wali, grafik penerimaan bendahara, jadwal terdekat, catatan/target/latihan terbaru, child switcher, pending absensi/jurnal pengajar |
| Rapor           | Draft, preview PDF A4, publikasi snapshot terkunci, unduh/cetak melalui PDF viewer, tautan WhatsApp ke portal terautentikasi                                                                 |
| Keuangan        | SPP individual; generate bulanan idempotent; potongan/beasiswa; konfirmasi pembayaran; verifikasi, parsial/lunas, pembatalan tanpa pembayaran, kuitansi PDF; rekening yang diaudit           |
| Export          | CSV, Excel, PDF dari modul yang diizinkan, formula-injection protection, maksimum 5.000 baris                                                                                                |
| WhatsApp        | Provider resmi modular, consent, normalisasi E.164, queue database, idempotensi, bounded retry, webhook signature, status delivery, pemeriksaan invoice dan relasi wali sebelum kirim        |
| Fallback manual | Preview tagihan dan wa.me penerima dengan consent; tidak menandai pesan terkirim hanya karena WhatsApp dibuka                                                                                |
| Automasi        | Dua route cron dengan secret, generate tagihan, tandai tunggakan, enqueue pengingat, proses queue, log keberhasilan/kegagalan                                                                |
| PWA             | Manifest, PNG icons/maskable, service worker safe-list public assets, offline fallback, panduan install; tidak menyimpan halaman/API privat                                                  |
| Dokumentasi     | Setup, bootstrap, deployment, konfigurasi WhatsApp, ERD, keamanan, backup/restore, dan backlog                                                                                               |

Penambahan sesi lanjutan: import XLSX dengan pemeriksaan arsip, edit akun tanpa mengganti role, editor jurnal terisi skor sebelumnya, filter tanggal dan pengajar/program/kelas, revisi pola jadwal mendatang yang transaksional, agenda mingguan responsif, jumlah pertemuan dan diagram indikator di PDF, serta log otomatisasi admin. Generator tagihan bulanan diserialisasi per periode; penguncian invoice/pembayaran memakai urutan yang konsisten.

## Verifikasi

Hasil final 1 Desember 2026, disinkronkan dengan [PLAN.md](../PLAN.md).

- Unit: **26 lulus** untuk aturan kalender, uang, tanggal, E.164, URL meeting, export sanitization, webhook signature, serta parsing CSV/XLSX dan penolakan ukuran arsip palsu.
- Integrasi: **29 lulus** pada PostgreSQL sungguhan terisolasi, termasuk bootstrap admin CLI, migration, ownership, transaksi akademik/keuangan, concurrent schedules/payments/queue, revisi pola, edit skor, filter, dan pencabutan hubungan wali.
- Browser: **16 lulus** di Playwright Chromium untuk landing/PWA, login/logout lima role, IDOR export, PDF/Excel nyata, batas role, CSRF/CRUD, mobile, screenshot, reset/first-login/password change, editor jurnal/pola, import Excel transaksional, dan agenda mingguan.
- Typecheck, lint, dan production build lulus. Audit dependensi production melaporkan 0 vulnerabilities. CI remote tersedia di GitHub Actions; gunakan status run terbaru untuk perubahan berikutnya.
- Fixture hanya hidup pada database pengujian dan tidak digunakan oleh aplikasi production.

## Belum lengkap dibanding master prompt

1. **Provider dan operasional riil:** Neon production, deployment Vercel, serta pemanggilan cron terautentikasi telah diuji. Eksekusi jadwal cron pada hari berikutnya, Meta template approval, dan delivery WhatsApp riil masih perlu verifikasi.
2. **Berkas pribadi:** Foto profil dan upload bukti transfer belum tersedia. Konfirmasi pembayaran memakai nominal, waktu, metode, referensi, dan catatan. Tambahkan private object storage, pemeriksaan MIME/ukuran, signed access, dan audit sebelum mengaktifkan upload.
3. **Import lanjutan:** CSV dan XLSX berfungsi dengan header tetap. Mapping kolom interaktif dan import profil/relasi dari banyak worksheet belum tersedia.
4. **Kalender lanjutan:** Agenda mingguan berbentuk kolom hari, kalender bulanan, revisi recurring rule mendatang, dan reschedule individual tersedia. Belum ada time-grid per jam, drag-and-drop, atau reminder tepat 30/60 menit sebelum pelajaran.
5. **Dashboard lanjutan:** Belum seluruh grafik pertumbuhan santri, komparasi bulanan, daftar santri butuh perhatian, dan rekap beban/aktivitas guru tersedia. Beberapa kebutuhan sudah dapat dilihat melalui tabel/filter, bukan widget khusus.
6. **Laporan khusus:** Pencarian, status, pagination, scope santri dan rentang tanggal tersedia. Pengajar/program/kelas dapat digabung pada jadwal/absensi/jurnal; evaluasi/rapor/tugas memfilter pengajar. Rekap khusus keuangan berdasarkan kelas historis belum tersedia.
7. **Rapor visual:** PDF berisi identitas, jumlah pertemuan, absensi, diagram indikator nilai, batas bacaan, hafalan, evaluasi, target, dan penanggung jawab. Logo dan font Arab pada generator PDF belum diselesaikan. Teks Arab UI memakai font lokal; render Arab PDF belum tervalidasi.
8. **Timeline jurnal:** Editor dengan skor/absensi sebelumnya tersedia. Timeline visual terpisah belum ada; jurnal dapat ditelusuri melalui tabel dan rentang tanggal.
9. **SPP lanjutan:** Diskon/beasiswa individual tersedia saat membuat tagihan. Belum ada revisi nominal invoice terbit, prorata, pembatalan/refund transaksi terverifikasi, serta bulk discount wizard.
10. **Template lengkap:** Body template otomatis menggunakan parameter terbatas yang didokumentasikan di WHATSAPP. Preview manual invoice sudah menyertakan nama lembaga, nama santri, rincian tagihan, rekening, dan portal.
11. **Throughput dan operasional:** Default cron harian memproses hanya 4 pesan per invocation. Perlu frekuensi lebih tinggi pada paket yang mendukung dan prosedur rekonsiliasi UNKNOWN sebelum penggunaan skala besar. Log queue dan automation_runs dapat dilihat admin; UI rekonsiliasi provider belum ada.
12. **Retensi dan pemulihan:** Konfigurasi retensi tersimpan; purge akademik/keuangan belum otomatis. Backup/restore provider, load test, pentest independen, Safari/iOS dan instalasi PWA perangkat nyata belum diuji.

## Urutan lanjutan yang disarankan

1. Isi pengaturan lembaga di deployment aktif; siapkan database/branch development terpisah untuk pengembangan berikutnya dan sepakati kontrol operasional lembaga.
2. Prioritaskan widget statistik lanjutan, timeline akademik, rapor berlogo/font Arab, dan reminder sebelum pelajaran.
3. Tambahkan private storage jika bukti transfer/foto memang diperlukan.
4. Uji template Meta, naikkan throughput cron, tambah monitoring dan rekonsiliasi job UNKNOWN.
5. Lakukan restore drill, smoke test staging/production, akses lintas role, dan uji perangkat fisik.
