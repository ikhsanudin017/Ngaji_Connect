# Deployment Vercel dan Neon

## Persiapan

1. Buat repository GitHub dan push source, lockfile, serta migration. Jangan commit `.env`, `.local`, atau hasil uji berisi fixture.
2. Import repository melalui Vercel, framework Next.js, Node.js 22. Build command `npm run build`. Build tidak menjalankan seed/migration.
3. Buat Neon project melalui Vercel Marketplace atau Neon Console. Pisahkan development, preview, dan production menggunakan database/branch berbeda. Jangan menghubungkan preview ke data pribadi production.
4. Isi environment menurut `.env.example`. Gunakan connection string pooled Neon untuk `DATABASE_URL` dan direct/unpooled untuk `DIRECT_DATABASE_URL`. Pertahankan parameter TLS dari Neon.
5. Tetapkan `NEXT_PUBLIC_APP_URL` ke origin deployment yang benar, misalnya `https://ngaji.lembaga.id`. Login dan mutasi akan ditolak apabila origin browser berbeda. Preview membutuhkan origin preview sendiri.
6. Dari lingkungan tepercaya dengan environment production, jalankan `npm ci` dan `npm run db:migrate`. Buat backup sebelum perubahan schema pada database berisi data.
7. Jalankan `npm run db:admin` sekali dengan ADMIN_NAME/USERNAME/PASSWORD dari secret manager. Hapus ADMIN_PASSWORD sesudahnya. Jangan menjalankan seed dummy/reset pada production.
8. Deploy. Masuk sebagai admin, ubah password sementara, lalu isi identitas, program, paket, dan rekening.
9. Konfigurasi WhatsApp dan template sesuai [WHATSAPP.md](WHATSAPP.md). Biarkan `WHATSAPP_ENABLED=false` sampai smoke test provider berhasil.
10. Pastikan `CRON_SECRET` tersedia pada production dan dashboard Vercel menampilkan cron yang diharapkan.

## Cron dan zona waktu

`vercel.json` menyediakan dua job harian, sesuai baseline deployment:

| Endpoint                  | UTC   | WIB   | Tugas                                                                                        |
| ------------------------- | ----- | ----- | -------------------------------------------------------------------------------------------- |
| `/api/cron/daily`         | 00:00 | 07:00 | Invoice bulan aktif, jatuh tempo, enqueue pengingat, hapus sesi/kunci rate limit kedaluwarsa |
| `/api/cron/notifications` | 00:15 | 07:15 | Proses maksimal 4 pesan per invocation                                                       |

Konfigurasi ini adalah baseline, **bukan throughput yang memadai untuk lembaga besar**. Pada paket Vercel yang mendukung frekuensi lebih tinggi, ganti cron notifikasi menjadi `*/5 * * * *` (setiap 5 menit). Uji kesesuaian kuota cron, durasi function, dan Meta rate limits pada paket Anda. Jangan mengandalkan proses background atau setInterval.

Pengingat jadwal saat ini bersifat hari yang sama, bukan tepat 30/60 menit sebelum mulai. Penambahan filter jendela waktu dan enqueue lebih sering tercatat sebagai backlog.

Endpoint mengharapkan `Authorization: Bearer <CRON_SECRET>`. Vercel mengirim header ini untuk job terkonfigurasi. Jangan meletakkan secret di query URL. Setiap proses mencatat hasil pada `automation_runs`; invoice dan queue dideduplikasi database.

## Smoke test production

- Landing tersedia tanpa membocorkan identitas santri.
- Login admin, perubahan password, logout, cookie HttpOnly/Secure, dan expiry berfungsi di HTTPS.
- Buat satu set akun uji admin/pengajar/santri/wali/bendahara, tautkan hanya relasi yang diperlukan.
- Pastikan santri dan wali lain gagal membuka API/export/PDF milik peserta uji.
- Buat jadwal, uji bentrok, isi jurnal, terbitkan evaluasi dan rapor.
- Buat invoice, konfirmasi parsial, verifikasi, lunasi; pastikan saldo dan kuitansi benar.
- Jalankan kedua cron dengan autentikasi yang benar; pastikan request tanpa secret mendapat 401.
- Uji WhatsApp dengan penerima yang sudah memberi persetujuan, webhook signature, dan log delivery.
- Uji PWA Android/iOS, kondisi offline, dan tidak adanya respons pribadi di Cache Storage.
- Uji backup dan restore pada Neon branch terpisah sebelum menerima data nyata.

Koneksi Neon production, deploy Vercel, custom domain, email/SMS pemulihan, serta pengiriman Meta riil belum dapat dinyatakan berhasil hanya dari build lokal.
