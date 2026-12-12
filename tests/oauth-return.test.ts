import { test } from "node:test";
import assert from "node:assert/strict";
import { createNeonAuth } from "@neondatabase/auth/next/server";
import { NextRequest } from "next/server";
import { finishGoogleLogin, returnPath } from "../src/lib/oauth-return";

test("Neon verifier is exchanged before opening the login page and secrets stay out of the final URL", async (t) => {
  const origin = "https://studio.example";
  const auth = createNeonAuth({
    baseUrl: "https://auth.example/auth",
    cookies: { secret: "a".repeat(48) },
    logLevel: "silent",
  });
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string) => {
    const url = new URL(input);
    if (url.searchParams.has("neon_auth_session_verifier")) {
      calls.push(url.pathname);
      return Response.json(
        {},
        {
          headers: {
            "Set-Cookie":
              "__Secure-neon-auth.session_token=example; Secure; HttpOnly; Path=/; SameSite=Lax",
          },
        },
      );
    }
    return Response.json({ session: null, user: null });
  });
  const request = (path: string) =>
    new NextRequest(origin + path + "?neon_auth_session_verifier=sample", {
      headers: { cookie: "__Secure-neon-auth.session_challenge=sample" },
    });
  await auth.middleware({ loginUrl: "/" })(request("/"));
  assert.equal(calls.length, 0);
  for (const path of ["/", returnPath]) {
    const response = await finishGoogleLogin(request(path), auth, origin);
    assert.equal(response.headers.get("location"), origin + "/?login=complete");
    assert.ok(
      response.headers
        .getSetCookie()
        .some((c) => c.includes("session_token=example")),
    );
  }
  assert.deepEqual(calls, ["/auth/get-session", "/auth/get-session"]);
  const missing = await finishGoogleLogin(
    new NextRequest(origin + returnPath + "?neon_auth_session_verifier=sample"),
    auth,
    origin,
  );
  assert.equal(missing.headers.get("location"), origin + "/?login=expired");
  assert.equal(missing.headers.has("set-cookie"), false);
});
