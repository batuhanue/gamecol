import { Client } from "@neondatabase/serverless";
import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
// Explicit operator-run migration only. Direct Postgres transport supports multi-statement SQL and transaction locks.
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");
const client = new Client({
  connectionString: url,
  connectionTimeoutMillis: 15000,
});
try {
  await client.connect();
  await client.query("BEGIN");
  await client.query(
    "SELECT pg_advisory_xact_lock(hashtext('ludex:migration'))",
  );
  await client.query(
    "CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())",
  );
  await client.query(
    "CREATE TABLE IF NOT EXISTS libraries(owner_id text PRIMARY KEY,data jsonb NOT NULL,version integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now())",
  );
  await client.query(
    "CREATE TABLE IF NOT EXISTS rate_limits(key text PRIMARY KEY,hits integer NOT NULL,resets_at timestamptz NOT NULL)",
  );
  for (const name of (await readdir(new URL("../migrations/", import.meta.url)))
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    const content = await readFile(
        new URL("../migrations/" + name, import.meta.url),
        "utf8",
      ),
      checksum = createHash("sha256").update(content).digest("hex");
    const { rows } = await client.query(
      "SELECT checksum FROM schema_migrations WHERE name=$1",
      [name],
    );
    if (rows.length) {
      if (rows[0].checksum !== checksum)
        throw Error("Migration checksum mismatch");
      continue;
    }
    await client.query(content);
    await client.query(
      "INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)",
      [name, checksum],
    );
    console.log("Prepared " + name);
  }
  await client.query("COMMIT");
  console.log("Migration committed; legacy records preserved.");
} catch (e) {
  try {
    await client.query("ROLLBACK");
  } catch {}
  console.error(
    "Migration failed; no committed schema change from this run. Code:",
    /^[A-Z0-9]{5}$/.test(e?.code ?? "") ? e.code : "UNKNOWN",
  );
  process.exitCode = 1;
} finally {
  await client.end();
}
