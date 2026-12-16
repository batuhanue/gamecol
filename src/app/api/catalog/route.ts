import { NextResponse } from "next/server";
import { engine } from "@/lib/discover/server";
import { readFilter } from "@/lib/discover/query";
import { igdbGate, igdbFailure } from "@/lib/igdb-gate";
import { apiError } from "@/lib/api-errors";
import { ServiceError } from "@/lib/service-errors";
export const runtime = "nodejs";

// Full catalogue browsing without typing: ?taxonomy=1 lists the filter
// vocabulary, otherwise filters (IDs) + sort + page return one page.
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const page = Number(p.get("page") || 0);
  const filter = readFilter(p);
  if (!filter.success || !Number.isSafeInteger(page) || page < 0 || page > 100)
    return apiError(
      new ServiceError("VALIDATION_ERROR", 400, "Geçersiz katalog filtresi."),
    );
  const blocked = await igdbGate("Kataloğu gezmek");
  if (blocked) return blocked;
  try {
    if (p.get("taxonomy") === "1") {
      const taxonomy = await engine.taxonomy();
      if (!taxonomy)
        throw new ServiceError(
          "IGDB_UNAVAILABLE",
          502,
          "Katalog kategorileri alınamadı.",
        );
      return NextResponse.json(
        { version: 2, taxonomy },
        { headers: { "Cache-Control": "private, max-age=3600" } },
      );
    }
    const result = await engine.catalog(filter.data, page);
    return NextResponse.json(
      { version: 2, ...result },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return igdbFailure(e);
  }
}
