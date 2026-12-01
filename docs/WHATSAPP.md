# Integrasi WhatsApp Business Cloud API

Provider berada di `src/services/notifications.ts`. Aplikasi tetap berfungsi ketika `WHATSAPP_ENABLED=false`. Tidak ada bot WhatsApp Web atau session browser tidak resmi.

## Aktivasi

1. Siapkan akun Meta Business, aplikasi dengan produk WhatsApp, WABA, dan nomor pengirim yang memenuhi persyaratan akun Anda.
2. Buat system-user access token dengan izin yang diperlukan. Isi `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_APP_SECRET`, dan versi API yang didukung di `WHATSAPP_API_VERSION`.
3. Tetapkan webhook `https://<origin>/api/webhooks/whatsapp`. Isi verify token unik di `WHATSAPP_WEBHOOK_VERIFY_TOKEN`; subscription GET memeriksa token dan mengembalikan challenge.
4. Subscribe event messages/status. POST diverifikasi menggunakan HMAC-SHA256 dari **raw body** dan header `x-hub-signature-256` sebelum diproses.
5. Daftarkan template melalui Meta dan tunggu persetujuan. Di dashboard **Template WhatsApp**, masukkan nama template persis, kode bahasa, jenis notifikasi, teks preview, dan urutan parameter.
6. Minta penerima menyimpan persetujuan dan nomor melalui **Profil saya**. Nomor dinormalisasi ke E.164. Tanpa consent, akun aktif, atau template aktif, job dilewati.
7. Aktifkan `WHATSAPP_ENABLED=true`. Jalankan pengujian menggunakan akun/nomor yang Anda kuasai. Periksa provider message ID serta callback delivered.

## Parameter template

Payload saat ini menyediakan parameter berikut; urutannya harus sama persis dengan body template Meta:

| Jenis                                   | Kunci tersedia                      |
| --------------------------------------- | ----------------------------------- |
| PAYMENT_REMINDER                        | period, remaining, due_date, portal |
| PAYMENT_RECEIVED                        | period, amount, portal              |
| LESSON_REMINDER                         | time, portal                        |
| LESSON_RESCHEDULED / LESSON_CANCELLED   | portal                              |
| REPORT_PUBLISHED / EVALUATION_PUBLISHED | portal                              |

`portal` diperluas ke origin aplikasi + path privat. Tautan tidak mengandung bearer token atau file publik. Pesan minimal mengarahkan penerima ke portal untuk rincian; nama santri, rekening, nama pengajar, serta substitusi template penuh pada master prompt masih perlu perluasan payload. `body` di dashboard adalah preview administratif; Cloud API mengirim template resmi berdasarkan `name` dan `language`, bukan teks bebas dari preview.

## Queue, retry, dan batas exactly-once

- Kunci idempotensi per event/penerima mencegah enqueue ganda.
- Klaim menggunakan row lock + SKIP LOCKED dan dikomit sebelum request provider.
- Invoice dikunci dan status pembayaran diperiksa ulang sebelum pengingat; lunas/bebas/batal tidak dikirim.
- Maksimal 4 job per invocation; HTTP provider dibatasi 10 detik.
- HTTP 429 dapat dicoba ulang maksimal 3 percobaan, jarak 15 menit.
- Timeout, network error, 5xx, dan hasil tanpa message ID menjadi UNKNOWN, bukan otomatis dikirim ulang. Klaim PROCESSING yang tertinggal lebih dari 10 menit juga menjadi UNKNOWN.
- Exactly-once lintas PostgreSQL dan Meta tidak dapat dijamin tanpa dukungan idempotensi provider. Operator perlu mencocokkan UNKNOWN dengan Meta; jangan mereset massal menjadi PENDING karena dapat menduplikasi pesan.
- Webhook status tidak menurunkan DELIVERED kembali menjadi status sebelumnya. Error log memakai kode teredaksi, tanpa token atau isi data pribadi.

## Fallback manual

Tombol Bagikan pada rapor membuka `wa.me` dengan tautan portal yang memerlukan login. Kontak lembaga pada landing/lupa password memakai nomor yang dikonfigurasi admin. Membuka WhatsApp manual tidak dicatat sebagai SENT.

Tombol Ingatkan pada invoice menampilkan preview pesan berisi nama santri, nominal, sisa, jatuh tempo, rekening utama, dan portal. Penerima dengan consent aktif tersedia sebagai tautan wa.me individual. Jika provider aktif, operator juga dapat mengantrekan template otomatis dari preview. Jika provider nonaktif, UI menggunakan jalur manual; job yang sudah pending tidak dianggap terkirim.

Rujukan: [Meta Webhooks](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/), [WhatsApp Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api/).
