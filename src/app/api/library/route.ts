import { NextResponse } from "next/server";
import { authenticated, sameOrigin } from "@/lib/auth";
import { apiError } from "@/lib/api-errors";
import { databaseError, ServiceError } from "@/lib/service-errors";
import { db, cloudReady } from "@/lib/db";
import { emptyLibrary, librarySchema } from "@/lib/model";
export const runtime = "nodejs";
export async function GET() {
  if (!(await authenticated()))
    return NextResponse.json({ error: "Giriş yapmalısın." }, { status: 401 });
  if (!cloudReady())
    return NextResponse.json({ error: "Bulut hazır değil." }, { status: 503 });
  try {
    const rows =
      await db()`SELECT ludex.read_library('owner') AS data,version,updated_at FROM ludex.users WHERE id='owner'`;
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
  if (!(await authenticated()))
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
    const rows =
      await sql`SELECT ludex.save_library('owner',${body.version},${JSON.stringify(result.data)}::jsonb) AS version`;
    if (!rows.length)
      return NextResponse.json(
        {
          error:
            "Koleksiyon başka bir cihazda değişti. Buluttan yeniden yükleyerek devam et.",
        },
        { status: 409 },
      );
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
