import "dotenv/config";
import { defineConfig } from "drizzle-kit";
import { databaseUrlForPg } from "./src/lib/database-url";
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: databaseUrlForPg(
      process.env.DATABASE_URL_UNPOOLED ||
      process.env.DIRECT_DATABASE_URL ||
      process.env.DATABASE_URL ||
      "postgres://localhost/ngajiconnect"),
  },
  strict: true,
});
