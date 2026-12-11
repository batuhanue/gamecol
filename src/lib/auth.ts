import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
export const cookieName = "gamecol-session";
const key = () => new TextEncoder().encode(process.env.SESSION_SECRET);
export async function authenticated() {
  if ((process.env.SESSION_SECRET?.length ?? 0) < 32) return false;
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, key(), {
      algorithms: ["HS256"],
      issuer: "gamecol",
      audience: "owner",
    });
    return payload.sub === "owner";
  } catch {
    return false;
  }
}
export async function signSession() {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("owner")
    .setIssuer("gamecol")
    .setAudience("owner")
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key());
}
export async function verifyPassword(password: string) {
  const [salt, hex] = (process.env.OWNER_PASSWORD_HASH || "").split(":");
  if (!salt || !hex || !/^[a-f0-9]{128}$/.test(hex)) return false;
  const actual = (await derive(password, salt, 64)) as Buffer;
  return timingSafeEqual(actual, Buffer.from(hex, "hex"));
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !!origin && origin === new URL(request.url).origin;
}
