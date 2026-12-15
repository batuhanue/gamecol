import { NextResponse } from "next/server";
import { engine } from "@/lib/discover/server";
import { assertAvailable } from "@/lib/discover/engine";
import { igdbGate, igdbFailure } from "@/lib/igdb-gate";
import { recordCatalogSuccess } from "@/lib/db";
import { apiError } from "@/lib/api-errors";
import { ServiceError } from "@/lib/service-errors";
export const runtime = "nodejs";

// Feed contract v2 (docs/discovery/ARCHITECTURE.md):
//   ?tier=1|2|3            shelves of one loading tier
//   ?shelves=a,b,c         up to 12 registry shelves (home composition)
//   ?shelf=<id>&page=<n>   one shelf page, for "Tümünü gör"
// Catalogue data only: no personal data is read or written here.
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const tier = Number(p.get("tier") || 0),
    shelf = p.get("shelf") || "",
    ids = (p.get("shelves") || "").split(",").filter(Boolean),
    page = Number(p.get("page") || 0);
  if (
    (!shelf && !ids.length && ![1, 2, 3].includes(tier)) ||
    ids.length > 12 ||
    ids.some((id) => !/^[a-z0-9-]{2,40}$/.test(id)) ||
    (shelf && !/^[a-z0-9-]{2,40}$/.test(shelf)) ||
    !Number.isSafeInteger(page) ||
    page < 0 ||
    page > 24
  )
    return apiError(
      new ServiceError("VALIDATION_ERROR", 400, "Geçersiz keşif isteği."),
    );
  const blocked = await igdbGate("Keşfet");
  if (blocked) return blocked;
  try {
    if (shelf) {
      const view = await engine.shelf(shelf, page);
      if (!view)
        return apiError(
          new ServiceError("VALIDATION_ERROR", 404, "Raf bulunamadı."),
        );
      assertAvailable([view]);
      await recordCatalogSuccess("igdb");
      return NextResponse.json(
        { version: 2, shelf: view },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const feed = await engine.feed(
      (tier || 1) as 1 | 2 | 3,
      ids.length ? ids : undefined,
    );
    assertAvailable(feed.shelves);
    await recordCatalogSuccess("igdb");
    return NextResponse.json(feed, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return igdbFailure(e);
  }
}
