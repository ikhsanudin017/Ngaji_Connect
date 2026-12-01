# Arsitektur database

PostgreSQL menjadi sumber kebenaran. Drizzle mendefinisikan schema dan menghasilkan SQL migration. Runtime memakai `pg.Pool` dengan maksimum 5 koneksi per instance dan connection string Neon pooled; migration menggunakan koneksi langsung. SQL dinamis hanya menggunakan identifier dari registry server; nilai input diparameterisasi.

```mermaid
erDiagram
  users ||--o{ auth_sessions : memiliki
  users ||--o| student_profiles : santri
  users ||--o| teacher_profiles : pengajar
  users ||--o| parent_profiles : wali
  users ||--o| notification_consents : persetujuan
  users ||--o{ audit_logs : melakukan
  parent_profiles ||--o{ parent_students : menghubungkan
  student_profiles ||--o{ parent_students : anak
  teacher_profiles ||--o{ teacher_students : membina
  student_profiles ||--o{ teacher_students : binaan
  programs ||--o{ learning_packages : menawarkan
  learning_packages ||--o{ student_profiles : paket
  programs ||--o{ classes : program_kelas
  classes ||--o{ class_members : anggota
  student_profiles ||--o{ class_members : mengikuti
  teacher_profiles ||--o{ teacher_classes : mengajar
  classes ||--o{ teacher_classes : diampu
  teacher_profiles ||--o{ schedule_rules : jadwal
  schedule_rules ||--o{ lesson_sessions : occurrence
  classes |o--o{ lesson_sessions : kelompok
  programs ||--o{ lesson_sessions : materi
  teacher_profiles ||--o{ lesson_sessions : mengajar
  lesson_sessions ||--o{ lesson_participants : peserta
  student_profiles ||--o{ lesson_participants : hadir
  lesson_sessions ||--o{ attendance_records : absensi
  student_profiles ||--o{ attendance_records : kehadiran
  lesson_sessions ||--o{ learning_records : jurnal
  student_profiles ||--o{ learning_records : perkembangan
  learning_records ||--o{ assessment_scores : indikator
  teacher_profiles ||--o{ assignments : memberi
  student_profiles ||--o{ assignments : tugas
  student_profiles ||--o{ evaluations : evaluasi
  teacher_profiles ||--o{ evaluations : menilai
  evaluations ||--o{ report_cards : snapshot
  student_profiles ||--o{ report_cards : rapor
  student_profiles ||--o{ invoices : tagihan
  invoices ||--o{ payments : pembayaran
  users ||--o{ payments : mengonfirmasi
  users ||--o{ notification_jobs : menerima
  invoices |o--o{ notification_jobs : pengingat
  lesson_sessions |o--o{ notification_jobs : pemberitahuan
  notification_jobs ||--o{ notification_logs : status
```

Tabel mandiri: `organization_settings` (singleton id=1), `bank_accounts`, `notification_templates`, `holidays`, `login_limits`, dan `automation_runs`.

Autentikasi menggunakan sesi opaque buatan aplikasi yang disimpan di database; tidak ada OAuth atau password-reset email. Karena itu tabel `auth_accounts` dan `verification_tokens` tidak diperlukan. Reset terverifikasi dilakukan admin.

## Invariant

- UUID untuk entitas, unique username/email, satu profil per akun.
- Hubungan wali dan pengajar eksplisit; unique setiap pasangan relasi.
- Unique absensi dan jurnal `(session_id, student_id)`; unique indikator per jurnal.
- Unique invoice `(student_id, period)`; unique kunci idempotensi pembayaran dan notifikasi.
- Uang `integer`, nilai nonnegatif, potongan tidak lebih besar dari nominal, total terbayar tidak melebihi nilai bersih.
- Jadwal menggunakan advisory transaction lock untuk semua resource guru/santri, lalu pemeriksaan interval overlap di dalam transaksi. Ini melindungi mutasi melalui service aplikasi; jangan menulis langsung ke tabel jadwal di luar service.
- Verifikasi pembayaran mengunci invoice terlebih dahulu, lalu pembayaran; saldo berubah bersama status pembayaran dalam satu transaksi. Generator bulanan memakai advisory lock per periode dan unique constraint untuk menghindari tagihan ganda.
- Rapor terbit mengandung snapshot JSON; aplikasi melarang perubahan snapshot terbit.
- Queue menggunakan `FOR UPDATE SKIP LOCKED`. Klaim dikomit sebelum request eksternal; hasil ambigu dikarantina sebagai UNKNOWN.

Semua perubahan bersejarah disimpan. Santri diarsipkan melalui NONAKTIF, akun dinonaktifkan, jadwal/tagihan dibatalkan, bukan dihapus. Hubungan akses dapat dihapus admin dan dicatat di audit.
