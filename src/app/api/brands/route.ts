import { NextResponse } from "next/server";
import { platforms } from "@/lib/brands";
import { fetchPlatformLogos } from "@/lib/igdb";
export const runtime = "nodejs";
// Shared platform logo metadata for the Brand Asset Registry. Only image
// IDs and sizes travel; the images stay on IGDB's image service.
export async function GET() {
  const ids = platforms.flatMap((p) => (p.providerId ? [p.providerId] : []));
  if (!process.env.IGDB_CLIENT_ID || !process.env.IGDB_CLIENT_SECRET)
    return NextResponse.json(
      { platforms: {}, source: "none" },
      { headers: { "Cache-Control": "public, max-age=300" } },
    );
  try {
    return NextResponse.json(
      { platforms: await fetchPlatformLogos(ids), source: "igdb" },
      {
        headers: {
          "Cache-Control":
            "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
        },
      },
    );
  } catch {
    // A logo outage never blocks the app: every brand has a fallback.
    return NextResponse.json(
      { platforms: {}, source: "unavailable" },
      { headers: { "Cache-Control": "public, max-age=300" } },
    );
  }
}
