import { NextResponse } from "next/server";
import { catalog } from "@/lib/catalog";
import { searchGames } from "@/lib/model";
import { authenticated } from "@/lib/auth";
import { takeLimit } from "@/lib/db";
import { fetchGames, fetchGame } from "@/lib/igdb";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = params.get("q") || "";
  const page = Number(params.get("page") || 0),
    id = Number(params.get("id") || 0);
  if (
    !Number.isSafeInteger(page) ||
    page < 0 ||
    page > 100 ||
    !Number.isSafeInteger(id) ||
    id < 0
  )
    return NextResponse.json(
      { error: "Geçersiz sayfa veya oyun." },
      { status: 400 },
    );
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
      {
        games: id
          ? [await fetchGame(id, params.get("refresh") === "1")].filter(Boolean)
          : await fetchGames(q, page),
        source: "igdb",
        page,
      },
      { headers: { "Cache-Control": "private, max-age=60" } },
    );
  } catch {
    return NextResponse.json(
      { error: "IGDB’ye şu an ulaşılamıyor. Biraz sonra tekrar dene." },
      { status: 502 },
    );
  }
}
