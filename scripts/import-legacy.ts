// Explicit trusted-terminal import. The backup is private, outside the repository.
import { neon } from "@neondatabase/serverless";
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { librarySchema } from "../src/lib/model";
const database = process.env.DATABASE_URL,
  backupDir = process.env.LUDEX_BACKUP_DIR;
if (
  !database ||
  !backupDir ||
  resolve(backupDir).startsWith(resolve(process.cwd()))
)
  throw new Error(
    "Provide DATABASE_URL and a private LUDEX_BACKUP_DIR outside the repository.",
  );
const sql = neon(database);
try {
  const rows =
    await sql`SELECT data,version FROM public.libraries WHERE owner_id='owner'`;
  if (!rows.length) {
    console.log("No legacy owner record.");
    process.exit(0);
  }
  const legacy = rows[0],
    data = librarySchema.parse(legacy.data),
    backup = JSON.stringify({
      version: legacy.version,
      data: legacy.data,
      exportedAt: new Date().toISOString(),
    });
  const checksum = createHash("sha256").update(backup).digest("hex");
  await writeFile(
    resolve(backupDir, `ludex-legacy-${checksum.slice(0, 12)}.json`),
    backup,
    { mode: 0o600, flag: "wx" },
  );
  const imported =
    await sql`SELECT ludex.import_legacy('owner',${legacy.version},${checksum},${JSON.stringify(data)}::jsonb) version`;
  const verify = await sql`SELECT ludex.read_library('owner') data`;
  const saved = librarySchema.parse(verify[0].data);
  const signature = (l: typeof data) =>
    JSON.stringify({
      entries: l.entries.map((e) => [e.game.id, e.rating, e.review]).sort(),
      awards: l.awards.map((a) => [a.id, a.gameId, a.title, a.year]).sort(),
      ranking: l.ranking,
    });
  if (signature(data) !== signature(saved))
    throw new Error("Verification mismatch; retain backup.");
  console.log(
    "Legacy import result",
    Number(imported[0].version),
    "matched entries",
    saved.entries.length,
    "awards",
    saved.awards.length,
  );
} catch (e) {
  console.error(
    "Import not verified. Backup retained. Code:",
    /^[A-Z0-9]{5}$/.test((e as { code?: string })?.code ?? "")
      ? (e as { code: string }).code
      : "UNKNOWN",
  );
  process.exitCode = 1;
}
