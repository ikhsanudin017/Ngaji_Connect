import { sql } from "drizzle-orm";
import { getDb, type Executor, type Transaction } from "@/db";
import { type Actor, occurrences, jakartaDate } from "@/lib/domain";
import {
  requireLesson,
  requireStudent,
  teacherId,
  teachingRoles,
  studentScope,
} from "@/lib/access";
import { fail } from "@/lib/errors";
import {
  scheduleSchema,
  journalSchema,
  evaluationSchema,
  uuid,
} from "@/lib/validation";
import { insertRow, updateRow } from "@/lib/sql";
import { audit } from "@/lib/auth";
import { queueForStudent } from "./notifications";
import { z } from "zod";

function requireTeaching(actor: Actor) {
  if (!teachingRoles.includes(actor.role as (typeof teachingRoles)[number]))
    fail(403, "Akses pengajar diperlukan");
}
async function lockResources(
  db: Executor,
  teacher: string,
  students: string[],
) {
  for (const key of [
    `teacher:${teacher}`,
    ...students.map((s) => `student:${s}`),
  ].sort())
    await db.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${key},0))`,
    );
}
async function checkConflict(
  db: Executor,
  teacher: string,
  students: string[],
  start: Date,
  end: Date,
  exclude?: string,
) {
  const conflict =
    await db.execute(sql`select l.id from lesson_sessions l where l.status not in ('DIBATALKAN','DIJADWALKAN_ULANG') and l.starts_at<${end} and l.ends_at>${start}
 and (${exclude ?? null}::uuid is null or l.id<>${exclude ?? null}::uuid) and (l.teacher_id=${teacher} or exists(select 1 from lesson_participants p where p.session_id=l.id and p.student_id in (${sql.join(
   students.map((s) => sql`${s}`),
   sql`, `,
 )}))) limit 1`);
  if (conflict.rows.length)
    fail(
      409,
      "Jadwal bentrok dengan pertemuan pengajar atau santri yang sudah ada",
    );
}
export async function createSchedule(
  actor: Actor,
  input: unknown,
  transaction?: Transaction,
) {
  requireTeaching(actor);
  const data = scheduleSchema.parse(input);
  if (new Set(data.student_ids).size !== data.student_ids.length)
    fail(400, "Daftar santri mengandung duplikasi");
  const run = async (tx: Transaction) => {
    const teacher = await teacherId(actor, data.teacher_id, tx);
    if (actor.role === "PENGAJAR" && teacher !== data.teacher_id)
      fail(403, "Anda hanya dapat mengatur jadwal sendiri");
    if (
      !(
        await tx.execute(
          sql`select id from programs where id=${data.program_id} and active`,
        )
      ).rows.length
    )
      fail(400, "Program tidak aktif atau tidak ditemukan");
    if (data.class_id) {
      const cls = (
        await tx.execute(
          sql`select id from classes where id=${data.class_id} and program_id=${data.program_id} and active`,
        )
      ).rows[0];
      if (!cls) fail(400, "Kelas dan program tidak cocok");
      if (
        actor.role === "PENGAJAR" &&
        !(
          await tx.execute(
            sql`select id from teacher_classes where teacher_id=${teacher} and class_id=${data.class_id}`,
          )
        ).rows.length
      )
        fail(403, "Kelas bukan tanggung jawab Anda");
    }
    const students = (
      await tx.execute(
        sql`select s.id,s.start_date,s.end_date,s.status from student_profiles s where s.id in (${sql.join(
          data.student_ids.map((id) => sql`${id}`),
          sql`, `,
        )}) and ${studentScope(actor, sql`s.id`)}`,
      )
    ).rows;
    if (students.length !== data.student_ids.length)
      fail(404, "Santri tidak ditemukan atau tidak dapat diakses");
    for (const p of students) {
      if (
        p.status !== "AKTIF" ||
        data.start_date < String(p.start_date) ||
        (p.end_date && data.end_date > String(p.end_date))
      )
        fail(400, "Jadwal harus berada dalam periode program santri aktif");
    }
    if (data.class_id) {
      const members = (
        await tx.execute(
          sql`select student_id from class_members where class_id=${data.class_id} and student_id in (${sql.join(
            data.student_ids.map((id) => sql`${id}`),
            sql`, `,
          )})`,
        )
      ).rows;
      if (members.length !== students.length)
        fail(400, "Santri bukan anggota kelas");
    }
    await lockResources(tx, teacher, data.student_ids);
    const holidayRows = await tx.execute(
      sql`select date from holidays where date between ${data.start_date} and ${data.end_date}`,
    );
    const dates = occurrences(
      data.start_date,
      data.end_date,
      data.weekdays,
      data.start_time,
      data.duration_minutes,
      holidayRows.rows.map((r) => String(r.date)),
    );
    if (!dates.length)
      fail(400, "Tidak ada pertemuan pada hari/periode yang dipilih");
    for (const student of students) {
      const end = student.end_date;
      if (
        end &&
        dates.some(
          (d) => d.endsAt > new Date(`${String(end)}T23:59:59.999+07:00`),
        )
      )
        fail(400, "Jam selesai pertemuan melewati akhir program santri");
    }
    const proposed = sql.join(
      dates.map(
        (d) => sql`(${d.startsAt}::timestamptz,${d.endsAt}::timestamptz)`,
      ),
      sql`, `,
    );
    const conflicts = await tx.execute(
      sql`with proposed(starts_at,ends_at) as (values ${proposed}) select l.id from lesson_sessions l join proposed p on l.starts_at<p.ends_at and l.ends_at>p.starts_at where l.status not in ('DIBATALKAN','DIJADWALKAN_ULANG') and (l.teacher_id=${teacher} or exists(select 1 from lesson_participants lp where lp.session_id=l.id and lp.student_id in (${sql.join(
        data.student_ids.map((id) => sql`${id}`),
        sql`, `,
      )}))) limit 1`,
    );
    if (conflicts.rows.length)
      fail(
        409,
        "Jadwal bentrok dengan pertemuan pengajar atau santri yang sudah ada",
      );
    const rule = await insertRow(tx, "schedule_rules", {
      teacher_id: teacher,
      program_id: data.program_id,
      class_id: data.class_id,
      weekdays: data.weekdays,
      start_date: data.start_date,
      end_date: data.end_date,
      start_time: data.start_time,
      duration_minutes: data.duration_minutes,
      meeting_url: data.meeting_url,
      created_by: actor.id,
    });
    await tx.execute(
      sql`insert into lesson_sessions(rule_id,teacher_id,program_id,class_id,starts_at,ends_at,meeting_url,platform,notes,created_by) values ${sql.join(
        dates.map(
          (d) =>
            sql`(${rule.id},${teacher},${data.program_id},${data.class_id ?? null},${d.startsAt},${d.endsAt},${data.meeting_url},${data.platform},${data.notes ?? null},${actor.id})`,
        ),
        sql`, `,
      )}`,
    );
    await tx.execute(
      sql`insert into lesson_participants(session_id,student_id) select l.id,s.student_id::uuid from lesson_sessions l cross join (values ${sql.join(
        data.student_ids.map((id) => sql`(${id})`),
        sql`, `,
      )}) s(student_id) where l.rule_id=${rule.id}`,
    );
    await audit(
      tx,
      actor.id,
      "SCHEDULE_GENERATED",
      "schedule_rules",
      String(rule.id),
      { count: dates.length },
    );
    return { id: rule.id, count: dates.length };
  };
  return transaction ? run(transaction) : getDb().transaction(run);
}
export async function scheduleRule(actor: Actor, id: string) {
  requireTeaching(actor);
  uuid.parse(id);
  const rule = (
    await getDb().execute(
      sql`select r.*,(select platform from lesson_sessions where rule_id=r.id order by starts_at limit 1) as platform,(select notes from lesson_sessions where rule_id=r.id order by starts_at limit 1) as notes from schedule_rules r where r.id=${id}`,
    )
  ).rows[0];
  if (!rule) fail(404, "Pola jadwal tidak ditemukan");
  if (
    actor.role !== "SUPER_ADMIN" &&
    rule.teacher_id !== (await teacherId(actor))
  )
    fail(403, "Pola jadwal bukan tanggung jawab Anda");
  if (!rule.active)
    fail(409, "Pola ini sudah diganti. Buka pertemuan dari pola terbaru.");
  const students = (
    await getDb().execute(
      sql`select distinct p.student_id from lesson_participants p join lesson_sessions l on l.id=p.session_id where l.rule_id=${id}`,
    )
  ).rows;
  return {
    ...rule,
    student_ids: students.map((r) => r.student_id),
    weekdays: (rule.weekdays as number[]).map(String),
  };
}
export async function reviseSchedule(actor: Actor, input: unknown) {
  requireTeaching(actor);
  const data = scheduleSchema.extend({ rule_id: uuid }).parse(input);
  if (data.start_date <= jakartaDate())
    fail(
      400,
      "Perubahan pola berlaku paling cepat besok agar riwayat pertemuan tidak berubah",
    );
  return getDb().transaction(async (tx) => {
    const rule = (
      await tx.execute(
        sql`select * from schedule_rules where id=${data.rule_id}`,
      )
    ).rows[0];
    if (!rule) fail(404, "Pola jadwal tidak ditemukan");
    if (
      actor.role !== "SUPER_ADMIN" &&
      rule.teacher_id !== (await teacherId(actor, undefined, tx))
    )
      fail(403, "Pola jadwal bukan tanggung jawab Anda");
    const oldStudents = (
      await tx.execute(
        sql`select distinct p.student_id from lesson_participants p join lesson_sessions l on l.id=p.session_id where l.rule_id=${data.rule_id}`,
      )
    ).rows.map((r) => String(r.student_id));
    const keys = [
      ...new Set([
        `teacher:${rule.teacher_id}`,
        `teacher:${data.teacher_id}`,
        ...[...oldStudents, ...data.student_ids].map((id) => `student:${id}`),
      ]),
    ].sort();
    for (const key of keys)
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${key},0))`,
      );
    const locked = (
      await tx.execute(
        sql`select active from schedule_rules where id=${data.rule_id} for update`,
      )
    ).rows[0];
    if (!locked.active)
      fail(409, "Pola ini sudah diganti. Buka pertemuan dari pola terbaru.");
    const affected = (
      await tx.execute(
        sql`update lesson_sessions set status='DIJADWALKAN_ULANG',updated_at=now() where rule_id=${data.rule_id} and status='TERJADWAL' and (starts_at at time zone 'Asia/Jakarta')::date>=${data.start_date}::date returning id`,
      )
    ).rows;
    const replacement = await createSchedule(actor, data, tx);
    await tx.execute(
      sql`update schedule_rules set active=false,updated_at=now() where id=${data.rule_id}`,
    );
    for (const student of oldStudents)
      await queueForStudent(
        tx,
        student,
        "LESSON_RESCHEDULED",
        `rule-revised:${data.rule_id}`,
        { portal: "/dashboard/jadwal" },
      );
    await audit(
      tx,
      actor.id,
      "SCHEDULE_RULE_REVISED",
      "schedule_rules",
      data.rule_id,
      {
        replacement: replacement.id,
        occurrencesReplaced: affected.length,
        effectiveDate: data.start_date,
      },
    );
    return { ...replacement, replaced: affected.length };
  });
}
export async function changeLesson(actor: Actor, input: unknown) {
  requireTeaching(actor);
  const data = z
    .object({
      id: uuid,
      action: z.enum(["CANCEL", "COMPLETE", "RESCHEDULE"]),
      starts_at: z.iso.datetime({ offset: true }).optional(),
      ends_at: z.iso.datetime({ offset: true }).optional(),
    })
    .parse(input);
  return getDb().transaction(async (tx) => {
    const lesson = await requireLesson(actor, data.id, tx, true);
    const participants = (
      await tx.execute(
        sql`select student_id from lesson_participants where session_id=${data.id}`,
      )
    ).rows.map((r) => String(r.student_id));
    await lockResources(tx, String(lesson.teacher_id), participants);
    await tx.execute(
      sql`select id from lesson_sessions where id=${data.id} for update`,
    );
    const fresh = await requireLesson(actor, data.id, tx, true);
    if (
      ["DIBATALKAN", "DIJADWALKAN_ULANG", "SELESAI"].includes(
        String(fresh.status),
      )
    )
      fail(409, "Pertemuan sudah ditutup");
    if (data.action === "COMPLETE") {
      if (new Date(String(lesson.starts_at)) > new Date())
        fail(400, "Pertemuan belum dimulai");
    }
    let replacement: Record<string, unknown> | undefined;
    if (data.action === "RESCHEDULE") {
      if (!data.starts_at || !data.ends_at)
        fail(400, "Waktu pengganti diperlukan");
      const start = new Date(data.starts_at),
        end = new Date(data.ends_at);
      if (end <= start || +end - +start > 240 * 60000)
        fail(400, "Durasi tidak valid");
      for (const student of participants) {
        const profile = (
          await tx.execute(
            sql`select id from student_profiles where id=${student} and status='AKTIF' and start_date<=(${start}::timestamptz at time zone 'Asia/Jakarta')::date and (end_date is null or end_date>=(${end}::timestamptz at time zone 'Asia/Jakarta')::date)`,
          )
        ).rows[0];
        if (!profile) fail(400, "Jadwal di luar periode program santri");
      }
      await checkConflict(
        tx,
        String(lesson.teacher_id),
        participants,
        start,
        end,
        data.id,
      );
      replacement = await insertRow(tx, "lesson_sessions", {
        teacher_id: lesson.teacher_id,
        program_id: lesson.program_id,
        class_id: lesson.class_id,
        starts_at: start,
        ends_at: end,
        meeting_url: lesson.meeting_url,
        platform: lesson.platform,
        notes: lesson.notes,
        replaces_id: lesson.id,
        created_by: actor.id,
      });
      for (const student of participants)
        await tx.execute(
          sql`insert into lesson_participants(session_id,student_id) values(${replacement.id},${student})`,
        );
    }
    await updateRow(tx, "lesson_sessions", data.id, {
      status:
        data.action === "CANCEL"
          ? "DIBATALKAN"
          : data.action === "COMPLETE"
            ? "SELESAI"
            : "DIJADWALKAN_ULANG",
    });
    if (data.action !== "COMPLETE")
      for (const student of participants)
        await queueForStudent(
          tx,
          student,
          data.action === "CANCEL" ? "LESSON_CANCELLED" : "LESSON_RESCHEDULED",
          `lesson:${data.id}:${data.action}`,
          { portal: "/dashboard/jadwal" },
          { sessionId: String(replacement?.id ?? data.id) },
        );
    await audit(
      tx,
      actor.id,
      `LESSON_${data.action}`,
      "lesson_sessions",
      data.id,
    );
    return { id: replacement?.id ?? data.id };
  });
}
export async function saveJournal(actor: Actor, input: unknown, id?: string) {
  requireTeaching(actor);
  const data = journalSchema.parse(input);
  return getDb().transaction(async (tx) => {
    const lesson = await requireLesson(actor, data.session_id, tx, true);
    await tx.execute(
      sql`select id from lesson_sessions where id=${data.session_id} for update`,
    );
    const current = await requireLesson(actor, data.session_id, tx, true);
    if (["DIBATALKAN", "DIJADWALKAN_ULANG"].includes(String(current.status)))
      fail(409, "Pertemuan dibatalkan atau diganti");
    if (new Date(String(lesson.starts_at)) > new Date())
      fail(400, "Pertemuan belum dimulai");
    await requireStudent(actor, data.student_id, tx);
    if (
      !(
        await tx.execute(
          sql`select student_id from lesson_participants where session_id=${data.session_id} and student_id=${data.student_id}`,
        )
      ).rows.length
    )
      fail(400, "Santri bukan peserta pertemuan");
    await tx.execute(
      sql`insert into attendance_records(session_id,student_id,teacher_id,status,notes) values(${data.session_id},${data.student_id},${lesson.teacher_id},${data.attendance},${data.attendance_notes ?? null}) on conflict(session_id,student_id) do update set status=excluded.status,notes=excluded.notes,updated_at=now()`,
    );
    const {
      scores,
      attendance: _attendance,
      attendance_notes: _notes,
      ...journal
    } = data;
    void _attendance;
    void _notes;
    const existing = (
      await tx.execute(
        sql`select id from learning_records where session_id=${data.session_id} and student_id=${data.student_id}`,
      )
    ).rows[0];
    if (id && existing?.id !== id)
      fail(404, "Jurnal tidak ditemukan untuk peserta dan pertemuan ini");
    const values = {
      ...journal,
      teacher_id: lesson.teacher_id,
      program_id: lesson.program_id,
      published_at: data.status === "PUBLISHED" ? new Date() : null,
    };
    const record = existing
      ? await updateRow(tx, "learning_records", String(existing.id), values)
      : await insertRow(tx, "learning_records", values);
    await tx.execute(
      sql`delete from assessment_scores where learning_record_id=${record.id}`,
    );
    for (const [indicator, score] of Object.entries(scores))
      await insertRow(tx, "assessment_scores", {
        learning_record_id: record.id,
        indicator,
        score,
      });
    await audit(
      tx,
      actor.id,
      "JOURNAL_SAVED",
      "learning_records",
      String(record.id),
    );
    return { id: record.id };
  });
}
export async function lessonRoster(actor: Actor, id: string) {
  requireTeaching(actor);
  uuid.parse(id);
  await requireLesson(actor, id, getDb(), true);
  return (
    await getDb().execute(
      sql`select s.id as student_id,u.name,coalesce(a.status,'BELUM_DIABSEN') as status,a.notes from lesson_participants p join student_profiles s on s.id=p.student_id join users u on u.id=s.user_id left join attendance_records a on a.session_id=p.session_id and a.student_id=p.student_id where p.session_id=${id} order by u.name`,
    )
  ).rows;
}
export async function saveAttendance(actor: Actor, input: unknown) {
  requireTeaching(actor);
  const data = z
    .object({
      session_id: uuid,
      records: z
        .array(
          z.object({
            student_id: uuid,
            status: z.enum([
              "HADIR",
              "TERLAMBAT",
              "IZIN",
              "SAKIT",
              "ALFA",
              "BELUM_DIABSEN",
            ]),
            notes: z.string().max(1000).nullable().optional(),
          }),
        )
        .min(1)
        .max(100),
    })
    .parse(input);
  if (
    new Set(data.records.map((r) => r.student_id)).size !== data.records.length
  )
    fail(400, "Santri tercantum dua kali");
  return getDb().transaction(async (tx) => {
    await requireLesson(actor, data.session_id, tx, true);
    await tx.execute(
      sql`select id from lesson_sessions where id=${data.session_id} for update`,
    );
    const lesson = await requireLesson(actor, data.session_id, tx, true);
    if (["DIBATALKAN", "DIJADWALKAN_ULANG"].includes(String(lesson.status)))
      fail(409, "Pertemuan sudah dibatalkan atau diganti");
    if (new Date(String(lesson.starts_at)) > new Date())
      fail(400, "Pertemuan belum dimulai");
    for (const record of data.records) {
      await requireStudent(actor, record.student_id, tx);
      if (
        !(
          await tx.execute(
            sql`select student_id from lesson_participants where session_id=${data.session_id} and student_id=${record.student_id}`,
          )
        ).rows.length
      )
        fail(400, "Santri bukan peserta pertemuan");
      await tx.execute(
        sql`insert into attendance_records(session_id,student_id,teacher_id,status,notes) values(${data.session_id},${record.student_id},${lesson.teacher_id},${record.status},${record.notes ?? null}) on conflict(session_id,student_id) do update set status=excluded.status,notes=excluded.notes,updated_at=now()`,
      );
    }
    await audit(
      tx,
      actor.id,
      "ATTENDANCE_SAVED",
      "lesson_sessions",
      data.session_id,
      { count: data.records.length },
    );
    return { count: data.records.length };
  });
}
export async function saveEvaluation(
  actor: Actor,
  input: unknown,
  id?: string,
) {
  requireTeaching(actor);
  const data = evaluationSchema.parse(input);
  return getDb().transaction(async (tx) => {
    await requireStudent(actor, data.student_id, tx);
    const teacher = await teacherId(actor, data.teacher_id, tx);
    if (teacher !== data.teacher_id) fail(403, "Pengajar tidak sesuai");
    if (id) {
      const old = (
        await tx.execute(
          sql`select * from evaluations where id=${id} for update`,
        )
      ).rows[0];
      if (
        !old ||
        old.student_id !== data.student_id ||
        (actor.role !== "SUPER_ADMIN" && old.teacher_id !== teacher)
      )
        fail(404, "Evaluasi tidak ditemukan");
    }
    const row = id
      ? await updateRow(tx, "evaluations", id, data)
      : await insertRow(tx, "evaluations", data);
    if (data.status === "PUBLISHED")
      await queueForStudent(
        tx,
        data.student_id,
        "EVALUATION_PUBLISHED",
        `evaluation:${row.id}`,
        { portal: "/dashboard/evaluasi" },
      );
    await audit(
      tx,
      actor.id,
      "EVALUATION_SAVED",
      "evaluations",
      String(row.id),
    );
    return { id: row.id };
  });
}
export async function publishReport(actor: Actor, input: unknown) {
  requireTeaching(actor);
  const data = z
    .object({
      id: uuid.optional(),
      evaluation_id: uuid,
      title: z.string().min(1).max(160),
      publish: z.boolean(),
    })
    .parse(input);
  return getDb().transaction(async (tx) => {
    const evaluation = (
      await tx.execute(
        sql`select * from evaluations where id=${data.evaluation_id} for update`,
      )
    ).rows[0];
    if (!evaluation) fail(404, "Evaluasi tidak ditemukan");
    await requireStudent(actor, String(evaluation.student_id), tx);
    if (
      actor.role !== "SUPER_ADMIN" &&
      evaluation.teacher_id !== (await teacherId(actor, undefined, tx))
    )
      fail(403, "Evaluasi bukan milik Anda");
    if (data.publish && evaluation.status !== "PUBLISHED")
      fail(400, "Publikasikan evaluasi terlebih dahulu");
    const student = (
      await tx.execute(
        sql`select s.student_code,s.level,u.name from student_profiles s join users u on u.id=s.user_id where s.id=${evaluation.student_id}`,
      )
    ).rows[0];
    const teacher = (
      await tx.execute(
        sql`select u.name from teacher_profiles t join users u on u.id=t.user_id where t.id=${evaluation.teacher_id}`,
      )
    ).rows[0];
    const organization = (
      await tx.execute(
        sql`select name,address,principal,city,logo_url from organization_settings where id=1`,
      )
    ).rows[0] ?? { name: "NgajiConnect" };
    const attendance = (
      await tx.execute(
        sql`select a.status,count(*)::int as count from attendance_records a join lesson_sessions l on l.id=a.session_id where a.student_id=${evaluation.student_id} and (l.starts_at at time zone 'Asia/Jakarta')::date between ${evaluation.period_start} and ${evaluation.period_end} and l.status not in ('DIBATALKAN','DIJADWALKAN_ULANG') group by a.status`,
      )
    ).rows;
    const journal =
      (
        await tx.execute(
          sql`select r.last_reading,r.memorization,r.next_target from learning_records r join lesson_sessions l on l.id=r.session_id where r.student_id=${evaluation.student_id} and r.status='PUBLISHED' and l.status not in ('DIBATALKAN','DIJADWALKAN_ULANG') and (l.starts_at at time zone 'Asia/Jakarta')::date between ${evaluation.period_start} and ${evaluation.period_end} order by l.starts_at desc limit 1`,
        )
      ).rows[0] ?? {};
    const snapshot = {
      student,
      teacher,
      organization,
      attendance,
      session_count: Number(
        (
          await tx.execute(
            sql`select count(*)::int as count from lesson_sessions l join lesson_participants p on p.session_id=l.id where p.student_id=${evaluation.student_id} and (l.starts_at at time zone 'Asia/Jakarta')::date between ${evaluation.period_start} and ${evaluation.period_end} and l.status not in ('DIBATALKAN','DIJADWALKAN_ULANG')`,
          )
        ).rows[0].count,
      ),
      journal,
      evaluation,
      issued_at: new Date().toISOString(),
    };
    if (data.id) {
      const old = (
        await tx.execute(
          sql`select * from report_cards where id=${data.id} for update`,
        )
      ).rows[0];
      if (
        !old ||
        old.evaluation_id !== data.evaluation_id ||
        old.teacher_id !== evaluation.teacher_id
      )
        fail(404, "Draft rapor tidak ditemukan");
      if (old.status === "PUBLISHED")
        fail(409, "Rapor terbit tidak dapat diubah");
    }
    const reportData = {
      student_id: evaluation.student_id,
      teacher_id: evaluation.teacher_id,
      evaluation_id: evaluation.id,
      title: data.title,
      status: data.publish ? "PUBLISHED" : "DRAFT",
      snapshot,
      published_at: data.publish ? new Date() : null,
    };
    const row = data.id
      ? await updateRow(tx, "report_cards", data.id, reportData)
      : await insertRow(tx, "report_cards", reportData);
    if (data.publish)
      await queueForStudent(
        tx,
        String(evaluation.student_id),
        "REPORT_PUBLISHED",
        `report:${row.id}`,
        { portal: "/dashboard/rapor" },
      );
    await audit(
      tx,
      actor.id,
      data.publish ? "REPORT_PUBLISHED" : "REPORT_DRAFT",
      "report_cards",
      String(row.id),
    );
    return { id: row.id };
  });
}


export async function resetAttendance(actor: Actor, id: string) {
  requireTeaching(actor);
  const row = (await getDb().execute(sql`select session_id,student_id from attendance_records where id=${uuid.parse(id)}`)).rows[0];
  if (!row) fail(404, "Absensi tidak ditemukan");
  return saveAttendance(actor, {
    session_id: row.session_id,
    records: [{ student_id: row.student_id, status: "BELUM_DIABSEN", notes: null }],
  });
}
