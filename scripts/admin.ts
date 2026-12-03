import "dotenv/config";
import { Pool } from "pg";
import { databaseUrlForPg } from "../src/lib/database-url";
import { hash } from "bcryptjs";
import { userSchema } from "../src/lib/validation";
async function main() {
  const input = userSchema.parse({
    name: process.env.ADMIN_NAME,
    username: process.env.ADMIN_USERNAME,
    email: process.env.ADMIN_EMAIL || null,
    password: process.env.ADMIN_PASSWORD,
    role: "SUPER_ADMIN",
    active: true,
  });
  if (!process.env.DATABASE_URL)
    throw new Error("DATABASE_URL belum dikonfigurasi");
  const pool = new Pool({ connectionString: databaseUrlForPg(process.env.DATABASE_URL), max: 1 });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "select pg_advisory_xact_lock(hashtextextended('bootstrap-admin',0))",
    );
    if (
      (
        await client.query(
          "select id from users where role='SUPER_ADMIN' limit 1",
        )
      ).rows.length
    )
      throw new Error(
        "Admin pertama sudah ada. Buat akun tambahan melalui dashboard.",
      );
    const passwordHash = await hash(input.password, 12);
    const row = await client.query(
      "insert into users(name,username,email,password_hash,role,must_change_password) values($1,$2,$3,$4,'SUPER_ADMIN',true) returning id",
      [input.name, input.username, input.email, passwordHash],
    );
    await client.query(
      "insert into organization_settings(id) values(1) on conflict do nothing",
    );
    await client.query(
      "insert into audit_logs(actor_id,action,entity,entity_id) values($1::uuid,'ADMIN_BOOTSTRAPPED','users',$2)",
      [row.rows[0].id, row.rows[0].id],
    );
    await client.query("COMMIT");
    console.log(
      "Admin pertama berhasil dibuat. Password wajib diganti saat login. Hapus ADMIN_PASSWORD dari environment setelah setup.",
    );
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : "Bootstrap gagal");
  process.exitCode = 1;
});
