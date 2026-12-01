import { sql, type SQL } from "drizzle-orm";
import { type Executor, getDb } from "@/db";
import { type Actor } from "./domain";
import { fail } from "./errors";

export const financeRoles = ["SUPER_ADMIN", "BENDAHARA"] as const;
export const teachingRoles = ["SUPER_ADMIN", "PENGAJAR"] as const;
export function studentScope(actor: Actor, studentId: SQL): SQL {
  if (actor.role === "SUPER_ADMIN" || actor.role === "BENDAHARA")
    return sql`true`;
  if (actor.role === "SANTRI")
    return sql`${studentId} in (select id from student_profiles where user_id=${actor.id})`;
  if (actor.role === "ORANG_TUA")
    return sql`${studentId} in (select ps.student_id from parent_students ps join parent_profiles p on p.id=ps.parent_id where p.user_id=${actor.id})`;
  return sql`${studentId} in (
 select ts.student_id from teacher_students ts join teacher_profiles t on t.id=ts.teacher_id where t.user_id=${actor.id}
 union select cm.student_id from class_members cm join teacher_classes tc on tc.class_id=cm.class_id join teacher_profiles t on t.id=tc.teacher_id where t.user_id=${actor.id})`;
}
export async function requireStudent(
  actor: Actor,
  id: string,
  db: Executor = getDb(),
) {
  const rows = await db.execute(
    sql`select s.id from student_profiles s where s.id=${id} and ${studentScope(actor, sql`s.id`)}`,
  );
  if (!rows.rows.length)
    fail(404, "Santri tidak ditemukan atau tidak dapat diakses");
}
export async function teacherId(
  actor: Actor,
  requested?: string,
  db: Executor = getDb(),
) {
  if (actor.role === "SUPER_ADMIN" && requested) {
    if (
      !(
        await db.execute(
          sql`select t.id from teacher_profiles t join users u on u.id=t.user_id where t.id=${requested} and u.active`,
        )
      ).rows.length
    )
      fail(400, "Pengajar tidak aktif atau tidak ditemukan");
    return requested;
  }
  if (actor.role !== "PENGAJAR") fail(403, "Akses pengajar diperlukan");
  const row = (
    await db.execute(
      sql`select id from teacher_profiles where user_id=${actor.id}`,
    )
  ).rows[0];
  if (!row) fail(403, "Profil pengajar belum dibuat");
  return String(row.id);
}
export async function requireLesson(
  actor: Actor,
  id: string,
  db: Executor = getDb(),
  write = false,
) {
  if (actor.role === "BENDAHARA")
    fail(403, "Bendahara tidak memiliki akses akademik");
  const own =
    actor.role === "SUPER_ADMIN"
      ? sql`true`
      : actor.role === "PENGAJAR"
        ? sql`l.teacher_id in (select id from teacher_profiles where user_id=${actor.id})`
        : sql`exists(select 1 from lesson_participants lp where lp.session_id=l.id and ${studentScope(actor, sql`lp.student_id`)})`;
  const row = (
    await db.execute(
      sql`select l.* from lesson_sessions l where l.id=${id} and ${own}`,
    )
  ).rows[0];
  if (!row) fail(404, "Pertemuan tidak ditemukan");
  if (
    write &&
    !teachingRoles.includes(actor.role as (typeof teachingRoles)[number])
  )
    fail(403, "Akses pengajar diperlukan");
  return row;
}
