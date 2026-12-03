import "dotenv/config";
import { Pool } from "pg";
import { databaseUrlForPg } from "../src/lib/database-url";
async function main() {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production" ||
    process.env.SEED_DEVELOPMENT !== "true"
  )
    throw new Error(
      "Seed hanya diizinkan dengan SEED_DEVELOPMENT=true pada database development.",
    );
  if (!process.env.DATABASE_URL)
    throw new Error("Database belum dikonfigurasi");
  const url = new URL(process.env.DATABASE_URL);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    throw new Error("Seed hanya boleh memakai PostgreSQL lokal, bukan Neon atau host jarak jauh.");
  const pool = new Pool({ connectionString: databaseUrlForPg(process.env.DATABASE_URL), max: 1 });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "insert into organization_settings(id) values(1) on conflict do nothing",
    );
    for (const [name, kind] of [
      ["Iqra", "IQRA"],
      ["Tahsin Al-Qur'an", "QURAN"],
      ["Tahfidz", "TAHFIDZ"],
      ["Tajwid", "TAJWID"],
      ["Murajaah", "MURAJAAH"],
      ["Doa harian", "DOA"],
    ])
      await client.query(
        "insert into programs(name,kind) select $1,$2 where not exists(select 1 from programs where name=$1)",
        [name, kind],
      );
    await client.query("COMMIT");
    console.log(
      "Program development dibuat. Tidak ada akun atau data pribadi dummy yang ditambahkan.",
    );
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}
main().catch((error: unknown) => {
  console.error(error instanceof Error && error.message.startsWith("Seed hanya boleh")
    ? error.message
    : "Seed gagal. Periksa konfigurasi database development.");
  process.exitCode = 1;
});
