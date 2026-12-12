import { googleIdentity } from "./google";
import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { scrypt, timingSafeEqual, randomBytes } from "node:crypto";
import { promisify } from "node:util";
import { db, cloudReady } from "./db";
const derive = promisify(scrypt);
export const cookieName = "gamecol-session";
const key = () => new TextEncoder().encode(process.env.SESSION_SECRET);
const issuer = () => `ludex:${process.env.VERCEL_ENV ?? "local"}`;
async function sessionId() {
  if (!cloudReady()) return null;
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), {
      algorithms: ["HS256"],
      issuer: issuer(),
      audience: "owner",
    });
    return payload.sub === "owner" &&
      typeof payload.jti === "string" &&
      /^[0-9a-f]{64}$/.test(payload.jti)
      ? payload.jti
      : null;
  } catch {
    return null;
  }
}
export async function currentUser() {
  const google = await googleIdentity().catch(() => null);
  return google?.uid ?? ((await passwordOwner()) ? "owner" : null);
}
export async function authenticated() {
  return !!(await currentUser());
}
async function passwordOwner() {
  const id = await sessionId();
  if (!id) return false;
  try {
    return (
      (
        await db()`SELECT 1 FROM ludex.sessions WHERE id=${id} AND owner_id='owner' AND expires_at>now()`
      ).length === 1
    );
  } catch {
    return false;
  }
}
export async function signSession() {
  const id = randomBytes(32).toString("hex");
  const sql = db();
  await sql.transaction([
    sql`DELETE FROM ludex.sessions WHERE expires_at<=now()`,
    sql`INSERT INTO ludex.sessions(id,owner_id,expires_at) VALUES(${id},'owner',now()+interval '7 days')`,
  ]);
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("owner")
    .setIssuer(issuer())
    .setAudience("owner")
    .setJti(id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key());
}
export async function revokeSession() {
  const id = await sessionId();
  if (id)
    await db()`DELETE FROM ludex.sessions WHERE id=${id} AND owner_id='owner'`;
}
export async function verifyPassword(password: string) {
  const [salt, hex] = (process.env.OWNER_PASSWORD_HASH || "").split(":");
  if (!/^[a-f0-9]{32}$/.test(salt ?? "") || !/^[a-f0-9]{128}$/.test(hex ?? ""))
    return false;
  const actual = (await derive(password, salt, 64)) as Buffer;
  return timingSafeEqual(actual, Buffer.from(hex, "hex"));
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !!origin && origin === new URL(request.url).origin;
}
