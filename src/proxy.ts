import { NextRequest, NextResponse } from "next/server";
import { googleAuth } from "./lib/google";
import { finishGoogleLogin, returnPath } from "./lib/oauth-return";
export const config = { matcher: ["/", "/auth/callback"] };
export function proxy(request: NextRequest) {
  const origin = process.env.LUDEX_AUTH_ORIGIN;
  if (
    origin &&
    (request.nextUrl.pathname === returnPath ||
      request.nextUrl.searchParams.has("neon_auth_session_verifier"))
  ) {
    return finishGoogleLogin(request, googleAuth(), origin);
  }
  return NextResponse.next();
}
