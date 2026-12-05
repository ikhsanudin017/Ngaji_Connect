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

## Pembaruan tema — 2 Desember 2026

Tema Modern Islamic Minimalist memakai satu motif vektor geometri di tepi hero, panel ayat, pengantar pendaftaran, login, sidebar, halaman bantuan akun, dan fallback offline. Area tabel, formulir, serta isi dashboard tetap polos agar informasi mudah dibaca. Aksi utama ruang kerja memakai ink gelap; biru terang tetap menjadi penanda identitas dan fokus. Footer publik dirapikan menjadi baris identitas dan navigasi yang ringkas, termasuk pada ponsel. Logo unggahan dipakai sebagai fallback merek aplikasi.

Verifikasi setelah perubahan: ESLint, TypeScript, 26 unit test, production build, 29 pemeriksaan integrasi PostgreSQL terisolasi, dan 31 Playwright test lulus. Audit visual mencakup 1920, 1440, 1024, 768, 430, 390, 360, dan 320px. Screenshot landing, pendaftaran, login, dashboard admin, dan halaman offline diperiksa manual pada ukuran desktop dan ponsel. Batas login hanya direset oleh suite visual terhadap database uji pada host lokal; proteksi login aplikasi tidak diubah. Tidak ada push atau deployment pada pembaruan ini.

## Audit kenyamanan HP

Form pendaftaran diperiksa kembali pada 390 dan 320px. Teks input dan pilihan menjadi minimal 16px pada viewport ponsel agar fokus input tidak memicu zoom di Safari iPhone. Keterangan opsional tampil sebaris dengan label, dan tombol kirim memenuhi lebar form pada layar sempit. Aksi yang sering disentuh di ruang kerja—navigasi bawah, tautan gabung agenda, tautan bagian, tombol kecil, dan pagination—memiliki area sentuh minimal 44px pada viewport mobile.

Pemeriksaan browser memastikan tidak ada overflow dokumen atau konten mobile yang terpotong pada delapan viewport, dan mengukur ukuran input pendaftaran serta target navigasi/agenda. Screenshot manual meliputi pendaftaran, dashboard santri, pengaturan, daftar pendaftar, dialog absensi dan jurnal, agenda mingguan, serta footer pada 320–430px. Setelah pembaruan ini, ESLint, TypeScript, 26 unit test, build, 29 pemeriksaan integrasi terisolasi, dan 31 Playwright test kembali lulus. Pengujian masih memakai emulasi Chromium; perangkat iPhone/Android fisik belum diuji.

## Perbaikan header dan footer ponsel

Header publik dan pendaftaran memakai satu baris pada lebar 767px ke bawah: logo di kiri dan tombol Masuk di kanan. Navigasi desktop disembunyikan pada ponsel; tautan program tetap tersedia di hero. Halaman pendaftaran memakai lebar penuh agar header tidak mengerut ke tengah. Footer menempatkan identitas dan tautan dalam satu baris, lalu hak cipta pada baris pendek di bawahnya. Indikator pengembangan Next.js dinonaktifkan agar tidak menutupi tombol Masuk saat pengembangan lokal.

Verifikasi: ESLint, TypeScript, 26 unit test, production build, 29 pemeriksaan integrasi PostgreSQL terisolasi, dan 33 Playwright test lulus. Audit visual mencakup 1920, 1440, 1024, 768, 617, 430, 390, 360, dan 320px. Screenshot header dan footer publik serta pendaftaran diperiksa manual pada 617, 430, 390, 360, dan 320px. Pengujian memakai emulasi viewport Chromium; belum diuji pada perangkat Android fisik. Tidak ada push atau deployment.

## Audit alat desain dan penyempurnaan antarmuka — 3 Desember 2026

Build Web Apps, UI/UX Pro Max, dan Impeccable dipasang melalui metode resmi yang dijelaskan di [UIUX-TOOLS.md](UIUX-TOOLS.md). Pemeriksaan kompatibilitas memastikan Node 22 dan stack Next.js yang ada tetap digunakan; tidak ada dependensi runtime aplikasi, perubahan skema, atau data contoh yang dikirim ke Neon.

Audit menemukan panduan tujuh langkah admin masih tampil ketika lembaga sudah memiliki santri, aksen garis samping berulang pada beberapa komponen, teks publik yang terlalu panjang, serta checkbox persetujuan yang terpisah dari label pada ponsel. Panduan admin sekarang hanya muncul sebelum data santri pertama; halaman publik memakai judul tanpa label dekoratif, copy lebih singkat, dan tombol utama biru merek dengan teks gelap. Aksen samping diganti dengan batas atau latar yang utuh. Checkbox dan teks persetujuan sejajar pada 320–430px.

Hasil akhir: ESLint, TypeScript/build produksi, 28 unit test, 29 pemeriksaan integrasi PostgreSQL terisolasi, dan 33 pengujian browser lulus. Audit visual final tambahan: 10 pengujian lulus pada 1920, 1440, 1024, 768, 617, 430, 390, 360, dan 320px, termasuk keadaan error/kosong dan reduced motion. Screenshot beranda, pendaftaran, dan dashboard diperiksa langsung pada desktop serta ponsel. Impeccable `detect` menghasilkan nol temuan untuk `src/`, beranda, dan pendaftaran. Hook otomatis Impeccable telah dipasang tetapi tetap mengikuti mekanisme kepercayaan proyek Codex; pemindaian manual telah diverifikasi.

## Data demo dan keadaan modul — 3 Desember 2026

`localhost:3000` sebelumnya menjalankan `next dev` dengan database Neon dari `.env`. Pemeriksaan baca-saja menemukan satu akun, nol profil santri/pengajar, dan tabel `student_applications` belum ada. Migration proyek `0001_magenta_stick.sql` dijalankan untuk membuat tabel pendaftaran; pemeriksaan layanan setelahnya berhasil untuk modul pendaftar, santri, pengajar, dan jadwal. Tidak ada data contoh yang ditulis ke Neon.

Server pengembangan pada port 3000 kemudian diganti sementara dengan `npm run demo -- --port 3000`, memakai PostgreSQL lokal terisolasi di `.local/demo-pg`. Data demo berisi lima santri, dua pengajar, dua wali, tiga program, dua kelas, sepuluh pertemuan, serta contoh absensi, jurnal, tugas, evaluasi, rapor, pendaftaran, tagihan, dan pembayaran. Rekening simulasi dan template WhatsApp tetap nonaktif. Login lima peran, halaman modul admin, dan keseimbangan tagihan/pembayaran diperiksa. Menjalankan `npm run dev` lagi akan memakai Neon dari `.env` dan menampilkan datanya yang masih kosong.

Keadaan kosong pada modul kini menyebut jenis data dan langkah berikutnya; keadaan error menampilkan pemulihan yang ringkas. Permintaan ulang menunjukkan loading dan hasil lama dibersihkan saat gagal. Screenshot keadaan kosong/error pada 390 dan 1440px ditinjau langsung tanpa overflow. Lint, typecheck, 28 unit test, build produksi, 29 pemeriksaan integrasi, dan 33 browser test termasuk audit visual 1920–320px lulus. Pengujian tetap memakai Chromium emulasi, bukan perangkat fisik. Tidak ada push atau deployment.

## Audit mobile menyeluruh — 5 Desember 2026

Audit ulang dilakukan pada 320, 360, 375, 390, 414, 430, 768, 1024, dan 1440px. Suite visual membuka halaman publik dan akun, seluruh modul admin, dashboard lima peran, modul yang dapat diakses tiap peran pada ukuran HP, detail santri, pengaturan, agenda, kalender, dan dialog umum. Pemeriksaan otomatis menolak overflow dokumen, konten mobile yang terpotong, dan error JavaScript. Screenshot sebelum perubahan disimpan di `.local/visual-before/`; hasil akhir ada di `.local/visual/`. Keduanya memakai PostgreSQL uji terisolasi dan tidak masuk Git. Tangkapan 320, 390, 414, 430, 768, 1024, dan 1440px diperiksa langsung, termasuk daftar santri/tagihan, login, pendaftaran, footer, navigasi, dan dialog.

Tabel yang terlalu padat pada 768–1024px diganti daftar rekaman sampai 1199px; setiap kolom, status, dan aksi tetap tersedia. Aksi Lihat, Edit, dan Hapus kini mempunyai teks terlihat dan area sentuh minimal 44px pada daftar. Nominal diratakan kanan dengan angka tabular. Login ponsel memakai pengantar yang lebih ringkas dan judul terpusat; aksi utama dashboard dua kolom pada 360–599px, satu kolom pada 320–359px. Ringkasan menu lanjutan menjadi target sentuh 44px. Pengujian formulir publik juga menemukan persetujuan terkirim sebagai string, sehingga server menolaknya. Payload diperbaiki menjadi boolean; pendaftaran dari browser kini tersimpan dan muncul pada daftar admin.

Playwright MCP dan Chrome DevTools MCP tidak tersedia pada sesi ini. Pengujian memakai Playwright proyek serta skill Impeccable dan UI/UX Pro Max. Simulasi sentuh Android memakai Chromium Pixel 7, sedangkan iPhone memakai WebKit iPhone 13; keduanya menguji pendaftaran, login, navigasi, drawer, dialog pada viewport yang dipendekkan menjadi 480px, lima peran, dan lanskap. WebKit pada HTTP localhost tidak menyimpan cookie `Secure` dari server produksi, jadi harness menyalin sesi uji sebagai cookie non-secure hanya di konteks browser lokal; autentikasi aplikasi dan cookie produksi tidak diubah. Ini bukan pengujian perangkat fisik atau keyboard sistem operasi yang sesungguhnya.

Hasil akhir: 35 pengujian Playwright lulus, termasuk matriks visual sembilan viewport dan dua simulasi perangkat; 29 pemeriksaan integrasi PostgreSQL uji lulus. Impeccable `detect` tidak menemukan temuan pada login 390px, pendaftaran 390px, `module-page.tsx`, dan `globals.css`. ESLint, pemeriksaan tipe, 28 unit test, dan build produksi lulus. Skema, data Neon, API, izin peran, CSRF, serta perhitungan keuangan tetap pada layanan yang sama. Perubahan ini belum di-push atau dideploy.

## Perapian antarmuka lanjutan — 5 Desember 2026

Pada modul yang sudah berisi data, panel "Alur penggunaan" kini tidak lagi mengambil ruang di atas daftar. Panduan tetap muncul ketika modul benar-benar kosong dan tidak sedang difilter. Pada ponsel, unduhan CSV/Excel/PDF dan impor santri berada dalam pengungkapan "Laporan & impor" dengan target sentuh 44px; pembuatan tagihan bulanan tetap terlihat. Program publik tidak lagi memakai nomor dekoratif, dan footer dua baris memakai identitas, tautan, serta tahun yang seimbang pada layar sempit.

Perbandingan tangkapan sebelum/sesudah disimpan di `.local/ui-review/` dan diperiksa pada 320, 390, serta 1440px. Daftar santri demo pada 390px kini mulai terlihat setelah filter tanpa panel panduan tambahan. Playwright memverifikasi pengungkapan unduhan, dialog impor, dan tidak adanya overflow pada dashboard, santri, jadwal, serta pengaturan di 390 dan 1440px. Chrome DevTools MCP memeriksa struktur halaman publik; audit Lighthouse mobile awal bernilai 100 untuk aksesibilitas, praktik terbaik, SEO, dan agentic browsing sebelum koreksi terakhir pada tinggi footer.

ESLint, TypeScript, 28 unit test, dan build produksi lulus. Putaran audit visual opt-in menjangkau sembilan lebar 320–1440px; semua pengujian visual lulus, sementara dua tes lain menemukan batas tinggi footer dan balapan navigasi saat pergantian akun Android. Setelah diperbaiki, 29 pemeriksaan integrasi PostgreSQL terisolasi dan seluruh 25 tes browser aktif lulus; sepuluh tes visual opt-in sengaja tidak diulang karena perubahan terakhir terbatas pada tinggi footer yang diuji pada 320, 390, 617, dan 767px serta diperiksa ulang melalui screenshot 320px. Tidak ada perubahan API, autentikasi, skema, atau data Neon. Belum ada push atau deployment.
