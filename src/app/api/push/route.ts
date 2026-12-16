import { currentUser, sameOrigin } from "@/lib/auth";
import { db, takeLimit } from "@/lib/db";
import { subscription } from "@/lib/push-schema";
import { vapid } from "@/lib/web-push";
export const runtime = "nodejs";
const reply = (data: object, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private,no-store" },
  });
async function handle(req: Request) {
  try {
    const uid = await currentUser();
    if (!uid || req.headers.get("x-ludex-account") !== uid)
      return reply({}, 401);
    if (req.method === "GET") return reply({ publicKey: vapid().publicKey });
    if (!sameOrigin(req)) return reply({}, 403);
    if (!(await takeLimit("push-" + uid, 20, 60))) return reply({}, 429);
    const raw = await req.text();
    if (raw.length > 4096) return reply({}, 413);
    const parsed = subscription.safeParse(JSON.parse(raw));
    if (!parsed.success) return reply({}, 400);
    const {
        endpoint,
        keys: { auth, p256dh },
      } = parsed.data,
      sql = db();
    if (req.method === "DELETE") {
      await sql`DELETE FROM ludex.push_devices WHERE owner_id=${uid} AND endpoint=${endpoint} AND auth=${auth}`;
    } else if (new URL(req.url).searchParams.has("check")) {
      const rows =
        await sql`SELECT 1 FROM ludex.push_devices WHERE owner_id=${uid} AND endpoint=${endpoint} AND auth=${auth}`;
      return reply({ enabled: !!rows.length });
    } else {
      vapid();
      const rows =
        await sql`INSERT INTO ludex.push_devices(owner_id,endpoint,auth,p256dh) VALUES(${uid},${endpoint},${auth},${p256dh})
 ON CONFLICT(endpoint) DO UPDATE SET updated_at=now() WHERE ludex.push_devices.owner_id=excluded.owner_id AND ludex.push_devices.auth=excluded.auth RETURNING id`;
      if (!rows.length) return reply({}, 409);
    }
    return reply({ ok: true });
  } catch {
    return reply({}, 503);
  }
}
export const GET = handle,
  POST = handle,
  DELETE = handle;
