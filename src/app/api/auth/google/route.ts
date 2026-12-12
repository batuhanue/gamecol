import { returnPath } from "@/lib/oauth-return";
import { NextResponse } from "next/server";
import { googleAuth } from "@/lib/google";
import { sameOrigin } from "@/lib/auth";
export async function POST(req: Request) {
  const auth = googleAuth(),
    origin = process.env.LUDEX_AUTH_ORIGIN;
  if (!sameOrigin(req) || !auth || origin !== new URL(req.url).origin)
    return new Response(null, { status: 403 });
  try {
    const { data } = await auth.signIn.social({
      provider: "google",
      callbackURL: origin + returnPath,
    });
    if (
      data?.url &&
      [
        "https://accounts.google.com",
        new URL(process.env.LUDEX_AUTH_URL!).origin,
      ].includes(new URL(data.url).origin)
    )
      return NextResponse.redirect(data.url, 303);
  } catch {}
  return NextResponse.redirect(origin + "/?login=failed", 303);
}
