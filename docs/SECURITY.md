# Keamanan, backup, dan retensi

## Kontrol yang diterapkan

- Password bcrypt cost 12; panjang 12–72 byte. Bootstrap tidak membuat password tetap.
- Sesi opaque acak 256 bit; hanya HMAC token yang tersimpan di PostgreSQL. Cookie HttpOnly, SameSite=Lax, Secure pada production; sesi 8 jam atau 30 hari dengan Ingat saya.
- Password sementara wajib diganti. Ganti/reset password dan penonaktifan akun menghapus semua sesi terkait.
- Pemeriksaan actor, role, ownership, dan draft/publication di server pada baca, mutasi, export, dan PDF. Wali dihubungkan eksplisit; tidak ditentukan dari nama/nomor telepon.
- Rate limit database untuk login dan mutasi sensitif, tidak hanya memori process serverless.
- Mutasi hanya menerima Origin yang sama dengan NEXT_PUBLIC_APP_URL. Cron dan webhook memakai autentikasi tersendiri.
- Zod memvalidasi input. SQL diparameterisasi, identifier tabel/kolom dari registry tetap. React melakukan escaping teks. Tidak ada HTML buatan pengguna yang dirender.
- CSP, frame-ancestors none, nosniff, Referrer-Policy, Permissions-Policy, dan HSTS production. CSP script inline mengikuti kebutuhan Next.js; migrasi ke nonce CSP per request adalah hardening lanjutan.
- Tautan meeting dibatasi ke HTTPS Google Meet, Zoom, Teams; hostname diperiksa dengan batas domain.
- Uang integer, constraint SQL, advisory lock jadwal, row lock invoice, idempotency keys, dan audit aksi bisnis.
- PDF disusun sesuai hak akses saat diminta dan tidak ditulis ke filesystem publik. Snapshot rapor tidak berubah setelah terbit.
- Service worker hanya menyimpan offline page dan ikon; data API, HTML pribadi, PDF, dan Next.js data tetap network-only. Logout mengakhiri sesi dan memuat dokumen baru untuk membersihkan state React.
- Export CSV/Excel menangani formula injection. Import maksimal 100 baris, CSV 512 KB atau XLSX 2 MB. Arsip XLSX dibatasi 200 entry/20 MB hasil dekompresi; enkripsi, macro, path traversal, formula/hyperlink/rich text, dan worksheet berlebih ditolak. Semua baris divalidasi sebelum transaksi; batch rollback jika gagal.
- Tidak ada upload bukti pembayaran/foto pada implementasi ini. Karena itu tidak ada upload filesystem Vercel atau object publik yang membocorkan bukti; opsi tersebut harus ditambahkan dengan private storage dan akses terotorisasi.

## Operasional

Gunakan HTTPS, secret manager, dan akses database minimum. Pisahkan branch preview dari production. Audit perubahan rekening dan hubungan wali. Jangan menambahkan analytics yang merekam data santri, query URL privat, password, token, atau payload formulir.

`retention_days` adalah konfigurasi kebijakan; belum ada penghapusan otomatis catatan akademik, invoice, snapshot, dan audit. Sesi kedaluwarsa dan key rate-limit lama dibersihkan cron. Tetapkan kebijakan retensi lembaga dan persetujuan wali sebelum penggunaan operasional; jangan menghapus riwayat keuangan secara massal tanpa prosedur terdokumentasi.

## Backup dan restore

1. Aktifkan restore window / backup Neon sesuai paket. Pantau bahwa backup benar-benar terbentuk.
2. Sebelum migration, buat backup atau Neon branch pemulihan. Simpan logical backup terenkripsi jika kebijakan lembaga membutuhkan salinan di luar provider.
3. Gunakan `pg_dump --format=custom` dengan kredensial melalui environment/secret store, bukan argumen yang dapat tercatat. Jangan simpan dump di repository.
4. Uji restore ke database kosong yang terpisah (`pg_restore`), bukan menimpa database aktif. Terapkan migration yang sesuai versi aplikasi.
5. Verifikasi jumlah santri, invoice, pembayaran terverifikasi, snapshot rapor, foreign keys, serta login dan scope antar-role.
6. Ganti connection string aplikasi setelah validasi dan persetujuan operator. Cabut sesi serta token yang mungkin terpapar saat insiden.
7. Catat waktu pemulihan, hasil uji, dan pemilik proses. Backup yang belum diuji restore tidak dianggap tervalidasi.

## Batas verifikasi

Automated tests menguji perilaku utama dan beberapa kondisi concurrent. Ini tidak menggantikan pentest, audit independen, uji beban, atau pemeriksaan kepatuhan privasi yang sesuai lembaga. Hindari klaim seluruh sistem siap operasional sebelum smoke test provider dan pemeriksaan backlog.
