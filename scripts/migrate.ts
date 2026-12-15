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
  const pool = new Pool({
    connectionString: databaseUrlForPg(url),
    max: 1,
    connectionTimeoutMillis: 20_000,
    keepAlive: true,
  });
  pool.on("error", () => {});
  try {
    let connected = false;
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        await pool.query("select 1");
        connected = true;
        break;
      } catch (err) {
        const code =
          err && typeof err === "object" && "code" in err ? String(err.code) : "UNKNOWN";
        if (attempt === 4) throw err;
        console.warn(`Neon wakeup percobaan ${attempt} (${code}), mengulang...`);
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
    if (!connected) throw new Error("Koneksi database gagal");
    await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
    console.log("Migration berhasil.");
  } finally {
    await pool.end();
  }
}
main().catch((err) => {
  const code =
    err && typeof err === "object" && "code" in err ? String(err.code) : "ERR";
  console.error(
    `Migration gagal (${code}). Periksa koneksi dan migration; kredensial tidak dicetak.`,
  );
  process.exitCode = 1;
});
