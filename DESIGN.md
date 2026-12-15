# NgajiConnect Design System

## Direction

NgajiConnect menggabungkan estetika **Emerald & Gold Klasik** yang hangat dan elegan dengan tata letak berbasis tugas (*task-first*) yang jernih untuk operasional harian mengaji privat **Online & Offline**. Antarmuka dirancang agar langsung dipahami oleh wali murid/orang awam, santri, ustadz/ustadzah, bendahara, dan admin lembaga.

## Theme Engine, Mode & Visual Identity

Token kanonik berada di `src/app/globals.css` dan dikonfigurasi secara dinamis dari PostgreSQL melalui `src/lib/portal.ts` (`THEME_PRESETS`, `LOGO_PRESETS`) serta `PortalShell`.

| Token | Emerald & Gold (Default) | Peran |
| --- | --- | --- |
| `--nc-primary` | `#064E3B` | Warna utama header gradien, kartu hero, tombol primer, aksen judul |
| `--nc-primary-2` | `#0F766E` | Warna sekunder gradien primer (teal zamrud) |
| `--nc-accent` | `#D97706` | Aksen emas hangat untuk subjudul, kaligrafi Arab, dan sorotan |
| `--nc-accent-bright` | `#F59E0B` | Emas terang untuk badge header dan mode gelap |
| `--nc-bg` | `#FAF8F5` | Latar kanvas *Warm Sand* yang nyaman di mata |
| `--nc-surface` | `#FFFFFF` | Permukaan kartu utama pada mode terang (`#0F172A` pada `html.dark`) |
| `--nc-surface-alt` | `#F4F0E8` | Permukaan sekunder input dan ringkasan |
| `--nc-soft-badge` | `#ECFDF5` | Latar badge status aktif / tema lembut |

### 4 Preset Tema yang Dapat Dipilih Admin

Admin dapat mengganti tema seluruh halaman langsung dari Tab **Logo & Desain Tema** (`/dashboard`) tanpa deploy ulang:
1. **Emerald & Gold Klasik** (`emerald_gold`) — Default: `#064E3B` / `#0F766E` + `#D97706` + `#FAF8F5`
2. **Sandstone & Olive Warm** (`sandstone_olive`): `#3F4E2B` / `#5A6B3C` + `#C25934` + `#FBF7F0`
3. **Royal Midnight & Sapphire** (`royal_sapphire`): `#1E2952` / `#1D4ED8` + `#D97706` + `#F6F8FC`
4. **Modern Minimalist Sage** (`minimalist_sage`): `#1B4332` / `#2D6A4F` + `#B45309` + `#F7FAF8`

### Light / Dark Mode & Logo Customizer

- **Light / Dark Mode Switcher (`🌙` / `☀️`)**: Menggunakan kelas `html.dark` (`@custom-variant dark` di Tailwind v4) yang tersimpan di `localStorage` (`ngaji_connect_color_scheme`).
- **Logo Customizer**: Mendukung 5 simbol preset kaligrafi/monogram (`ن`, `۞`, `ال`, `☪`, `NC`), upload gambar logo kustom (dikompresi di klien lalu divalidasi dan disimpan sebagai data URI aman di PostgreSQL), serta opsi tampilkan/sembunyikan ikon logo.

### Typography & Motifs

- **Heading & UI**: `Plus Jakarta Sans Variable` (lokal via `@fontsource-variable/plus-jakarta-sans`).
- **Editorial / Display**: `Playfair Display Variable` (`--font-display`).
- **Kaligrafi Arab**: `Noto Naskh Arabic` (`بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيم`, `اقْرَأْ`).
- **Motif Latar**: `.islamic-pattern` menggunakan titik radial lembut beropasitas rendah pada bagian hero dan formulir, serta `.hero-gradient` untuk atmosfer pencahayaan lembut.
- **Angka & Uang**: Menggunakan `tabular-nums` (`Rp 150.000`, `92/100`) agar tabel tagihan, gaji, dan nilai rapor sejajar rapi.

## Page Architecture & Role Portals

1. **Global Sticky Header & Bismillah Footer (`PortalShell`)**:
   - Sticky top navigation (`sticky top-0 z-40`), badge peran, tombol `🌙/☀️`, tautan `Portal Pengajar` (`/login-pengajar`), `Portal Santri` (`/login`), serta untuk pengguna login: `Beranda`, `Dashboard Saya`, `Ganti Password` (min. 5 karakter, tersinkronisasi), dan `Keluar`.
   - Footer Bismillah memuat kontak WhatsApp resmi pengelola (`Hubungi Pengelola`) dan kunci tersembunyi `🔑` (`Akses Admin`, shortcut `Ctrl + Alt + A`).
2. **Public Landing & Auto Registration (`/` & `/daftar`)**:
   - Hero section, 4 Pilar Keunggulan, Perbandingan Mode **Online vs Offline**, **4 Kartu Program** (`Ngaji Iqra’`, `Tahsin Qur’an`, `Tahfidz Qur’an`, `Teman Muraja’ah`) lengkap dengan 3 indikator penilaian dan tombol `Pilih →`, serta formulir **Buat Akun Santri Otomatis** (`@ngajiconnect.id` & password otomatis) yang mengarahkan ke **Grup WA Putra/Putri terpisah**.
3. **Portal Autentikasi Khusus**:
   - **Portal Santri / Wali**: `/login` dan `/login-santri` (menerima username atau email + `<PasswordInput />` dengan ikon mata `👁`).
   - **Portal Pengajar**: `/login-pengajar` dan `/daftar-pengajar` (registrasi mandiri pengajar menggunakan **Kode Undangan Admin** + input rekening aktif untuk gaji).
4. **Unified Role Dashboards (`/dashboard`)**:
   - **Santri & Wali (`SantriPortal`)**: Banner kelas Online (Google Meet/Zoom/WA VC), **Rapor Nilai Akhir Otomatis** berbasis rata-rata 3 indikator (`#printable-rapor` siap cetak PDF), dan **Iuran Bulanan Bank BSI** lengkap dengan upload foto bukti transfer.
   - **Pengajar (`PengajarPortal`)**: Pengaturan rekening aktif, status honor (`jumlah santri × tarif/santri + bonus`) + lihat bukti transfer gaji, akses grup WA Putra/Putri, kartu santri binaan, **Pemetaan Awal**, dan **Catat Evaluasi Pertemuan** (skor 0–100 pada 3 indikator program).
   - **Admin & Bendahara (`AdminPortal`, 7 Tab)**:
     1. *Santri & Penempatan*: Pemasangan Putra ↔ Ustadz / Putri ↔ Ustadzah, aktivasi/buat ulang link kelas Online, lihat/salin password tersinkron (`👁`).
     2. *Iuran BSI & Pengingat WA*: Verifikasi foto bukti TF (`✓ Lunas` / `✕ Tolak`), pengingat WA grup Putra/Putri & pribadi wali, pengaturan rekening BSI.
     3. *Rekening & Gaji Pengajar*: Atur tarif honor per santri/bulan, status penggajian, bonus, dan upload bukti transfer gaji.
     4. *Akun Pengajar & Undangan*: Buat & salin Kode Undangan Putra/Putri dan kelola akun ustadz/ustadzah.
     5. *Rapor Otomatis*: Rekap nilai akhir otomatis seluruh santri.
     6. *Logo & Desain Tema*: Ganti 4 preset tema, Light/Dark Mode, dan logo web.
     7. *Nama Web, Program & Tarif*: Ubah nama lembaga, tagline, WA pengelola, area Offline, 4 program + tarif + indikator, dan 4 link grup WA.
5. **Modul Lanjutan (`<ModuleShell>` di `/dashboard/[module]`)**:
   - Menyediakan daftar catatan lengkap, jadwal mingguan (`/dashboard/jadwal/mingguan`), impor/ekspor Excel & PDF, profil, pengaturan sistem (`/dashboard/pengaturan`), dan riwayat detail santri (`/dashboard/santri/[id]`) dengan mobile drawer & bottom navigation (`< 1024px`).

## Responsive & Verification Guidelines

- Semua input formulir pada layar ponsel (`<= 767px`) menggunakan minimal `font-size: 16px` untuk mencegah zoom otomatis iOS Safari.
- Semua tombol utama memiliki area sentuh nyaman (`>= 42–44px`), tabel lebar menggunakan wadah `overflow-x-auto`, dan cetak rapor memakai `@media print` menargetkan `#printable-rapor`.
- Verifikasi berkala dilakukan melalui:
  - `npm run lint`, `npm run typecheck`, `npm run test`
  - `$env:NEXT_PUBLIC_APP_URL = 'http://localhost:3100'; npm run build`
  - `npm run test:e2e` (29 integration checks di PostgreSQL terisolasi + desktop Chromium + Android Pixel 7 + iPhone 13 WebKit)
  - `$env:VISUAL_QA = '1'; npm run test:e2e` untuk audit visual 9 lebar layar ke `.local/visual/`.
