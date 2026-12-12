import { createHash } from "node:crypto";
import "server-only";
import { createNeonAuth } from "@neondatabase/auth/next/server";

export function googleAuth() {
  const baseUrl = process.env.LUDEX_AUTH_URL,
    secret = process.env.LUDEX_AUTH_COOKIE_SECRET;
  if (
    !baseUrl ||
    !secret ||
    secret.length < 32 ||
    !process.env.LUDEX_AUTH_ORIGIN
  )
    return null;
  return createNeonAuth({
    baseUrl,
    cookies: { secret, sessionDataTtl: 30 },
    logLevel: "silent",
  });
}
export async function googleIdentity() {
  const auth = googleAuth();
  if (!auth) return null;
  const { data } = await auth.getSession();
  if (!data?.user?.emailVerified || !data.user.id) return null;
  const email = data.user.email.toLowerCase();
  const uid =
    email === process.env.LUDEX_GOOGLE_OWNER?.trim().toLowerCase()
      ? "owner"
      : "u_" + createHash("sha256").update(data.user.id).digest("hex");
  return { uid, email };
}
