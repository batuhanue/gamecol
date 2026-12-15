// Opt-in, read-only deployment diagnostics. Never print credentials, response bodies,
// connection URLs, database names, user data or provider exception messages.
import { neon } from "@neondatabase/serverless";
const preview = process.env.VERCEL_ENV === "preview";
// Prevent an incomplete auth configuration or mismatched Neon branches from
// replacing the working deployment. Read-only, no customer data.
if (
  process.env.VERCEL_ENV === "production" ||
  (preview && process.env.LUDEX_AUTH_ORIGIN)
) {
  const env = process.env;
  const url = preview ? env.LUDEX_PREVIEW_DATABASE_URL : env.DATABASE_URL;
  if (
    !url ||
    !env.LUDEX_AUTH_ORIGIN ||
    !env.LUDEX_AUTH_URL ||
    !(env.LUDEX_AUTH_COOKIE_SECRET?.length >= 32)
  )
    throw Error("Missing Ludex login configuration");
  try {
    const host = new URL(url).hostname;
    if (
      (preview && host !== env.LUDEX_PREVIEW_DB_HOST) ||
      host.split(".")[0].replace(/-pooler$/, "") !==
        new URL(env.LUDEX_AUTH_URL).hostname.split(".")[0]
    )
      throw Error();
  } catch {
    throw Error("Unexpected Neon branch for Ludex login");
  }
  try {
    const sql = neon(url, {
      fetchOptions: { signal: AbortSignal.timeout(15000) },
    });
    const [row] =
      await sql`SELECT to_regprocedure('ludex.account_read_library(text)') is not null and exists(select 1 from schema_migrations where name='005_community.sql') as ready`;
    if (!row.ready) throw Error();
  } catch {
    throw Error("Ludex account schema unavailable");
  }
  console.log("[ludex] Account schema and Neon branch verified");
}
// Preview only: check the actual feed with public catalog metadata, never account data.
if (
  preview &&
  process.env.VERCEL_GIT_COMMIT_REF === "feature/ludex-revision-1-1" &&
  process.env.IGDB_CLIENT_ID &&
  process.env.IGDB_CLIENT_SECRET
) {
  try {
    const { createIgdbClient } = await import("../src/lib/igdb-client.ts");
    const client = createIgdbClient({
      id: process.env.IGDB_CLIENT_ID,
      secret: process.env.IGDB_CLIENT_SECRET,
    });
    const feed = await client.discover();
    // One Preview acceptance pass. Public metadata counts only.
    const ids = [
      ...new Set([
        1942,
        1877,
        1020,
        25076,
        7346,
        732,
        119133,
        113112,
        ...feed.trending.map((g) => g.igdbId),
        ...feed.upcoming.map((g) => g.igdbId),
      ]),
    ]
      .filter(Boolean)
      .slice(0, 16);
    for (const id of ids) {
      try {
        const g = await client.game(id);
        console.log(
          "[ludex-sample]",
          [
            id,
            g?.profile,
            g?.platforms.length,
            g?.releases?.length,
            g?.editions?.length,
            g?.playTime?.count ?? "-",
            g?.missingServices?.length,
          ].join("/"),
        );
      } catch {
        console.warn("[ludex-sample]", id, "unavailable");
      }
    }
    const picked = feed.trending[0] ?? feed.recent[0];
    if (picked?.igdbId) {
      const game = await client.game(picked.igdbId);
      console.log(
        "[ludex-detail]",
        JSON.stringify({
          id: game?.igdbId,
          profile: game?.profile,
          releases: game?.releases?.length,
          platforms: game?.platforms?.length,
          times: game?.playTime?.count,
          editions: game?.editions?.length,
          missing: game?.missingServices,
        }),
      );
    }
    console.log(
      "[ludex-discovery]",
      JSON.stringify({
        signals: feed.signals,
        trending: feed.trending.length,
        recent: feed.recent.length,
        upcoming: feed.upcoming.length,
        head: feed.trending.slice(0, 6).map((g) => g.title),
      }),
    );
  } catch {
    console.warn("[ludex-discovery] unavailable");
  }
}
if (
  !preview ||
  process.env.LUDEX_LIVE_PROBE !== "1" ||
  process.env.VERCEL_GIT_COMMIT_REF !== "feature/ludex-revision-1-1"
)
  process.exit(0);
const report = (service, result) =>
  console.log("[ludex-probe] " + service + " " + JSON.stringify(result));
const get = async (url, init = {}) => {
  const r = await fetch(url, {
    ...init,
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Object.assign(new Error("HTTP"), { status: r.status });
  return r.json();
};
const safeError = (e) =>
  Number.isInteger(e?.status)
    ? "HTTP_" + e.status
    : /^[A-Z0-9]{5}$/.test(e?.code ?? "")
      ? "SQL_" + e.code
      : "CONNECTION_OR_RESPONSE_ERROR";
async function database() {
  if (!process.env.LUDEX_PREVIEW_DATABASE_URL)
    return report("neon", { state: "NOT_CONFIGURED" });
  try {
    const sql = neon(process.env.LUDEX_PREVIEW_DATABASE_URL, {
      fetchOptions: { signal: AbortSignal.timeout(12000) },
    });
    const [r] =
      await sql`SELECT 1 AS connected, to_regclass('public.libraries') IS NOT NULL AS legacy, to_regclass('public.rate_limits') IS NOT NULL AS rate_limits, to_regclass('public.schema_migrations') IS NOT NULL AS migration_ledger, to_regclass('ludex.users') IS NOT NULL AS relational, to_regprocedure('ludex.save_library(text,integer,jsonb)') IS NOT NULL AS save_function`;
    report("neon", { state: "CONNECTED_READ_ONLY", ...r });
    if (r.migration_ledger) {
      const rows =
        await sql`SELECT count(*)::int AS count FROM public.schema_migrations`;
      report("migrations", { appliedCount: rows[0].count });
    }
  } catch (e) {
    report("neon", { state: "FAILED", reason: safeError(e) });
  }
}
async function catalog() {
  if (!process.env.IGDB_CLIENT_ID || !process.env.IGDB_CLIENT_SECRET)
    return report("igdb", { state: "NOT_CONFIGURED" });
  const { createIgdbClient } = await import("../src/lib/igdb-client.ts");
  const client = createIgdbClient({
    id: process.env.IGDB_CLIENT_ID,
    secret: process.env.IGDB_CLIENT_SECRET,
  });
  for (const [title, year] of [
    ["Grand Theft Auto: San Andreas", 2004],
    ["Halo: Combat Evolved", 2001],
    ["Portal 2", 2011],
  ]) {
    try {
      const games = await client.search(title);
      const g = games.find(
        (g) => g.title.toLowerCase() === title.toLowerCase() && g.year === year,
      );
      report("igdb", {
        state: g ? "MATCH" : "NOT_FOUND",
        query: title,
        id: g?.igdbId ?? null,
        cover: !!g?.cover,
        platformCount: g?.platforms?.length ?? 0,
      });
    } catch (e) {
      report("igdb", {
        state: "FAILED",
        query: title,
        reason: e?.code ?? safeError(e),
      });
    }
  }
}
async function artwork() {
  if (!process.env.STEAMGRIDDB_API_KEY)
    return report("steamgriddb", { state: "NOT_CONFIGURED" });
  const { createSteamGridClient, exactMatch } = await import(
    "../src/lib/steamgriddb-client.ts"
  );
  const { createIgdbClient } = await import("../src/lib/igdb-client.ts");
  const sg = createSteamGridClient(process.env.STEAMGRIDDB_API_KEY);
  const igdb = createIgdbClient({
    id: process.env.IGDB_CLIENT_ID ?? "",
    secret: process.env.IGDB_CLIENT_SECRET ?? "",
  });
  for (const [title, year] of [
    ["Ori and the Will of the Wisps", 2020],
    ["Red Dead Redemption 2", 2018],
    ["Grand Theft Auto: San Andreas", 2004],
  ]) {
    try {
      const games = await igdb.search(title);
      const g = games.find(
        (g) => g.title.toLowerCase() === title.toLowerCase() && g.year === year,
      );
      const matches = await sg.search(title);
      let match = exactMatch(matches, title, year),
        method = "name_year";
      if (g?.steamAppId)
        try {
          match = await sg.steam(g.steamAppId);
          method = "steam_id";
        } catch {}
      if (!match) {
        report("steamgriddb", {
          state: "MATCH_REVIEW_REQUIRED",
          query: title,
          steamAppId: g?.steamAppId ?? null,
          candidates: matches.slice(0, 5).map((c) => ({
            id: c.id,
            name: c.name,
            year: c.release_date
              ? new Date(c.release_date * 1000).getUTCFullYear()
              : null,
          })),
        });
        if (title === "Grand Theft Auto: San Andreas") {
          const candidate = matches.find(
            (c) => c.id === 1352 && c.name === title,
          );
          if (candidate) {
            const counts = {};
            for (const k of ["hero", "logo", "cover"])
              counts[k] = (await sg.artwork(candidate.id, k)).length;
            report("steamgriddb", {
              state: "CANDIDATE_ART_VERIFIED_NOT_AUTO_LINKED",
              query: title,
              id: candidate.id,
              ...counts,
            });
          }
        }
        continue;
      }
      const counts = {};
      for (const k of ["hero", "logo", "cover", "landscape", "icon"]) {
        counts[k] = (await sg.artwork(match.id, k)).length;
      }
      report("steamgriddb", {
        state: "MATCH",
        query: title,
        id: match.id,
        method,
        steamAppId: g?.steamAppId ?? null,
        ...counts,
      });
    } catch (e) {
      report("steamgriddb", {
        state: "FAILED",
        query: title,
        reason: e?.code ?? safeError(e),
      });
    }
  }
}
report("configuration", {
  environment: "preview",
  ownerAuth:
    !!process.env.OWNER_PASSWORD_HASH &&
    (process.env.SESSION_SECRET?.length ?? 0) >= 32,
  neonAuthConfigured:
    !!process.env.NEON_AUTH_BASE_URL && !!process.env.NEON_AUTH_JWKS_URL,
});
await Promise.all([database(), catalog(), artwork()]);
