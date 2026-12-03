import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { Pool, type PoolClient } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { hash } from "bcryptjs";

const localDir = path.resolve(".local", "demo-pg");
const accessPath = path.resolve(".local", "demo-access.json");
const port = 55433;
const portArg = process.argv.indexOf("--port");
const appPort = portArg < 0 ? 3101 : Number(process.argv[portArg + 1]);
if (!Number.isInteger(appPort) || appPort < 1 || appPort > 65535)
  throw new Error("Port demo harus berupa angka antara 1 dan 65535.");
const databaseName = "ngaji_demo_v2";
type Access = { dbPassword: string; authSecret: string; loginPassword: string };

async function access(): Promise<Access> {
  await mkdir(path.dirname(accessPath), { recursive: true });
  if (existsSync(accessPath)) return JSON.parse(await readFile(accessPath, "utf8")) as Access;
  if (existsSync(path.join(localDir, "PG_VERSION")))
    throw new Error("Database demo ada, tetapi .local/demo-access.json hilang. Pulihkan berkas akses lokal terlebih dahulu.");
  const values = {
    dbPassword: randomBytes(24).toString("base64url"),
    authSecret: randomBytes(32).toString("hex"),
    loginPassword: randomBytes(18).toString("base64url"),
  };
  await writeFile(accessPath, JSON.stringify(values, null, 2), { mode: 0o600, flag: "wx" });
  return values;
}

async function rowId(client: PoolClient, sql: string, values: unknown[]): Promise<string> {
  const result = await client.query(sql, values);
  return String(result.rows[0].id);
}

function localDate(offset: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(Date.now() + offset * 86_400_000));
}

async function seed(pool: Pool, password: string) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("select pg_advisory_xact_lock(hashtextextended('ngajiconnect-demo-seed',0))");
    const exists = await client.query("select 1 from audit_logs where action='DEMO_SEEDED' limit 1");
    if (exists.rowCount) {
      await client.query("COMMIT");
      return false;
    }
    const userCount = await client.query("select count(*)::int as n from users");
    if (userCount.rows[0].n !== 0) throw new Error("Database demo sudah berisi akun lain; data contoh tidak akan dicampur.");
    await client.query("insert into organization_settings(id,name,tagline) values(1,'NgajiConnect Demo','Ruang belajar Al-Qur''an') on conflict do nothing");
    const passwordHash = await hash(password, 10);
    const addUser = async (name: string, username: string, role: string) =>
      rowId(client, "insert into users(name,username,password_hash,role,must_change_password) values($1,$2,$3,$4,false) returning id", [name, username, passwordHash, role]);

    const admin = await addUser("Admin Demo", "demo.admin", "SUPER_ADMIN");
    const finance = await addUser("Bendahara Demo", "demo.bendahara", "BENDAHARA");
    const teacherUsers = [
      await addUser("Ustazah Maryam Demo", "demo.maryam", "PENGAJAR"),
      await addUser("Ustaz Ahmad Demo", "demo.ahmad", "PENGAJAR"),
    ];
    const parentUsers = [
      await addUser("Ibu Rahma Demo", "demo.rahma", "ORANG_TUA"),
      await addUser("Bapak Hasan Demo", "demo.hasan", "ORANG_TUA"),
    ];
    const studentNames = ["Aisyah Demo", "Bilal Demo", "Hana Demo", "Faris Demo", "Naila Demo"];
    const studentUsers = [] as string[];
    for (let i = 0; i < studentNames.length; i++)
      studentUsers.push(await addUser(studentNames[i], `demo.santri${i + 1}`, "SANTRI"));

    const programIds = [] as string[];
    for (const [name, kind, description] of [
      ["Iqra", "IQRA", "Pengenalan huruf dan bacaan dasar."],
      ["Tahsin Al-Qur'an", "QURAN", "Latihan membaca dan memperbaiki tajwid."],
      ["Tahfidz", "TAHFIDZ", "Hafalan dan murajaah terarah."],
    ]) programIds.push(await rowId(client, "insert into programs(name,kind,description) values($1,$2,$3) returning id", [name, kind, description]));

    const packageIds = [] as string[];
    for (let i = 0; i < 3; i++)
      packageIds.push(await rowId(client,
        "insert into learning_packages(name,program_id,meetings_per_week,duration_minutes,monthly_fee,effective_date,description) values($1,$2,2,45,$3,$4,'Data contoh untuk lingkungan lokal') returning id",
        [`Paket Demo ${i + 1}`, programIds[i], [120000, 150000, 170000][i], localDate(-90)]));

    const teachers = [] as string[];
    for (let i = 0; i < teacherUsers.length; i++)
      teachers.push(await rowId(client, "insert into teacher_profiles(user_id,specialization,bio) values($1,$2,'Profil pengajar contoh') returning id", [teacherUsers[i], i === 0 ? "Iqra dan tahsin" : "Tahfidz dan murajaah"]));
    const parents = [] as string[];
    for (const id of parentUsers)
      parents.push(await rowId(client, "insert into parent_profiles(user_id,address) values($1,'Alamat contoh') returning id", [id]));

    const students = [] as string[];
    for (let i = 0; i < studentUsers.length; i++) {
      const packageIndex = i < 2 ? 0 : i < 4 ? 1 : 2;
      students.push(await rowId(client,
        "insert into student_profiles(user_id,student_code,nickname,gender,start_date,end_date,level,package_id,monthly_fee,status,notes) values($1,$2,$3,$4,$5,$6,$7,$8,$9,'AKTIF','Data contoh lokal') returning id",
        [studentUsers[i], `DEMO-${String(i + 1).padStart(3, "0")}`, studentNames[i].split(" ")[0], i % 2 ? "LAKI_LAKI" : "PEREMPUAN", localDate(-120), localDate(240), ["Iqra 3", "Iqra 5", "Al-Qur'an", "Al-Qur'an", "Juz 30"][i], packageIds[packageIndex], [120000, 120000, 150000, 150000, 170000][i]]));
      await client.query("insert into parent_students(parent_id,student_id) values($1,$2)", [parents[i < 3 ? 0 : 1], students[i]]);
      await client.query("insert into teacher_students(teacher_id,student_id) values($1,$2)", [teachers[i < 3 ? 0 : 1], students[i]]);
    }

    const classIds = [] as string[];
    for (let i = 0; i < 2; i++) {
      classIds.push(await rowId(client, "insert into classes(name,program_id,description) values($1,$2,'Kelas contoh lokal') returning id", [i ? "Tahfidz Sore Demo" : "Iqra Pagi Demo", programIds[i ? 2 : 0]]));
      await client.query("insert into teacher_classes(teacher_id,class_id) values($1,$2)", [teachers[i], classIds[i]]);
    }
    for (let i = 0; i < students.length; i++)
      await client.query("insert into class_members(class_id,student_id) values($1,$2)", [classIds[i < 3 ? 0 : 1], students[i]]);

    for (let group = 0; group < 2; group++) {
      const members = group ? students.slice(3) : students.slice(0, 3);
      for (const offset of [-14, -7, 2, 9]) {
        const startsAt = `${localDate(offset)}T${group ? "16:00" : "09:00"}:00+07:00`;
        const endsAt = `${localDate(offset)}T${group ? "16:45" : "09:45"}:00+07:00`;
        const session = await rowId(client,
          "insert into lesson_sessions(teacher_id,program_id,class_id,starts_at,ends_at,meeting_url,platform,status,created_by,notes) values($1,$2,$3,$4,$5,'https://example.invalid/ruang-demo','Tautan contoh',$6,$7,'Pertemuan contoh lokal') returning id",
          [teachers[group], programIds[group ? 2 : 0], classIds[group], startsAt, endsAt, offset < 0 ? "SELESAI" : "TERJADWAL", admin]);
        for (const student of members) {
          await client.query("insert into lesson_participants(session_id,student_id) values($1,$2)", [session, student]);
          if (offset < 0) {
            await client.query("insert into attendance_records(session_id,student_id,teacher_id,status,notes) values($1,$2,$3,$4,'Kehadiran contoh')", [session, student, teachers[group], offset === -7 && student === members[0] ? "IZIN" : "HADIR"]);
            const record = await rowId(client,
              "insert into learning_records(session_id,student_id,teacher_id,program_id,material,last_reading,homework,next_target,category,status,published_at) values($1,$2,$3,$4,$5,$6,'Ulangi bacaan 10 menit sehari','Lanjutkan bacaan berikutnya','Baik','PUBLISHED',$7) returning id",
              [session, student, teachers[group], programIds[group ? 2 : 0], group ? "Murajaah surat pendek" : "Latihan makhraj dan panjang pendek", group ? "Al-Fatihah ayat 1-7" : "Iqra halaman 12-14", startsAt]);
            await client.query("insert into assessment_scores(learning_record_id,indicator,score) values($1,'tajwid',4),($1,'makhraj',3)", [record]);
          }
        }
      }
    }

    for (let i = 0; i < students.length; i++) {
      const teacher = teachers[i < 3 ? 0 : 1];
      const material = i < 3 ? "Pengenalan huruf dan bacaan" : "Murajaah hafalan";
      await client.query("insert into assignments(student_id,teacher_id,title,description,due_date,completed) values($1,$2,'Latihan membaca di rumah','Baca bersama pendamping selama 10 menit',$3,false)", [students[i], teacher, localDate(7)]);
      const evaluation = await rowId(client,
        "insert into evaluations(student_id,teacher_id,period_start,period_end,type,material,achievements,strengths,improvements,next_target,scores,status) values($1,$2,$3,$4,'BULANAN',$5,'Perkembangan belajar stabil','Rutin berlatih','Perhatikan panjang pendek','Lanjutkan latihan berikutnya',$6::jsonb,'PUBLISHED') returning id",
        [students[i], teacher, localDate(-30), localDate(0), material, JSON.stringify({ tajwid: 4, makhraj: 3 })]);
      const snapshot = {
        student: { student_code: `DEMO-${String(i + 1).padStart(3, "0")}`, level: ["Iqra 3", "Iqra 5", "Al-Qur'an", "Al-Qur'an", "Juz 30"][i], name: studentNames[i] },
        teacher: { name: i < 3 ? "Ustazah Maryam Demo" : "Ustaz Ahmad Demo" },
        organization: { name: "NgajiConnect Demo", city: "Jakarta" },
        attendance: [{ status: "HADIR", count: 2 }],
        session_count: 2,
        journal: { last_reading: i < 3 ? "Iqra halaman 12-14" : "Al-Fatihah ayat 1-7", next_target: "Lanjutkan bacaan berikutnya" },
        evaluation: { id: evaluation, student_id: students[i], teacher_id: teacher, material, period_start: localDate(-30), period_end: localDate(0), type: "BULANAN", achievements: "Perkembangan belajar stabil", strengths: "Rutin berlatih", improvements: "Perhatikan panjang pendek", next_target: "Lanjutkan latihan berikutnya", status: "PUBLISHED", scores: { tajwid: 4, makhraj: 3 } },
        issued_at: new Date().toISOString(),
      };
      await client.query("insert into report_cards(student_id,teacher_id,evaluation_id,title,status,snapshot,published_at) values($1,$2,$3,'Rapor Belajar Demo','PUBLISHED',$4::jsonb,now())", [students[i], teacher, evaluation, JSON.stringify(snapshot)]);
    }

    const period = localDate(0).slice(0, 7);
    for (let i = 0; i < students.length; i++) {
      const amount = [120000, 120000, 150000, 150000, 170000][i];
      const paid = i === 0 ? amount : i === 1 ? 60000 : 0;
      const status = paid === amount ? "LUNAS" : paid > 0 ? "SEBAGIAN" : "BELUM_BAYAR";
      const invoice = await rowId(client,
        "insert into invoices(number,student_id,period,amount,discount,paid,due_date,status,notes) values($1,$2,$3,$4,0,$5,$6,$7,'Tagihan contoh lokal') returning id",
        [`DEMO-INV-${period}-${i + 1}`, students[i], period, amount, paid, localDate(10), status]);
      if (paid > 0)
        await client.query("insert into payments(number,invoice_id,amount,paid_at,method,reference,status,created_by,verified_by,verified_at,idempotency_key,notes) values($1,$2,$3,now(),'TRANSFER','Bukti contoh','VERIFIED',$4,$4,now(),gen_random_uuid(),'Pembayaran contoh lokal')", [`DEMO-TRX-${period}-${i + 1}`, invoice, paid, finance]);
    }
    for (const [name, status] of [["Calon Santri Satu Demo", "BARU"], ["Calon Santri Dua Demo", "DITINJAU"]])
      await client.query("insert into student_applications(name,whatsapp,program_interest,level,availability,notes,status) values($1,'+6280000000000','Iqra','Pemula','Sore hari','Pendaftaran contoh lokal',$2)", [name, status]);
    await client.query("insert into audit_logs(actor_id,action,entity,metadata) values($1,'DEMO_SEEDED','demo',$2::jsonb)", [admin, JSON.stringify({ local: true, students: students.length })]);
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function seedExtras(pool: Pool) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("select pg_advisory_xact_lock(hashtextextended('ngajiconnect-demo-seed',0))");
    const seeded = await client.query("select 1 from audit_logs where action='DEMO_SEEDED' limit 1");
    if (!seeded.rowCount) throw new Error("Data dasar demo belum tersedia.");
    const upgraded = await client.query("select 1 from audit_logs where action='DEMO_EXTRAS_SEEDED' limit 1");
    if (upgraded.rowCount) {
      await client.query("COMMIT");
      return false;
    }

    const admin = await client.query("select id from users where username='demo.admin' and role='SUPER_ADMIN'");
    if (admin.rowCount !== 1) throw new Error("Akun admin demo tidak ditemukan; data tambahan tidak dibuat.");
    await client.query(
      "insert into bank_accounts(bank_name,account_number,account_holder,instructions,is_primary,active) values('Bank Contoh (Simulasi)','000-000-0000','DATA DEMO - JANGAN TRANSFER','Rekening ini hanya contoh tampilan; jangan mengirim uang.',false,false)",
    );
    await client.query(
      "insert into notification_templates(kind,name,body,parameter_keys,enabled) values('PAYMENT_REMINDER','Pengingat SPP Demo','Pengingat tagihan contoh untuk {{student_name}}.','[\"student_name\"]'::jsonb,false),('LESSON_REMINDER','Pengingat Mengaji Demo','Jadwal mengaji contoh untuk {{student_name}}.','[\"student_name\"]'::jsonb,false)",
    );

    const groups = await client.query(
      "select c.id as class_id,c.program_id,tc.teacher_id from classes c join teacher_classes tc on tc.class_id=c.id where c.name in ('Iqra Pagi Demo','Tahfidz Sore Demo') order by c.name",
    );
    if (groups.rowCount !== 2) throw new Error("Kelas demo tidak lengkap; jadwal hari ini tidak dibuat.");
    for (const group of groups.rows) {
      const startTime = group.class_id === groups.rows[0].class_id ? "09:00" : "16:00";
      const startsAt = `${localDate(0)}T${startTime}:00+07:00`;
      const endsAt = `${localDate(0)}T${startTime === "09:00" ? "09:45" : "16:45"}:00+07:00`;
      const session = await rowId(client,
        "insert into lesson_sessions(teacher_id,program_id,class_id,starts_at,ends_at,meeting_url,platform,status,created_by,notes) values($1,$2,$3,$4,$5,'https://example.invalid/ruang-demo','Tautan contoh','TERJADWAL',$6,'Pertemuan demo hari ini') returning id",
        [group.teacher_id, group.program_id, group.class_id, startsAt, endsAt, admin.rows[0].id],
      );
      await client.query(
        "insert into lesson_participants(session_id,student_id) select $1,student_id from class_members where class_id=$2",
        [session, group.class_id],
      );
    }
    await client.query("insert into audit_logs(actor_id,action,entity,metadata) values($1,'DEMO_EXTRAS_SEEDED','demo','{\"local\":true}'::jsonb)", [admin.rows[0].id]);
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function main() {
  const values = await access();
  await mkdir(localDir, { recursive: true });
  const cluster = new EmbeddedPostgres({
    databaseDir: localDir, user: "demo_admin", password: values.dbPassword,
    port, persistent: true, authMethod: "scram-sha-256", onLog: () => {}, onError: () => {},
  });
  if (!existsSync(path.join(localDir, "PG_VERSION"))) await cluster.initialise();
  await cluster.start();
  try {
    const root = new Pool({ connectionString: `postgresql://demo_admin:${values.dbPassword}@127.0.0.1:${port}/postgres`, max: 1 });
    try {
      const database = await root.query("select 1 from pg_database where datname=$1", [databaseName]);
      if (!database.rowCount) await cluster.createDatabase(databaseName);
    } finally { await root.end(); }
    const url = `postgresql://demo_admin:${values.dbPassword}@127.0.0.1:${port}/${databaseName}`;
    process.env.DATABASE_URL = url;
    process.env.AUTH_SECRET = values.authSecret;
    process.env.NEXT_PUBLIC_APP_URL = `http://127.0.0.1:${appPort}`;
    const pool = new Pool({ connectionString: url, max: 4 });
    try {
      await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
      const inserted = await seed(pool, values.loginPassword);
      await seedExtras(pool);
      const counts = await pool.query("select (select count(*)::int from student_profiles) as santri, (select count(*)::int from teacher_profiles) as pengajar, (select count(*)::int from lesson_sessions) as jadwal");
      console.log(`${inserted ? "Data contoh dibuat" : "Data contoh sudah tersedia"}: ${counts.rows[0].santri} santri, ${counts.rows[0].pengajar} pengajar, ${counts.rows[0].jadwal} pertemuan.`);
    } finally { await pool.end(); }
    console.log(`Akun demo: lihat ${accessPath} (username demo.admin, demo.maryam, demo.santri1, demo.rahma, demo.bendahara).`);
    if (process.argv.includes("--prepare")) return;
    console.log(`Membuka aplikasi demo di http://127.0.0.1:${appPort}`);
    const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", String(appPort)], {
      env: { ...process.env, NGAJI_DEMO_MODE: "1" }, stdio: "inherit", windowsHide: true,
    });
    await new Promise<void>((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", (code) => code === 0 || code === null ? resolve() : reject(new Error(`Next dev berhenti (${code})`)));
    });
  } finally {
    await cluster.stop();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Gagal menyiapkan demo lokal.");
  process.exitCode = 1;
});
