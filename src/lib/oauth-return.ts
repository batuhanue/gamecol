import { NextRequest, NextResponse } from "next/server";
import type { NeonAuth } from "@neondatabase/auth/next/server";

export const returnPath = "/auth/callback";
const verifier = "neon_auth_session_verifier";

export async function finishGoogleLogin(
  request: NextRequest,
  auth: NeonAuth | null,
  origin: string,
) {
  const redirect = (status: string) => {
    const target = new URL("/", origin);
    target.searchParams.set("login", status);
    return NextResponse.redirect(target, {
      status: 303,
      headers: {
        "cache-control": "private, no-store",
        "referrer-policy": "no-referrer",
      },
    });
  };
  const value = request.nextUrl.searchParams.get(verifier);
  if (!auth || !value || request.nextUrl.origin !== origin)
    return redirect("failed");
  // Normalize in-flight returns to "/" from earlier deployments too. Neon skips
  // the login page before it checks the OAuth verifier.
  const url = new URL(returnPath, origin);
  url.searchParams.set(verifier, value);
  const exchange = new NextRequest(url, {
    headers: { cookie: request.headers.get("cookie") ?? "", origin },
  });
  try {
    const result = await auth.middleware({ loginUrl: "/" })(exchange);
    const cookies = result.headers.getSetCookie();
    if (
      !cookies.some(
        (c) =>
          /^__Secure-neon-auth\.session_token=[^;]+;/.test(c) &&
          !/max-age=0(;|$)/i.test(c),
      )
    )
      return redirect("expired");
    const out = redirect("complete");
    for (const cookie of cookies) out.headers.append("set-cookie", cookie);
    return out;
  } catch {
    return redirect("failed");
  }
}
