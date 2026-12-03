import "dotenv/config";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { databaseUrlForPg } from "../src/lib/database-url";
async function main() {
  const url =
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.DIRECT_DATABASE_URL ||
    process.env.DATABASE_URL;
  if (!url) throw new Error("Atur DIRECT_DATABASE_URL atau DATABASE_URL");
  const pool = new Pool({ connectionString: databaseUrlForPg(url), max: 1 });
  try {
    await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
    console.log("Migration berhasil.");
  } finally {
    await pool.end();
  }
}
main().catch(() => {
  console.error(
    "Migration gagal. Periksa koneksi dan migration; kredensial tidak dicetak.",
  );
  process.exitCode = 1;
});
