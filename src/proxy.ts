import { NextRequest, NextResponse } from "next/server";
import { googleAuth } from "./lib/google";
export const config = { matcher: "/" };
export function proxy(request: NextRequest) {
  if (
    request.nextUrl.searchParams.has("neon_auth_session_verifier") &&
    request.nextUrl.origin === process.env.LUDEX_AUTH_ORIGIN
  ) {
    const auth = googleAuth();
    if (auth) return auth.middleware({ loginUrl: "/" })(request);
  }
  return NextResponse.next();
}
