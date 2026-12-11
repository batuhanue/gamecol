import { neon } from "@neondatabase/serverless";
import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
const sql = neon(process.env.DATABASE_URL);
await sql`CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())`;
await sql`CREATE TABLE IF NOT EXISTS libraries(owner_id text PRIMARY KEY,data jsonb NOT NULL,version integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now())`;
await sql`CREATE TABLE IF NOT EXISTS rate_limits(key text PRIMARY KEY,hits integer NOT NULL,resets_at timestamptz NOT NULL)`;
for (const name of (await readdir(new URL("../migrations/", import.meta.url)))
  .filter((n) => n.endsWith(".sql"))
  .sort()) {
  const content = await readFile(
    new URL("../migrations/" + name, import.meta.url),
    "utf8",
  );
  const checksum = createHash("sha256").update(content).digest("hex");
  const prior =
    await sql`SELECT checksum FROM schema_migrations WHERE name=${name}`;
  if (prior.length) {
    if (prior[0].checksum !== checksum)
      throw new Error("Applied migration changed: " + name);
    continue;
  }
  await sql.transaction([
    sql.query(content),
    sql`INSERT INTO schema_migrations(name,checksum) VALUES(${name},${checksum})`,
  ]);
  console.log("Applied " + name);
}
console.log(
  "Migration complete. Legacy records are preserved; no automatic personal-data import.",
);
