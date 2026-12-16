import "server-only";
import push from "web-push";
import { db } from "./db";
import { subscription } from "./push-schema";
export function vapid() {
  const keys = JSON.parse(process.env.VAPID_KEYS || "null");
  if (!keys?.publicKey || !keys?.privateKey) throw Error("Push configuration");
  return {
    publicKey: keys.publicKey as string,
    privateKey: keys.privateKey as string,
    subject: "https://gamecol-two.vercel.app/",
  };
}
// Claim each device independently. Concurrent callbacks skip active leases.
export async function deliver() {
  if (!process.env.VAPID_KEYS) return;
  try {
    const sql = db(),
      vapidDetails = vapid();
    await sql`DELETE FROM ludex.push_jobs j USING ludex.notifications n WHERE j.notice=n.id AND (n.read OR n.created_at<now()-interval '1 hour' OR (j.attempts>=3 AND j.available_at<=now()))`;
    const jobs = await sql`WITH due AS (
 SELECT j.notice,j.device FROM ludex.push_jobs j JOIN ludex.notifications n ON n.id=j.notice
 WHERE NOT n.read AND j.available_at<=now() AND j.attempts<3 ORDER BY j.available_at LIMIT 24 FOR UPDATE OF j SKIP LOCKED
 ), claimed AS (
 UPDATE ludex.push_jobs j SET available_at=now()+interval '1 minute',attempts=attempts+1
 FROM due WHERE j.notice=due.notice AND j.device=due.device RETURNING j.notice,j.device)
 SELECT c.*,d.endpoint,d.auth,d.p256dh,n.kind FROM claimed c JOIN ludex.notifications n ON n.id=c.notice
 JOIN ludex.push_devices d ON d.id=c.device AND d.owner_id=n.recipient`;
    await Promise.allSettled(
      jobs.map(async (j) => {
        const target = subscription.safeParse({
          endpoint: j.endpoint,
          keys: { auth: j.auth, p256dh: j.p256dh },
        });
        if (!target.success) return;
        try {
          await push.sendNotification(
            target.data,
            JSON.stringify({ kind: j.kind, id: j.notice }),
            { vapidDetails, TTL: 1800, timeout: 6500 },
          );
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410)
            await sql`DELETE FROM ludex.push_devices WHERE id=${j.device} AND auth=${j.auth}`;
          return;
        }
        await sql`DELETE FROM ludex.push_jobs WHERE notice=${j.notice} AND device=${j.device}`;
      }),
    );
  } catch {
    console.warn("Web push delivery unavailable");
  }
}
