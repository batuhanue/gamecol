import { NextResponse } from "next/server";
import { catalog } from "@/lib/catalog";
import { searchGames } from "@/lib/model";
import { authenticated } from "@/lib/auth";
import { takeLimit } from "@/lib/db";
import { fetchGames } from "@/lib/igdb";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") || "";
  if (q.length > 80)
    return NextResponse.json(
      { error: "En fazla 80 karakter kullan." },
      { status: 400 },
    );
  if (
    !process.env.IGDB_CLIENT_ID ||
    !process.env.IGDB_CLIENT_SECRET ||
    !(await authenticated())
  )
    return NextResponse.json(
      { games: searchGames(catalog, q), source: "demo" },
      { headers: { "Cache-Control": "no-store" } },
    );
  try {
    if (!(await takeLimit("igdb-owner", 3, 1)))
      return NextResponse.json(
        { error: "Biraz hızlı arama yaptın. Tekrar dene." },
        { status: 429 },
      );
    return NextResponse.json(
      { games: await fetchGames(q), source: "igdb" },
      { headers: { "Cache-Control": "private, max-age=60" } },
    );
  } catch {
    return NextResponse.json(
      { error: "IGDB’ye şu an ulaşılamıyor. Biraz sonra tekrar dene." },
      { status: 502 },
    );
  }
}
