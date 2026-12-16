import { NextResponse, after } from "next/server";
import { recordActivity } from "@/lib/social";
import { preferCatalog } from "@/lib/catalog-data";
import { currentUser, sameOrigin } from "@/lib/auth";
import { apiError } from "@/lib/api-errors";
import { databaseError, ServiceError } from "@/lib/service-errors";
import { db, databaseUrl } from "@/lib/db";
import {
  allEntries,
  emptyLibrary,
  librarySchema,
  entrySchema,
  upsertEntry,
  removeEntry,
} from "@/lib/model";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const uid = await currentUser();
  if (
    uid &&
    request.headers.get("x-ludex-account") !== uid &&
    (uid !== "owner" || request.headers.has("x-ludex-account"))
  )
    return NextResponse.json(
      { error: "Hesap değişti. Sayfayı yenile." },
      { status: 401 },
    );
  if (!uid)
    return NextResponse.json({ error: "Giriş yapmalısın." }, { status: 401 });
  if (!databaseUrl())
    return NextResponse.json({ error: "Bulut hazır değil." }, { status: 503 });
  try {
    const rows =
      await db()`SELECT ludex.account_read_library(${uid}) AS data,version,updated_at FROM ludex.users WHERE id=${uid}`;
    return NextResponse.json(rows[0] || { data: emptyLibrary(), version: 0 }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return apiError(databaseError(e));
  }
}
export async function PUT(request: Request) {
  if (!sameOrigin(request))
    return NextResponse.json({ error: "Geçersiz kaynak." }, { status: 403 });
  const uid = await currentUser();
  if (
    uid &&
    request.headers.get("x-ludex-account") !== uid &&
    (uid !== "owner" || request.headers.has("x-ludex-account"))
  )
    return NextResponse.json(
      { error: "Hesap değişti. Sayfayı yenile." },
      { status: 401 },
    );
  if (!uid)
    return NextResponse.json({ error: "Oturumun sona erdi." }, { status: 401 });
  try {
    if (Number(request.headers.get("content-length")) > 3000000)
      return NextResponse.json(
        { error: "Koleksiyon 3 MB sınırını aşıyor." },
        { status: 413 },
      );
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 3000000)
      return NextResponse.json(
        { error: "Koleksiyon çok büyük." },
        { status: 413 },
      );
    const body = JSON.parse(raw);
    const result = librarySchema.safeParse(body.data);
    if (
      !result.success ||
      !Number.isSafeInteger(body.version) ||
      body.version < 0
    )
      return NextResponse.json(
        { error: "Koleksiyon verisi geçersiz." },
        { status: 400 },
      );
    const sql = db();
    const [prior] =
      await sql`SELECT ludex.account_read_library(${uid}) data FROM ludex.users WHERE id=${uid}`;
    const before = prior?.data ? librarySchema.parse(prior.data) : null;
    if (before) {
      const byId = new Map(allEntries(before).map((e) => [e.game.id, e.game]));
      for (const entry of allEntries(result.data)) {
        const old = byId.get(entry.game.id);
        if (old?.igdbId === entry.game.igdbId && old?.igdbId)
          entry.game = preferCatalog(old, entry.game);
      }
    }
    const rows =
      await sql`SELECT ludex.account_save_library(${uid},${body.version},${JSON.stringify(result.data)}::jsonb) AS version`;
    if (!rows.length)
      return NextResponse.json(
        {
          error:
            "Koleksiyon başka bir cihazda değişti. Buluttan yeniden yükleyerek devam et.",
        },
        { status: 409 },
      );
    // Saved: the public moments of this change follow the response.
    after(() => recordActivity(uid, before, result.data, body.postImages));
    return NextResponse.json({ version: Number(rows[0].version) });
  } catch (error) {
    if ((error as { code?: string }).code === "40001")
      return NextResponse.json(
        {
          code: "VERSION_CONFLICT",
          error:
            "Koleksiyon başka bir cihazda değişti. Yerel taslağın korundu; buluttan yeniden yükle.",
        },
        { status: 409 },
      );
    return apiError(databaseError(error));
  }
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request))
    return apiError(new ServiceError("FORBIDDEN", 403, "Geçersiz kaynak."));
  const uid = await currentUser();
  if (
    uid &&
    request.headers.get("x-ludex-account") !== uid &&
    (uid !== "owner" || request.headers.has("x-ludex-account"))
  )
    return NextResponse.json(
      { error: "Hesap değişti. Sayfayı yenile." },
      { status: 401 },
    );
  if (!uid)
    return apiError(new ServiceError("AUTH_REQUIRED", 401, "Oturum gerekli."));
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 3000000)
      return apiError(
        new ServiceError("VALIDATION_ERROR", 413, "İstek çok büyük."),
      );
    const body = JSON.parse(raw),
      parsed = entrySchema.safeParse(body.entry);
    if (
      !parsed.success ||
      !Number.isSafeInteger(body.version) ||
      body.version < 0 ||
      typeof body.active !== "boolean" ||
      !Array.isArray(body.ranking)
    )
      return apiError(
        new ServiceError("VALIDATION_ERROR", 400, "Geçersiz oyun kaydı."),
      );
    const sql = db();
    const rows =
      await sql`SELECT ludex.account_read_library(${uid}) data,version FROM ludex.users WHERE id=${uid}`;
    const actual = rows[0]?.version ?? 0;
    if (Number(actual) !== body.version)
      return apiError(
        new ServiceError(
          "VERSION_CONFLICT",
          409,
          "Başka cihazda değişiklik var.",
        ),
      );
    const current = librarySchema.parse(rows[0]?.data ?? emptyLibrary());
    const previous = allEntries(current).find(
      (e) => e.game.id === parsed.data.game.id,
    )?.game;
    if (previous?.igdbId && previous.igdbId === parsed.data.game.igdbId)
      parsed.data.game = preferCatalog(previous, parsed.data.game);
    let modified = upsertEntry(current, parsed.data);
    if (!body.active) modified = removeEntry(modified, parsed.data.game.id);
    const verified = librarySchema.safeParse({
      ...modified,
      ranking: body.ranking,
    });
    if (!verified.success)
      return apiError(
        new ServiceError(
          "VALIDATION_ERROR",
          400,
          "Oyun kimliği veya sıralama çakışıyor.",
        ),
      );
    const result =
      await sql`SELECT ludex.account_patch_entry(${uid},${body.version},${JSON.stringify(parsed.data)}::jsonb,${body.active},${JSON.stringify(body.ranking)}::jsonb) version`;
    after(() => recordActivity(uid, current, verified.data, body.postImages));
    return NextResponse.json({ version: Number(result[0].version) });
  } catch (e) {
    if ((e as { code?: string }).code === "40001")
      return apiError(
        new ServiceError(
          "VERSION_CONFLICT",
          409,
          "Başka cihazda değişiklik var.",
        ),
      );
    if (e instanceof SyntaxError)
      return apiError(
        new ServiceError("VALIDATION_ERROR", 400, "Geçersiz JSON."),
      );
    return apiError(databaseError(e));
  }
}
