# Audit redesign NgajiConnect — 1 Desember 2026

## Hasil perubahan

Identitas cyan dipertahankan, dengan latar netral dan teks ink yang lebih kontras. Dashboard ditata sebagai ruang kerja: ringkasan angka dalam satu strip, agenda dan catatan belajar pada kolom utama, grafik dan akses cepat pada kolom pendamping. Banner dekoratif, bintang, lingkaran latar, ikon statistik dan kumpulan kartu berulang dihapus.

Halaman publik menggunakan komposisi editorial, indeks program dan panduan belajar. Halaman internal memakai teks yang menjelaskan fungsi, tabel dengan hierarki yang jelas, ekspor yang lebih tenang, formulir berkelompok, serta pengaturan/profil dengan deskripsi di samping isian. Absensi menjadi daftar peserta dengan separator.

Navigasi ponsel mempunyai penguncian scroll, fokus di dalam drawer, Escape, pengembalian fokus dan `inert` ketika tertutup. Kontrol formulir ponsel memakai teks 16px dan filter mempunyai lebar minimum yang menjaga tanggal tetap terbaca. Tabel lebar dapat digulir di dalam region yang bisa difokuskan dengan keyboard.

## Verifikasi

| Pemeriksaan | Hasil |
| --- | --- |
| ESLint | Lulus |
| TypeScript | Lulus |
| Production build | Lulus |
| Unit test | 26 lulus |
| Integrasi PostgreSQL terisolasi | 29 lulus |
| Playwright Chromium | 16 pengujian fungsional + 7 pengujian audit visual |
| Lebar viewport | 1920, 1440, 1024, 768, 390, 360px |
| Cakupan screenshot | 276 gambar: seluruh modul admin, halaman publik/akun, lima dashboard peran, profil/detail santri, pengaturan, kalender, formulir santri/jurnal/absensi, grafik serta feedback |
| Overflow halaman dan error JavaScript | Diperiksa otomatis pada seluruh halaman dalam matriks |
| Navigasi keyboard | Drawer menahan fokus, Escape menutup, fokus kembali ke pemicu; dialog memakai Radix |
| Reduced motion | Skeleton berhenti beranimasi; chart tanpa animasi; transisi dinonaktifkan |
| Kontras token utama | Teks sekunder 5,57:1 pada putih; teal 5,88:1; garis kontrol 3,25:1 |

Screenshot tersimpan di `.local/visual/<lebar>/` dan sengaja tidak masuk Git. Data pada screenshot berasal dari fixture database lokal, bukan data produksi atau statistik yang ditambahkan ke aplikasi. Pemeriksaan visual manual mencakup landing, dashboard admin/santri, tabel, pengaturan, profil, agenda mingguan, kalender, grafik dan formulir panjang pada ukuran yang relevan.

Iterasi dari hasil pemeriksaan: menghilangkan ruang kosong di bawah grafik ketika agenda panjang; memperbaiki susunan kolom dashboard; menyederhanakan tombol masuk pada header ponsel; memperbesar teks isian ponsel dan lebar minimum filter; menguatkan kontras batas kontrol. Capture dialog memakai viewport agar hasil menggambarkan overlay yang benar saat halaman di belakangnya sudah digulir.

Build pengujian dijalankan dengan `NEXT_PUBLIC_APP_URL=http://localhost:3100` pada environment proses. Percobaan awal memakai alamat build lokal berbeda dan ditolak oleh CSRF; diperbaiki pada proses build pengujian tanpa melonggarkan proteksi atau mengubah `.env`. Lihat `DESIGN.md` untuk perintah pengulangan audit.

## File yang diubah

| File | Perubahan |
| --- | --- |
| `src/app/globals.css` | Tokens, tipografi, layout, komponen, seluruh breakpoint dan state |
| `src/app/page.tsx` | Komposisi dan isi halaman publik |
| `src/app/login/page.tsx` | Tampilan masuk dan teks pengantar |
| `src/app/dashboard/profil/page.tsx` | Grup preferensi, keamanan dan instalasi |
| `src/components/app-shell.tsx` | Sidebar, header, drawer dan akses keyboard |
| `src/components/dashboard.tsx` | Hierarki dashboard, agenda/catatan, statistik dan chart |
| `src/components/module-page.tsx` | Ekspor, region tabel dan keterbacaan metadata |
| `src/components/settings-form.tsx` | Pengelompokan identitas, kontak dan kebijakan |
| `src/components/attendance-form.tsx` | Daftar absensi dan loading/empty feedback |
| `src/components/auth-form.tsx` | Hierarki form login dan copy |
| `src/components/brand.tsx` | Penggunaan brand mark dan tagline |
| `src/components/weekly-schedule.tsx` | Keterbacaan agenda dan informasi sesi |
| `src/components/reminder-preview.tsx` | Preview pesan dan feedback error |
| `src/components/pdf.tsx` | Penyelarasan palet dokumen |
| `src/lib/modules.ts` | Deskripsi modul; permissions dan field tetap |
| `public/offline.html` | Tampilan offline yang konsisten |
| `public/sw.js` | Versi cache aset publik untuk memperbarui halaman offline |
| `tests/e2e/visual.spec.ts` | Audit visual opt-in dan regresi responsive/fokus |
| `AGENTS.md` | Instruksi pengembangan berikutnya |
| `DESIGN.md` | Pedoman desain, tokens dan QA |
| `README.md` | Tautan dokumentasi desain |
| `docs/REDESIGN-QA.md` | Laporan ini |

## Batas verifikasi

Pengujian browser dilakukan pada Chromium desktop dengan emulasi viewport, bukan perangkat Android/iPhone fisik. Safari, Firefox, pembaca layar dan seluruh kombinasi data produksi belum diuji secara manual. Pemeriksaan ini bukan sertifikasi aksesibilitas menyeluruh.

Skema database, layanan bisnis, endpoint, roles, konfigurasi Neon dan environment produksi tidak diubah. Tidak ada dependency aplikasi baru. Tidak ada data uji yang dimasukkan ke Neon. Integrasi WhatsApp mengikuti konfigurasi sebelumnya.
