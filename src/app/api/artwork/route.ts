import { NextResponse } from "next/server";
import { authenticated } from "@/lib/auth";
import { takeLimit, recordCatalogSuccess } from "@/lib/db";
import { steamGrid } from "@/lib/steamgriddb";
import { fetchGame } from "@/lib/igdb";
import { artKinds, ArtKind, exactMatch } from "@/lib/steamgriddb-client";
import { apiError } from "@/lib/api-errors";
import { databaseError, ServiceError } from "@/lib/service-errors";
export const runtime = "nodejs";
export async function GET(req: Request) {
  if (!process.env.STEAMGRIDDB_API_KEY)
    return apiError(
      new ServiceError(
        "STEAMGRIDDB_NOT_CONFIGURED",
        503,
        "SteamGridDB henüz yapılandırılmadı.",
      ),
    );
  if (!(await authenticated()))
    return apiError(
      new ServiceError(
        "AUTH_REQUIRED",
        401,
        "Görsel kataloğu için hesabına giriş yap.",
      ),
    );
  const p = new URL(req.url).searchParams,
    id = Number(p.get("id") || 0),
    igdb = Number(p.get("igdb") || 0),
    kind = p.get("kind") as ArtKind,
    title = p.get("title") || "";
  if (
    !Number.isSafeInteger(id) ||
    id < 0 ||
    !Number.isSafeInteger(igdb) ||
    igdb < 0 ||
    title.length > 150 ||
    (id && !artKinds.includes(kind))
  )
    return apiError(
      new ServiceError("VALIDATION_ERROR", 400, "Geçersiz görsel sorgusu."),
    );
  try {
    if (!(await takeLimit("sgdb-owner", 12, 10)))
      return apiError(
        new ServiceError("RATE_LIMITED", 429, "Görsel arama sınırı."),
      );
  } catch (e) {
    return apiError(databaseError(e));
  }
  try {
    if (id) {
      const images = await steamGrid.artwork(id, kind);
      await recordCatalogSuccess("steamgriddb");
      return NextResponse.json(
        { images },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const game = igdb ? await fetchGame(igdb, false, true) : null;
    const candidates = await steamGrid.search(game?.title || title);
    let match = game ? exactMatch(candidates, game.title, game.year) : null;
    if (game?.steamAppId)
      try {
        match = await steamGrid.steam(game.steamAppId);
      } catch {
        /* manual candidate review remains available */
      }
    if (game && p.get("spotlight") === "1") {
      const art: { logo?: string; hero?: string } = {};
      if (match) {
        const [heroes, logos] = await Promise.all([
          steamGrid.artwork(match.id, "hero"),
          steamGrid.artwork(match.id, "logo"),
        ]);
        art.hero = heroes.find(
          (x) => x.width >= 1280 && x.width >= 1.55 * x.height,
        )?.url;
        art.logo = logos.find(
          (x) => x.width >= 400 && x.width >= x.height,
        )?.url;
      }
      return NextResponse.json(
        { art, title: game.title },
        { headers: { "Cache-Control": "private, max-age=1800" } },
      );
    }
    await recordCatalogSuccess("steamgriddb");
    return NextResponse.json(
      { candidates, match },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return apiError(
      e instanceof ServiceError
        ? e
        : new ServiceError(
            "STEAMGRIDDB_UNAVAILABLE",
            502,
            "Görsel sağlayıcısına erişilemiyor.",
          ),
    );
  }
}
