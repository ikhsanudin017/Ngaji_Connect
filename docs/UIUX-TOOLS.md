# Alat bantu UI/UX NgajiConnect

Ketiga alat ini dipasang untuk **workflow pengembangan**, bukan sebagai dependensi runtime aplikasi. Next.js, PostgreSQL, API, autentikasi, dan hak akses tetap memakai implementasi yang ada.

| Alat | Instalasi resmi yang dipakai | Verifikasi |
| --- | --- | --- |
| [Build Web Apps](https://github.com/openai/plugins/tree/main/plugins/build-web-apps) | `codex plugin add build-web-apps@openai-curated` | `codex plugin list` menampilkan `installed, enabled` |
| [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | `npm install -g ui-ux-pro-max-cli@2.15.0 --ignore-scripts`, lalu `uipro init --ai codex --offline` | Skill di `.agents/skills/ui-ux-pro-max`; pencarian pedoman mobile dan Next.js berjalan |
| [Impeccable](https://github.com/pbakaus/impeccable) | `npx impeccable@4.13.0 install --providers=codex --scope=project --yes` | Skill, engine Windows, dan `.codex/hooks.json` terpasang; `detect src/ --json` berjalan |

Sebelum instalasi, sumber resmi dan manifest diperiksa. Node 22.20 memenuhi prasyarat ketiga alat. CLI UI/UX Pro Max dipasang dengan skrip npm dinonaktifkan dan aset lokal (`--offline`). Launcher Impeccable memverifikasi checksum engine yang diunduh. Impeccable dijalankan dengan `DO_NOT_TRACK=1` selama instalasi dan audit. Pemeriksaan ini tidak menjamin bebas dari seluruh kerentanan; alat pihak ketiga tetap perlu diperbarui dan ditinjau sebelum upgrade.

Impeccable memasang hook lokal. Codex meminta kepercayaan proyek lewat `/hooks` sebelum menjalankan hook otomatis; pemindai manual tetap dapat dipakai tanpa langkah itu. Folder `.agents` dan `.codex` berisi instruksi/hook pengembangan dan dikecualikan dari ESLint aplikasi. Jangan menaruh kredensial di dalamnya.

Contoh pemeriksaan manual dari akar proyek:

```powershell
python .agents/skills/ui-ux-pro-max/scripts/search.py 'mobile dashboard touch targets' --domain ux
$env:DO_NOT_TRACK = '1'
npx impeccable@4.13.0 detect src/
```

Aturan desain proyek di [`DESIGN.md`](../DESIGN.md) dan `src/app/globals.css` tetap menjadi sumber keputusan visual. Rekomendasi umum dari alat tidak mengubah palet, fakta produk, atau fungsi yang telah ditetapkan.
