import { sql } from "drizzle-orm";
import type { Executor } from "@/db";
// Table/column names are supplied exclusively by server-side registries, never request input.
export async function insertRow(
  db: Executor,
  table: string,
  data: Record<string, unknown>,
) {
  const entries = Object.entries(data).filter(([, v]) => v !== undefined);
  const result = await db.execute(
    sql`insert into ${sql.identifier(table)} (${sql.join(
      entries.map(([k]) => sql.identifier(k)),
      sql`, `,
    )}) values (${sql.join(
      entries.map(
        ([, v]) =>
          sql`${v !== null && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v}`,
      ),
      sql`, `,
    )}) returning *`,
  );
  return result.rows[0];
}
export async function updateRow(
  db: Executor,
  table: string,
  id: string | number,
  data: Record<string, unknown>,
) {
  const entries = Object.entries(data).filter(([, v]) => v !== undefined);
  const result = await db.execute(
    sql`update ${sql.identifier(table)} set ${sql.join(
      entries.map(
        ([k, v]) =>
          sql`${sql.identifier(k)}=${v !== null && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v}`,
      ),
      sql`, `,
    )}, updated_at=now() where id=${id} returning *`,
  );
  return result.rows[0];
}
