import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db, takeLimit } from "@/lib/db";
import { fetchGame } from "@/lib/igdb";
import { steamGrid } from "@/lib/steamgriddb";
import { apiError } from "@/lib/api-errors";
import { ServiceError, databaseError } from "@/lib/service-errors";
export const runtime = "nodejs";
export async function GET() {
  if ((await currentUser()) !== "owner")
    return apiError(
      new ServiceError(
        "AUTH_REQUIRED",
        401,
        "Sistem sağlığı yalnızca sahibi tarafından görüntülenebilir.",
      ),
    );
  let neon = "connected",
    migration = "unverified",
    lastSaved: string | null = null,
    lastCatalogQuery: string | null = null,
    lastArtworkQuery: string | null = null;
  try {
    const sql = db();
    const r = await sql`SELECT 1 AS connected`;
    if (!r.length) throw Error();
    const migrations =
      await sql`SELECT name FROM public.schema_migrations ORDER BY name`;
    migration = migrations.map((x) => x.name).join(", ") || "required";
    const rows = await sql`SELECT updated_at FROM ludex.users WHERE id='owner'`;
    lastSaved = rows[0]?.updated_at ?? null;
    const serviceChecks =
      await sql`SELECT service,last_success FROM ludex.service_checks WHERE owner_id='owner'`;
    lastCatalogQuery =
      serviceChecks.find((row) => row.service === "igdb")?.last_success ?? null;
    lastArtworkQuery =
      serviceChecks.find((row) => row.service === "steamgriddb")
        ?.last_success ?? null;
    if (!(await takeLimit("health-owner", 2, 60)))
      return apiError(
        new ServiceError(
          "RATE_LIMITED",
          429,
          "Sağlık denetimi için biraz bekle.",
        ),
      );
  } catch (e) {
    const d = databaseError(e);
    neon = d.code === "MIGRATION_REQUIRED" ? "connected" : "failed";
    migration = d.code;
  }
  const igdbConfigured = !!(
      process.env.IGDB_CLIENT_ID && process.env.IGDB_CLIENT_SECRET
    ),
    steamConfigured = !!process.env.STEAMGRIDDB_API_KEY;
  let igdb = igdbConfigured ? "unverified" : "not_configured",
    steam = steamConfigured ? "unverified" : "not_configured";
  await Promise.all([
    igdbConfigured
      ? fetchGame(732, true, true)
          .then((g) => {
            igdb = g?.igdbId === 732 ? "connected" : "failed";
          })
          .catch((e) => {
            igdb = e instanceof ServiceError ? e.code : "failed";
          })
      : null,
    steamConfigured
      ? steamGrid
          .search("Ori and the Will of the Wisps")
          .then((g) => {
            steam = g.length ? "connected" : "failed";
          })
          .catch((e) => {
            steam = e instanceof ServiceError ? e.code : "failed";
          })
      : null,
  ]);
  return NextResponse.json(
    {
      version: "1.1",
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? "local",
      environment: process.env.VERCEL_ENV ?? "local",
      authentication: "authenticated",
      neon,
      migration,
      igdb,
      steamgriddb: steam,
      lastSaved,
      lastCatalogQuery,
      lastArtworkQuery,
      checkedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
