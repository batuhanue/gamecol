import { NextResponse } from "next/server";
import { catalog } from "@/lib/catalog";
import { searchGames } from "@/lib/model";
import { authenticated } from "@/lib/auth";
import { takeLimit, recordCatalogSuccess } from "@/lib/db";
import { fetchDiscovery, fetchGames, fetchGame } from "@/lib/igdb";
import { engine } from "@/lib/discover/server";
import { filterSchema } from "@/lib/discover/query";
import { apiError } from "@/lib/api-errors";
import { databaseError, ServiceError } from "@/lib/service-errors";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams,
    q = params.get("q") || "",
    page = Number(params.get("page") || 0),
    id = Number(params.get("id") || 0);
  if (
    !Number.isSafeInteger(page) ||
    page < 0 ||
    page > 100 ||
    !Number.isSafeInteger(id) ||
    id < 0 ||
    q.length > 80
  )
    return apiError(
      new ServiceError("VALIDATION_ERROR", 400, "Geçersiz arama."),
    );
  if (params.get("mode") === "demo")
    return NextResponse.json(
      {
        games: searchGames(catalog, q),
        source: "demo",
        page: 0,
        hasMore: false,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  if (!process.env.IGDB_CLIENT_ID || !process.env.IGDB_CLIENT_SECRET)
    return apiError(
      new ServiceError(
        "IGDB_NOT_CONFIGURED",
        503,
        "Oyun kataloğu henüz yapılandırılmadı.",
      ),
    );
  if (!(await authenticated()))
    return apiError(
      new ServiceError(
        "AUTH_REQUIRED",
        401,
        "Katalogda arama yapmak için Ludex hesabına giriş yap.",
      ),
    );
  try {
    if (!(await takeLimit("igdb-owner", 3, 1)))
      return apiError(
        new ServiceError(
          "RATE_LIMITED",
          429,
          "Biraz hızlı arama yaptın. Tekrar dene.",
        ),
      );
  } catch (e) {
    return apiError(databaseError(e));
  }
  try {
    // An empty search browses the catalogue by popularity, page by page.
    // Without browse=1 the legacy v1 feed stays for older clients.
    if (!id && !q.trim() && params.get("browse") === "1") {
      const result = await engine.catalog(filterSchema.parse({}), page);
      await recordCatalogSuccess("igdb");
      return NextResponse.json(
        { games: result.games, source: "igdb", page, hasMore: result.hasMore },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    if (!id && !q.trim()) {
      const feed = await fetchDiscovery();
      await recordCatalogSuccess("igdb");
      const games = feed.trending.length ? feed.trending : feed.recent;
      return NextResponse.json(
        { ...feed, games, source: "igdb", page: 0, hasMore: false },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const games = id
      ? [await fetchGame(id, params.get("refresh") === "1")].filter(Boolean)
      : await fetchGames(q, page);
    await recordCatalogSuccess("igdb");
    return NextResponse.json(
      { games, source: "igdb", page, hasMore: !id && games.length === 24 },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return apiError(
      e instanceof ServiceError
        ? e
        : new ServiceError(
            "IGDB_UNAVAILABLE",
            502,
            "Oyun kataloğuna şu an ulaşılamıyor.",
          ),
    );
  }
}
