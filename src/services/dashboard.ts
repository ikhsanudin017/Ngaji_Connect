import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { type Actor, jakartaDate, periodSchema } from "@/lib/domain";
import { requireStudent, studentScope } from "@/lib/access";
import { listModule, queryModule } from "./catalog";
export async function dashboardData(
  actor: Actor,
  period = jakartaDate().slice(0, 7),
  student?: string,
) {
  periodSchema.parse(period);
  const db = getDb();
  if (student) await requireStudent(actor, student);
  const scope = sql`${studentScope(actor, sql`s.id`)} ${student ? sql`and s.id=${student}` : sql``}`;
  const first = `${period}-01`;
  const students = (
    await db.execute(
      sql`select count(*)::int as total,count(*) filter(where s.status='AKTIF')::int as active,count(*) filter(where s.status='NONAKTIF')::int as inactive from student_profiles s where ${scope}`,
    )
  ).rows[0];
  const data: Record<string, unknown> = { students, period };
  const params = new URLSearchParams(student ? { student_id: student } : {});
  if (actor.role !== "BENDAHARA") {
    const attendance = (
      await db.execute(
        sql`select count(*) filter(where a.status in ('HADIR','TERLAMBAT'))::int as present,count(*) filter(where a.status<>'BELUM_DIABSEN')::int as total from attendance_records a join student_profiles s on s.id=a.student_id join lesson_sessions l on l.id=a.session_id where ${scope} and (l.starts_at at time zone 'Asia/Jakarta')::date>=${first}::date and (l.starts_at at time zone 'Asia/Jakarta')::date<${first}::date+interval '1 month' and l.status not in ('DIBATALKAN','DIJADWALKAN_ULANG')`,
      )
    ).rows[0];
    data.attendance = attendance;
    const lessons = queryModule(actor, "jadwal");
    const lessonScope = sql`${lessons.where} ${student ? sql`and exists(select 1 from lesson_participants sp where sp.session_id=r.id and sp.student_id=${student})` : sql``}`;
    data.upcoming = (
      await db.execute(
        sql`select ${lessons.select} from ${lessons.from} where ${lessonScope} and r.starts_at>now() and r.status='TERJADWAL' order by r.starts_at limit 4`,
      )
    ).rows;
    const lessonCounts = (
      await db.execute(
        sql`select count(*) filter(where (r.starts_at at time zone 'Asia/Jakarta')::date=${jakartaDate()}::date)::int as today,count(*) filter(where (r.starts_at at time zone 'Asia/Jakarta')::date>=${first}::date and (r.starts_at at time zone 'Asia/Jakarta')::date<${first}::date+interval '1 month')::int as period,count(*) filter(where (r.starts_at at time zone 'Asia/Jakarta')>=date_trunc('week',now() at time zone 'Asia/Jakarta') and (r.starts_at at time zone 'Asia/Jakarta')<date_trunc('week',now() at time zone 'Asia/Jakarta')+interval '1 week')::int as week from ${lessons.from} where ${lessonScope} and r.status not in ('DIBATALKAN','DIJADWALKAN_ULANG')`,
      )
    ).rows[0];
    data.todayCount = lessonCounts.today;
    data.periodSessions = lessonCounts.period;
    data.weekCount = lessonCounts.week;
    data.journals = (
      await listModule(
        actor,
        "jurnal",
        new URLSearchParams({
          ...Object.fromEntries(params),
          status: "PUBLISHED",
        }),
      )
    ).rows
      .sort(
        (a, b) =>
          +new Date(String(b.starts_at)) - +new Date(String(a.starts_at)),
      )
      .slice(0, 4);
    data.attendanceChart = (
      await db.execute(
        sql`select to_char(l.starts_at at time zone 'Asia/Jakarta','DD Mon') as label,count(*) filter(where a.status in ('HADIR','TERLAMBAT'))::int as value from attendance_records a join student_profiles s on s.id=a.student_id join lesson_sessions l on l.id=a.session_id where ${scope} and (l.starts_at at time zone 'Asia/Jakarta')::date>=${first}::date and (l.starts_at at time zone 'Asia/Jakarta')::date<${first}::date+interval '1 month' and l.status not in ('DIBATALKAN','DIJADWALKAN_ULANG') group by label,date(l.starts_at at time zone 'Asia/Jakarta') order by date(l.starts_at at time zone 'Asia/Jakarta')`,
      )
    ).rows;
    data.progressChart = (
      await db.execute(
        sql`select to_char(l.starts_at at time zone 'Asia/Jakarta','DD Mon') as label,round(avg(a.score),2) as value from assessment_scores a join learning_records j on j.id=a.learning_record_id join student_profiles s on s.id=j.student_id join lesson_sessions l on l.id=j.session_id where ${scope} and j.status='PUBLISHED' and a.score is not null and (l.starts_at at time zone 'Asia/Jakarta')::date>=${first}::date and (l.starts_at at time zone 'Asia/Jakarta')::date<${first}::date+interval '1 month' and l.status not in ('DIBATALKAN','DIJADWALKAN_ULANG') group by label,date(l.starts_at at time zone 'Asia/Jakarta') order by date(l.starts_at at time zone 'Asia/Jakarta')`,
      )
    ).rows;
    if (actor.role === "PENGAJAR")
      data.pending = (
        await db.execute(
          sql`select count(*) filter(where a.id is null or a.status='BELUM_DIABSEN')::int as attendance,count(*) filter(where j.id is null)::int as journals from lesson_sessions l join teacher_profiles t on t.id=l.teacher_id join lesson_participants p on p.session_id=l.id left join attendance_records a on a.session_id=l.id and a.student_id=p.student_id left join learning_records j on j.session_id=l.id and j.student_id=p.student_id where t.user_id=${actor.id} and l.starts_at<=now() and l.status not in ('DIBATALKAN','DIJADWALKAN_ULANG')`,
        )
      ).rows[0];
  }
  if (actor.role !== "PENGAJAR") {
    data.finance = (
      await db.execute(
        sql`select coalesce(sum(i.amount-i.discount),0)::bigint as billed,coalesce(sum(i.paid),0)::bigint as paid,coalesce(sum(i.amount-i.discount-i.paid),0)::bigint as outstanding,count(*) filter(where i.status='LUNAS')::int as settled,count(*) filter(where i.status not in ('LUNAS','DIBEBASKAN'))::int as unpaid from invoices i join student_profiles s on s.id=i.student_id where ${scope} and i.period=${period} and i.status<>'DIBATALKAN'`,
      )
    ).rows[0];
    data.financeChart = (
      await db.execute(
        sql`select to_char(p.paid_at at time zone 'Asia/Jakarta','DD Mon') as label,sum(p.amount)::bigint as value from payments p join invoices i on i.id=p.invoice_id join student_profiles s on s.id=i.student_id where ${scope} and p.status='VERIFIED' and (p.paid_at at time zone 'Asia/Jakarta')::date>=${first}::date and (p.paid_at at time zone 'Asia/Jakarta')::date<${first}::date+interval '1 month' group by label,date(p.paid_at at time zone 'Asia/Jakarta') order by date(p.paid_at at time zone 'Asia/Jakarta')`,
      )
    ).rows;
  }
  if (actor.role === "ORANG_TUA")
    data.children = (
      await db.execute(
        sql`select s.id,u.name from student_profiles s join users u on u.id=s.user_id where ${studentScope(actor, sql`s.id`)}`,
      )
    ).rows;
  if (actor.role === "SUPER_ADMIN") {
    data.teachers = Number(
      (
        await db.execute(
          sql`select count(*)::int as count from teacher_profiles t join users u on u.id=t.user_id where u.active`,
        )
      ).rows[0].count,
    );
    data.classes = Number(
      (
        await db.execute(
          sql`select count(*)::int as count from classes where active`,
        )
      ).rows[0].count,
    );
  }
  return data;
}
