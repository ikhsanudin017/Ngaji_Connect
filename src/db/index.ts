import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, types } from "pg";
import * as schema from "./schema";
import { databaseUrlForPg } from "../lib/database-url";

let instance: ReturnType<typeof drizzle<typeof schema>> | undefined;
let connectionPool: Pool | undefined;
types.setTypeParser(1082, (value) => value);
export function getDb() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_NOT_CONFIGURED");
  if (!instance) {
    const pool = new Pool({
      connectionString: databaseUrlForPg(process.env.DATABASE_URL),
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
    pool.on("error", () => console.error("database_connection_interrupted"));
    connectionPool = pool;
    instance = drizzle(pool, { schema });
  }
  return instance;
}
export async function closeDb() {
  await connectionPool?.end();
  connectionPool = undefined;
  instance = undefined;
}
export type Database = ReturnType<typeof getDb>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type Executor = Database | Transaction;
