import "server-only";
import { neon } from "@neondatabase/serverless";
export function databaseUrl() {
  if (process.env.VERCEL_ENV !== "preview") return process.env.DATABASE_URL;
  const url = process.env.LUDEX_PREVIEW_DATABASE_URL;
  const expectedHost = process.env.LUDEX_PREVIEW_DB_HOST;
  if (!url || !expectedHost) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "postgresql:" && parsed.hostname === expectedHost
      ? url
      : undefined;
  } catch {
    return undefined;
  }
}
export function db() {
  const url = databaseUrl();
  if (!url) throw new Error("Database unavailable");
  return neon(url, { fetchOptions: { signal: AbortSignal.timeout(12000) } });
}
export function cloudReady() {
  return Boolean(
    databaseUrl() &&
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
  if (!databaseUrl() && (key === "igdb-owner" || key === "sgdb-owner")) {
    const now = Date.now();
    let bucket = limits.get(key);
    if (!bucket || now >= bucket.end) {
      bucket = { hits: 0, end: now + windowSeconds * 1000 };
      limits.set(key, bucket);
    }
    return ++bucket.hits <= limit;
  }
  const sql = db();
  const rows =
    await sql`INSERT INTO rate_limits (key, hits, resets_at) VALUES (${key},1,now() + ${windowSeconds} * interval '1 second') ON CONFLICT (key) DO UPDATE SET hits=CASE WHEN rate_limits.resets_at <= now() THEN 1 ELSE rate_limits.hits+1 END, resets_at=CASE WHEN rate_limits.resets_at<=now() THEN now()+${windowSeconds} * interval '1 second' ELSE rate_limits.resets_at END RETURNING hits`;
  return Number(rows[0].hits) <= limit;
}

export async function recordCatalogSuccess(service: "igdb" | "steamgriddb") {
  try {
    await db()`INSERT INTO ludex.service_checks (owner_id,service,last_success) VALUES ('owner',${service},now()) ON CONFLICT (owner_id,service) DO UPDATE SET last_success=EXCLUDED.last_success`;
  } catch {
    // Provider data stays available when telemetry cannot be recorded.
  }
}

const limits = new Map<string, { hits: number; end: number }>();
