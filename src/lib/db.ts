import "server-only";
import { neon } from "@neondatabase/serverless";
export function db() {
  if (!process.env.DATABASE_URL) throw new Error("Database unavailable");
  return neon(process.env.DATABASE_URL);
}
export function cloudReady() {
  return Boolean(
    process.env.DATABASE_URL &&
      /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(
        process.env.OWNER_PASSWORD_HASH ?? "",
      ) &&
      (process.env.SESSION_SECRET?.length ?? 0) >= 32,
  );
}
// Persistent limits shared by all Vercel instances. Expired buckets are reused.
export async function takeLimit(
  key: string,
  limit: number,
  windowSeconds: number,
) {
  const sql = db();
  const rows =
    await sql`INSERT INTO rate_limits (key, hits, resets_at) VALUES (${key},1,now() + ${windowSeconds} * interval '1 second') ON CONFLICT (key) DO UPDATE SET hits=CASE WHEN rate_limits.resets_at <= now() THEN 1 ELSE rate_limits.hits+1 END, resets_at=CASE WHEN rate_limits.resets_at<=now() THEN now()+${windowSeconds} * interval '1 second' ELSE rate_limits.resets_at END RETURNING hits`;
  return Number(rows[0].hits) <= limit;
}
