/** Preserve node-postgres' current certificate and hostname verification explicitly. */
export function databaseUrlForPg(connectionString: string): string {
  const url = new URL(connectionString);
  if (url.searchParams.get("sslmode") === "require") {
    url.searchParams.set("sslmode", "verify-full");
  }
  return url.toString();
}
