import { googleAuth, googleIdentity } from "@/lib/google";
import { databaseUrl } from "@/lib/db";
import { NextResponse } from "next/server";
import {
  authenticated,
  cookieName,
  sameOrigin,
  signSession,
  verifyPassword,
  revokeSession,
} from "@/lib/auth";
import { databaseError } from "@/lib/service-errors";
import { apiError } from "@/lib/api-errors";
import { cloudReady, takeLimit } from "@/lib/db";
export const runtime = "nodejs";
export async function GET() {
  const identity = await googleIdentity().catch(() => null);
  return NextResponse.json(
    {
      configured: cloudReady(),
      google: !!googleAuth(),
      origin: process.env.LUDEX_AUTH_ORIGIN,
      identity,
      account:
        identity === "owner" ? process.env.LUDEX_GOOGLE_OWNER : undefined,
      authenticated:
        identity === "owner"
          ? !!databaseUrl()
          : !identity && cloudReady() && (await authenticated()),
      steamgriddb: Boolean(process.env.STEAMGRIDDB_API_KEY),
      igdb: Boolean(
        process.env.IGDB_CLIENT_ID && process.env.IGDB_CLIENT_SECRET,
      ),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(request: Request) {
  if (!sameOrigin(request))
    return NextResponse.json(
      { error: "Geçersiz istek kaynağı." },
      { status: 403 },
    );
  if (!cloudReady())
    return NextResponse.json(
      {
        error:
          "Bulut hesabı henüz yapılandırılmadı. Yerel koleksiyonunu kullanabilirsin.",
      },
      { status: 503 },
    );
  try {
    if (Number(request.headers.get("content-length")) > 2048)
      return NextResponse.json({ error: "İstek çok büyük." }, { status: 413 });
    const raw = await request.text();
    if (raw.length > 2048)
      return NextResponse.json({ error: "İstek çok büyük." }, { status: 413 });
    const body = JSON.parse(raw);
    if (typeof body.password !== "string" || body.password.length > 256)
      return NextResponse.json({ error: "Geçersiz parola." }, { status: 400 });
    if (!(await takeLimit("owner-login", 10, 900)))
      return NextResponse.json(
        { error: "Çok fazla deneme. 15 dakika sonra tekrar dene." },
        { status: 429 },
      );
    if (!(await verifyPassword(body.password)))
      return NextResponse.json(
        { error: "Parola doğru değil." },
        { status: 401 },
      );
    const res = NextResponse.json({ ok: true });
    res.cookies.set(cookieName, await signSession(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 604800,
    });
    return res;
  } catch (e) {
    return apiError(databaseError(e));
  }
}
export async function DELETE(request: Request) {
  if (!sameOrigin(request))
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 403 });
  try {
    if (googleAuth() && (await googleAuth()!.signOut()).error)
      throw new Error();
    await revokeSession();
  } catch (e) {
    return apiError(databaseError(e));
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(cookieName, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
