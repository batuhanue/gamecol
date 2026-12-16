import { NextResponse } from "next/server";
import { z } from "zod";
import { engine } from "@/lib/discover/server";
import { igdbGate, igdbFailure } from "@/lib/igdb-gate";
import { apiError } from "@/lib/api-errors";
import { ServiceError } from "@/lib/service-errors";
export const runtime = "nodejs";

const ids = (max: number) =>
  z.array(z.number().int().positive().safe()).max(max).default([]);
const names = z.array(z.string().min(1).max(60)).max(6).default([]);
// Catalogue IDs and taxonomy names only: the taste profile itself, ratings,
// hours and review text stay in the browser.
const seedSchema = z
  .object({
    liked: ids(20),
    similar: ids(80),
    genres: names,
    themes: names,
    platforms: ids(8),
    physical: ids(6),
  })
  .strict();

export async function POST(request: Request) {
  const body = seedSchema.safeParse(await request.json().catch(() => null));
  if (!body.success)
    return apiError(
      new ServiceError("VALIDATION_ERROR", 400, "Geçersiz öneri isteği."),
    );
  const blocked = await igdbGate("Kişisel öneriler");
  if (blocked) return blocked;
  try {
    const pools = await engine.personal(body.data);
    return NextResponse.json(
      { version: 2, pools },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return igdbFailure(e);
  }
}
