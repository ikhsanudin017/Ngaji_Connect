import { randomBytes, randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import EmbeddedPostgres from "embedded-postgres";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { hash } from "bcryptjs";
import { getDb, closeDb } from "../src/db";
import { listModule, writeCatalog } from "../src/services/catalog";
import {
  createSchedule,
  reviseSchedule,
  scheduleRule,
  saveJournal,
  saveEvaluation,
  publishReport,
  changeLesson,
  saveAttendance,
  lessonRoster,
} from "../src/services/academic";
import {
  createInvoice,
  generateInvoices,
  recordPayment,
  verifyPayment,
} from "../src/services/finance";
import {
  queueForStudent,
  processQueue,
  type NotificationProvider,
} from "../src/services/notifications";
import { dashboardData } from "../src/services/dashboard";
import { type Actor, type Role, jakartaDate } from "../src/lib/domain";
import { AppError } from "../src/lib/errors";
import { registerSantriPublic } from "../src/services/portal";

const pass = randomBytes(20).toString("base64url"),
  dbPass = randomBytes(20).toString("hex"),
  port = 55432;
const directory = path.resolve(".local", `test-pg-${randomUUID()}`);
let server: ChildProcess | undefined;
let cluster: EmbeddedPostgres | undefined;
let pool: Pool | undefined;
let passed = 0;
const fixtures: Record<string, Actor> = {},
  ids: Record<string, string> = {};
async function test(name: string, run: () => Promise<void>) {
  await run();
  passed++;
  console.log(`PASS ${name}`);
}
async function denied(run: () => Promise<unknown>, status: number) {
  await assert.rejects(
    run,
    (e: unknown) => e instanceof AppError && e.status === status,
  );
}
async function addUser(name: string, role: Role) {
  const passwordHash = await hash(pass, 4);
  const r = await pool!.query(
    "insert into users(name,username,password_hash,role,must_change_password) values($1,$2,$3,$4,false) returning id",
    [name, `test.${name.toLowerCase()}`, passwordHash, role],
  );
  return (fixtures[name] = {
    id: r.rows[0].id,
    name,
    role,
    mustChangePassword: false,
  });
}
async function main() {
  await mkdir(directory, { recursive: true });
  cluster = new EmbeddedPostgres({
    databaseDir: directory,
    user: "test_admin",
    password: dbPass,
    port,
    persistent: true,
    authMethod: "scram-sha-256",
    onLog: () => {},
    onError: () => {},
  });
  await cluster.initialise();
  await cluster.start();
  await cluster.createDatabase("ngaji_test");
  process.env.DATABASE_URL = `postgresql://test_admin:${dbPass}@localhost:${port}/ngaji_test`;
  process.env.AUTH_SECRET = randomBytes(32).toString("hex");
  process.env.CRON_SECRET = randomBytes(32).toString("hex");
  process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3100";
  pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  console.log("PASS migrations on isolated PostgreSQL");
  passed++;
  await test("offline registration requires a home address and safe Maps link", async () => {
    const base = {
      name: "Santri Uji Alamat",
      gender: "Putra",
      learningMode: "Offline",
      programId: "program-uji",
      whatsapp: "081234567890",
      domicile: "Sleman",
      schedulePreference: "Senin, 16:00 WIB",
    };
    await denied(() => registerSantriPublic(base, "address-test"), 400);
    await denied(() => registerSantriPublic({ ...base, homeAddress: "Jl. Kenanga 10, Sleman", mapsUrl: "https://maps.example.com/lokasi" }, "maps-test"), 400);
  });
  await test("admin bootstrap creates audit and prevents a second bootstrap", async () => {
    const env = {
      ...process.env,
      ADMIN_NAME: "Bootstrap test",
      ADMIN_USERNAME: "bootstrap.test",
      ADMIN_PASSWORD: pass,
      ADMIN_EMAIL: "",
    };
    const first = spawnSync(
      process.execPath,
      ["node_modules/tsx/dist/cli.mjs", "scripts/admin.ts"],
      { env, encoding: "utf8", windowsHide: true },
    );
    assert.equal(
      first.status,
      0,
      "Bootstrap CLI must succeed on an empty database",
    );
    const account = (
      await pool!.query(
        "select id,must_change_password from users where username='bootstrap.test'",
      )
    ).rows[0];
    assert.equal(account.must_change_password, true);
    assert.equal(
      (
        await pool!.query(
          "select count(*)::int as n from audit_logs where actor_id=$1 and action='ADMIN_BOOTSTRAPPED'",
          [account.id],
        )
      ).rows[0].n,
      1,
    );
    const second = spawnSync(
      process.execPath,
      ["node_modules/tsx/dist/cli.mjs", "scripts/admin.ts"],
      { env, encoding: "utf8", windowsHide: true },
    );
    assert.equal(
      second.status,
      1,
      "Bootstrap CLI must reject an existing admin",
    );
  });
  const admin = await addUser("Admin", "SUPER_ADMIN"),
    teacher = await addUser("Teacher", "PENGAJAR"),
    student = await addUser("Student", "SANTRI"),
    other = await addUser("Other", "SANTRI"),
    parent = await addUser("Parent", "ORANG_TUA"),
    finance = await addUser("Finance", "BENDAHARA");
  ids.teacher = String(
    (
      await writeCatalog(admin, "pengajar", {
        user_id: teacher.id,
        specialization: "Tahsin",
      })
    ).id,
  );
  ids.parent = String(
    (await writeCatalog(admin, "wali", { user_id: parent.id })).id,
  );
  const profile = (user: Actor) => ({
    user_id: user.id,
    gender: "LAKI_LAKI",
    start_date: "2026-01-01",
    end_date: "2028-12-31",
    level: "Al-Quran",
    monthly_fee: 100000,
    status: "AKTIF",
  });
  ids.student = String(
    (await writeCatalog(admin, "santri", profile(student))).id,
  );
  ids.other = String((await writeCatalog(admin, "santri", profile(other))).id);
  await writeCatalog(admin, "relasi-pengajar", {
    teacher_id: ids.teacher,
    student_id: ids.student,
  });
  await writeCatalog(admin, "relasi-wali", {
    parent_id: ids.parent,
    student_id: ids.student,
  });
  ids.program = String(
    (
      await writeCatalog(admin, "program", {
        name: "Program test",
        kind: "QURAN",
        active: true,
      })
    ).id,
  );
  await test("student A cannot read student B", async () => {
    const r = await listModule(student, "santri", new URLSearchParams());
    assert.equal(r.rows.length, 1);
    assert.equal(r.rows[0].id, ids.student);
    await denied(
      () =>
        listModule(
          student,
          "jurnal",
          new URLSearchParams({ student_id: ids.other }),
        ),
      404,
    );
  });
  await test("parent sees linked child only", async () => {
    const r = await listModule(parent, "santri", new URLSearchParams());
    assert.equal(r.rows.length, 1);
    await denied(
      () =>
        listModule(
          parent,
          "tagihan",
          new URLSearchParams({ student_id: ids.other }),
        ),
      404,
    );
  });
  await test("teacher cannot read financial data", async () => {
    await denied(
      () => listModule(teacher, "tagihan", new URLSearchParams()),
      403,
    );
    await denied(
      () => listModule(teacher, "paket", new URLSearchParams()),
      403,
    );
    const rows = await listModule(teacher, "santri", new URLSearchParams());
    assert.equal(rows.rows.length, 1);
    assert.ok(!Object.hasOwn(rows.rows[0], "monthly_fee"));
  });
  await test("treasurer receives billing identity only", async () => {
    await denied(
      () => listModule(finance, "jurnal", new URLSearchParams()),
      403,
    );
    const row = (await listModule(finance, "santri", new URLSearchParams()))
      .rows[0];
    assert.ok(!Object.hasOwn(row, "birth_date"));
    assert.ok(!Object.hasOwn(row, "guardian_name"));
  });
  const schedule = {
    teacher_id: ids.teacher,
    program_id: ids.program,
    student_ids: [ids.student],
    start_date: "2026-11-02",
    end_date: "2026-11-30",
    weekdays: [1],
    start_time: "16:00",
    duration_minutes: 30,
    meeting_url: "https://meet.google.com/abc-defg-hij",
    platform: "Google Meet",
  };
  await test("recurrence produces five actual Mondays", async () => {
    const r = await createSchedule(teacher, schedule);
    assert.equal(r.count, 5);
    const rows = (
      await listModule(teacher, "jadwal", new URLSearchParams(), true)
    ).rows;
    ids.lesson = String(
      rows.find((r) => String(r.starts_at).includes("Nov 02"))?.id ??
        rows.at(-1)!.id,
    );
  });
  await test("teacher cannot schedule another student", async () => {
    await denied(
      () => createSchedule(teacher, { ...schedule, student_ids: [ids.other] }),
      404,
    );
  });
  await test("overlapping schedule rejected atomically", async () => {
    await denied(() => createSchedule(admin, schedule), 409);
    assert.equal(
      Number(
        (await pool!.query("select count(*) from lesson_sessions")).rows[0]
          .count,
      ),
      5,
    );
  });
  const baseMonday = (() => {
    const d = new Date(`${jakartaDate()}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
    const fmt = (offsetDays: number) => {
      const x = new Date(d);
      x.setUTCDate(x.getUTCDate() + offsetDays);
      return x.toISOString().slice(0, 10);
    };
    return {
      prevMon5: fmt(-35),
      mon1: fmt(0),
      tue1: fmt(1),
      mon2: fmt(7),
      mon4: fmt(21),
    };
  })();
  ids.mon1 = baseMonday.mon1;
  ids.mon2 = baseMonday.mon2;
  await test("parallel schedules serialize resource checks", async () => {
    const s = {
      ...schedule,
      start_date: baseMonday.mon1,
      end_date: baseMonday.mon1,
      start_time: "10:00",
    };
    const results = await Promise.allSettled([
      createSchedule(admin, s),
      createSchedule(admin, s),
    ]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(results.filter((r) => r.status === "rejected").length, 1);
  });
  await test("recurring revision preserves history and rolls back conflicts", async () => {
    const original = await createSchedule(teacher, {
      ...schedule,
      start_date: baseMonday.prevMon5,
      end_date: baseMonday.mon4,
      start_time: "12:00",
    });
    const rule = await scheduleRule(teacher, String(original.id));
    assert.deepEqual(rule.student_ids, [ids.student]);
    await denied(() => scheduleRule(student, String(original.id)), 403);
    const revised = {
      ...schedule,
      rule_id: original.id,
      start_date: baseMonday.mon1,
      end_date: baseMonday.mon4,
      start_time: "10:00",
    };
    await denied(() => reviseSchedule(teacher, revised), 409);
    assert.equal(
      (
        await pool!.query(
          "select count(*)::int n from lesson_sessions where rule_id=$1 and status='TERJADWAL'",
          [original.id],
        )
      ).rows[0].n,
      9,
    );
    const result = await reviseSchedule(teacher, {
      ...revised,
      start_time: "13:00",
    });
    assert.equal(result.replaced, 4);
    assert.equal(result.count, 4);
    assert.equal(
      (
        await pool!.query(
          "select count(*)::int n from lesson_sessions where rule_id=$1 and status='TERJADWAL'",
          [original.id],
        )
      ).rows[0].n,
      5,
    );
    await denied(
      () => reviseSchedule(teacher, { ...revised, start_time: "14:00" }),
      409,
    );
    ids.rule = String(result.id);
  });
  await test("date filters use Jakarta calendar and reject inverted range", async () => {
    const result = await listModule(
      teacher,
      "jadwal",
      new URLSearchParams({ from: baseMonday.mon1, to: baseMonday.mon1 }),
      true,
    );
    assert.ok(result.rows.length > 0);
    assert.ok(
      result.rows.every((r) =>
        new Date(String(r.starts_at)).toISOString().startsWith(baseMonday.mon1),
      ),
    );
    await denied(
      () =>
        listModule(
          teacher,
          "jadwal",
          new URLSearchParams({ from: baseMonday.tue1, to: baseMonday.mon1 }),
        ),
      400,
    );
  });
  await test("academic combined filters preserve ownership", async () => {
    const filtered = await listModule(
      student,
      "jadwal",
      new URLSearchParams({
        teacher_id: ids.teacher,
        program_id: ids.program,
        from: baseMonday.mon1,
        to: baseMonday.mon1,
      }),
      true,
    );
    assert.ok(filtered.rows.length > 0);
    const empty = await listModule(
      student,
      "jadwal",
      new URLSearchParams({ teacher_id: randomUUID() }),
    );
    assert.equal(empty.total, 0);
    await denied(
      () => listModule(teacher, "otomatisasi", new URLSearchParams()),
      403,
    );
    assert.equal(
      (await listModule(admin, "otomatisasi", new URLSearchParams())).total,
      0,
    );
  });
  const journal = {
    session_id: ids.lesson,
    student_id: ids.student,
    attendance: "HADIR",
    material: "Al Fatihah",
    reading_type: "QURAN",
    last_reading: "Al Fatihah ayat 7",
    category: "Baik",
    status: "DRAFT",
    scores: { tajwid: 4, makhraj: 3 },
  };
  await test("treasurer cannot write grades", async () => {
    await denied(() => saveJournal(finance, journal), 403);
  });
  await test("student cannot change own attendance", async () => {
    await denied(() => saveJournal(student, journal), 403);
  });
  await test("bulk attendance validates roster and rolls back invalid participants", async () => {
    assert.equal((await lessonRoster(teacher, ids.lesson)).length, 1);
    await denied(
      () =>
        saveAttendance(teacher, {
          session_id: ids.lesson,
          records: [
            { student_id: ids.student, status: "HADIR" },
            { student_id: ids.other, status: "HADIR" },
          ],
        }),
      404,
    );
    assert.equal(
      Number(
        (await pool!.query("select count(*) from attendance_records")).rows[0]
          .count,
      ),
      0,
    );
    await saveAttendance(teacher, {
      session_id: ids.lesson,
      records: [{ student_id: ids.student, status: "HADIR" }],
    });
  });
  await test("journal and attendance upsert, draft is private", async () => {
    await saveJournal(teacher, journal);
    assert.equal(
      (await listModule(student, "jurnal", new URLSearchParams())).rows.length,
      0,
    );
    await saveJournal(teacher, { ...journal, status: "PUBLISHED" });
    assert.equal(
      (await listModule(student, "jurnal", new URLSearchParams())).rows.length,
      1,
    );
    assert.equal(
      Number(
        (await pool!.query("select count(*) from attendance_records")).rows[0]
          .count,
      ),
      1,
    );
  });
  await test("journal edit returns previous scores and keeps one assessment per indicator", async () => {
    const before = (await listModule(teacher, "jurnal", new URLSearchParams()))
      .rows[0];
    assert.deepEqual(before.scores, { tajwid: 4, makhraj: 3 });
    assert.equal(before.attendance, "HADIR");
    await saveJournal(
      teacher,
      { ...journal, status: "PUBLISHED", scores: { tajwid: 5, makhraj: 4 } },
      String(before.id),
    );
    const after = (await listModule(teacher, "jurnal", new URLSearchParams()))
      .rows[0];
    assert.equal(after.id, before.id);
    assert.deepEqual(after.scores, { tajwid: 5, makhraj: 4 });
    ids.journal = String(after.id);
  });
  await test("canceled lessons excluded from attendance", async () => {
    const lesson = (
      await pool!.query(
        "select id from lesson_sessions where id<>$1 order by starts_at limit 1",
        [ids.lesson],
      )
    ).rows[0].id;
    await saveJournal(teacher, {
      ...journal,
      session_id: lesson,
      attendance: "ALFA",
      status: "PUBLISHED",
    });
    await changeLesson(teacher, { id: lesson, action: "CANCEL" });
    const d = await dashboardData(student, "2026-11");
    assert.deepEqual(d.attendance, { present: 1, total: 1 });
  });
  const evaluation = {
    student_id: ids.student,
    teacher_id: ids.teacher,
    period_start: "2026-11-01",
    period_end: "2026-11-30",
    type: "BULANAN",
    material: "Al Fatihah",
    scores: { tajwid: 4 },
    status: "DRAFT",
  };
  await test("evaluation publication and immutable report snapshot", async () => {
    ids.evaluation = String((await saveEvaluation(teacher, evaluation)).id);
    assert.equal(
      (await listModule(parent, "evaluasi", new URLSearchParams())).rows.length,
      0,
    );
    await saveEvaluation(
      teacher,
      { ...evaluation, status: "PUBLISHED" },
      ids.evaluation,
    );
    ids.report = String(
      (
        await publishReport(teacher, {
          evaluation_id: ids.evaluation,
          title: "Rapor November",
          publish: true,
        })
      ).id,
    );
    await saveEvaluation(
      teacher,
      { ...evaluation, material: "Materi diperbarui", status: "PUBLISHED" },
      ids.evaluation,
    );
    const row = (await listModule(student, "rapor", new URLSearchParams()))
      .rows[0];
    assert.equal(
      (row.snapshot as { evaluation: { material: string } }).evaluation
        .material,
      "Al Fatihah",
    );
    await denied(
      () =>
        publishReport(teacher, {
          id: ids.report,
          evaluation_id: ids.evaluation,
          title: "Overwrite",
          publish: true,
        }),
      409,
    );
  });
  await test("monthly invoices concurrent and idempotent", async () => {
    await Promise.all([
      generateInvoices("2026-11", admin.id),
      generateInvoices("2026-11", admin.id),
    ]);
    assert.equal(
      Number(
        (
          await pool!.query(
            "select count(*) from invoices where period='2026-11'",
          )
        ).rows[0].count,
      ),
      2,
    );
    ids.invoice = (
      await pool!.query(
        "select id from invoices where student_id=$1 and period='2026-11'",
        [ids.student],
      )
    ).rows[0].id;
    ids.otherInvoice = (
      await pool!.query(
        "select id from invoices where student_id=$1 and period='2026-11'",
        [ids.other],
      )
    ).rows[0].id;
  });
  const payment = (amount: number) => ({
    invoice_id: ids.invoice,
    amount,
    paid_at: new Date().toISOString(),
    method: "TRANSFER",
    reference: randomUUID(),
    idempotency_key: randomUUID(),
  });
  await test("parent cannot pay another child invoice", async () => {
    await denied(
      () =>
        recordPayment(parent, {
          ...payment(1000),
          invoice_id: ids.otherInvoice,
        }),
      404,
    );
  });
  await test("confirmation does not change paid balance; verified partial payment does", async () => {
    const data = payment(40000);
    ids.payment = String((await recordPayment(parent, data)).id);
    assert.equal(String((await recordPayment(parent, data)).id), ids.payment);
    assert.equal(
      (
        await pool!.query("select paid from invoices where id=$1", [
          ids.invoice,
        ])
      ).rows[0].paid,
      0,
    );
    await verifyPayment(finance, ids.payment, true);
    assert.equal(
      (
        await pool!.query("select paid from invoices where id=$1", [
          ids.invoice,
        ])
      ).rows[0].paid,
      40000,
    );
  });
  await test("parallel verification cannot overpay", async () => {
    const a = await recordPayment(parent, payment(60000)),
      b = await recordPayment(parent, payment(60000));
    const r = await Promise.allSettled([
      verifyPayment(finance, String(a.id), true),
      verifyPayment(finance, String(b.id), true),
    ]);
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
    const inv = (
      await pool!.query("select paid,status from invoices where id=$1", [
        ids.invoice,
      ])
    ).rows[0];
    assert.equal(inv.paid, 100000);
    assert.equal(inv.status, "LUNAS");
  });
  await test("duplicate student-period rejected", async () => {
    await assert.rejects(() =>
      createInvoice(finance, {
        student_id: ids.student,
        period: "2026-11",
        amount: 100000,
        discount: 0,
        due_date: "2026-11-10",
      }),
    );
  });
  await test("notifications deduplicate and settled invoice skips sending", async () => {
    await getDb().transaction(async (tx) => {
      await queueForStudent(
        tx,
        ids.student,
        "PAYMENT_REMINDER",
        "test-settled",
        { period: "2026-11" },
        { invoiceId: ids.invoice },
      );
      await queueForStudent(
        tx,
        ids.student,
        "PAYMENT_REMINDER",
        "test-settled",
        { period: "2026-11" },
        { invoiceId: ids.invoice },
      );
    });
    assert.equal(
      Number(
        (
          await pool!.query(
            "select count(*) from notification_jobs where idempotency_key like 'test-settled:%'",
          )
        ).rows[0].count,
      ),
      2,
    );
    await pool!.query(
      "update notification_jobs set status='SKIPPED' where idempotency_key not like 'test-settled:%'",
    );
    for (const user of [student, parent])
      await pool!.query(
        "insert into notification_consents(user_id,phone,granted,source) values($1,'+6281234567890',true,'TEST')",
        [user.id],
      );
    await pool!.query(
      "insert into notification_templates(kind,name,body,enabled) values('PAYMENT_REMINDER','test_template','Test only',true)",
    );
    process.env.WHATSAPP_ENABLED = "true";
    process.env.WHATSAPP_API_VERSION = "v99.0";
    process.env.WHATSAPP_ACCESS_TOKEN = "test-only";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "test-only";
    process.env.WHATSAPP_APP_SECRET = "test-only";
    let sent = 0;
    const provider: NotificationProvider = {
      send: async () => {
        sent++;
        return { messageId: randomUUID() };
      },
    };
    await processQueue(provider);
    assert.equal(sent, 0);
  });
  await test("concurrent queue consumers claim once", async () => {
    await getDb().transaction((tx) =>
      queueForStudent(tx, ids.student, "PAYMENT_REMINDER", "test-open", {
        period: "2026-12",
      }),
    );
    let sent = 0;
    const provider: NotificationProvider = {
      send: async () => {
        sent++;
        return { messageId: randomUUID() };
      },
    };
    await Promise.all([processQueue(provider), processQueue(provider)]);
    assert.equal(sent, 2);
  });
  await test("ambiguous provider outcome is quarantined", async () => {
    await getDb().transaction((tx) =>
      queueForStudent(tx, ids.student, "PAYMENT_REMINDER", "test-unknown", {}),
    );
    let sent = 0;
    const provider: NotificationProvider = {
      send: async () => {
        sent++;
        return { ambiguous: true, error: "TEST_TIMEOUT" };
      },
    };
    await processQueue(provider);
    await processQueue(provider);
    assert.equal(sent, 2);
    assert.equal(
      Number(
        (
          await pool!.query(
            "select count(*) from notification_jobs where idempotency_key like 'test-unknown:%' and status='UNKNOWN'",
          )
        ).rows[0].count,
      ),
      2,
    );
  });
  await test("revoked parent relationship cancels pending delivery", async () => {
    await getDb().transaction((tx) =>
      queueForStudent(tx, ids.student, "PAYMENT_REMINDER", "test-unlinked", {}),
    );
    await pool!.query(
      "delete from parent_students where parent_id=$1 and student_id=$2",
      [ids.parent, ids.student],
    );
    let sent = 0;
    const provider: NotificationProvider = {
      send: async () => {
        sent++;
        return { messageId: randomUUID() };
      },
    };
    await processQueue(provider);
    assert.equal(sent, 1);
    assert.equal(
      Number(
        (
          await pool!.query(
            "select count(*) from notification_jobs where idempotency_key like 'test-unlinked:%' and error='RECIPIENT_RELATION_REVOKED'",
          )
        ).rows[0].count,
      ),
      1,
    );
    await writeCatalog(admin, "relasi-wali", {
      parent_id: ids.parent,
      student_id: ids.student,
    });
  });
  process.env.WHATSAPP_ENABLED = "false";
  console.log(`Integration checks passed: ${passed}`);
  if (process.argv.includes("--e2e")) {
    const env = {
      ...process.env,
      FONNTE_TOKEN: "",
      WHATSAPP_GATEWAY_URL: "",
      WHATSAPP_GATEWAY_TOKEN: "",
      WHATSAPP_ENABLED: "false",
      E2E_PASSWORD: pass,
      E2E_IDS: JSON.stringify(ids),
    };
    server = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "-p", "3100"],
      { env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true },
    );
    server.stdout?.on("data", (b) => {
      const message = String(b);
      if (!message.includes("http")) process.stdout.write(message);
    });
    server.stderr?.on("data", (b) => process.stderr.write(b));
    let ready = false;
    for (let i = 0; i < 90; i++) {
      try {
        const r = await fetch("http://localhost:3100/login");
        if (r.ok) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 1000));
    }
    if (!ready) throw new Error("Production server not ready");
    await new Promise<void>((resolve, reject) => {
      const p = spawn(
        process.execPath,
        [
          "node_modules/@playwright/test/cli.js",
          "test",
          ...(process.argv.includes("--visual-only")
            ? ["tests/e2e/visual.spec.ts"]
            : process.argv.includes("--registration-only")
              ? ["tests/e2e/registration-address.spec.ts"]
            : process.argv.includes("--mobile-only")
              ? ["tests/e2e/mobile-devices.spec.ts"]
              : []),
        ],
        { env, stdio: "inherit", windowsHide: true },
      );
      p.on("exit", (code) =>
        code === 0 ? resolve() : reject(new Error("E2E failed")),
      );
    });
  }
}
main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : "Integration failed");
    if (
      e instanceof Error &&
      e.cause &&
      typeof e.cause === "object" &&
      "code" in e.cause
    )
      console.error("Database error code:", e.cause.code);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (server) {
      const stopped = new Promise<void>((resolve) =>
        server!.once("exit", () => resolve()),
      );
      server.kill();
      await stopped;
    }
    await closeDb();
    if (pool) await pool.end();
    if (cluster) await cluster.stop();
    console.log(
      "Isolated test server stopped. Test database retained under .local/ for local debugging.",
    );
  });
