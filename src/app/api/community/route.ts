import { currentUser, sameOrigin } from "@/lib/auth";
import { db, takeLimit } from "@/lib/db";
import { z } from "zod";

const id = z.string().uuid();
const action = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("publish"),
    nickname: z.string().trim().min(2).max(28),
    title: z.string().trim().min(1).max(160),
    body: z.string().trim().min(1).max(1400),
  }),
  z.object({ type: z.literal("like"), id, liked: z.boolean() }),
  z.object({ type: z.literal("remove"), id }),
]);
async function feed(req: Request) {
  const uid = await currentUser();
  if (!uid || req.headers.get("x-ludex-account") !== uid)
    return new Response(null, { status: 401 });
  const sql = db();
  if (req.method === "POST") {
    if (!sameOrigin(req)) return new Response(null, { status: 403 });
    const raw = await req.text();
    const parsed = raw.length < 10000 && action.safeParse(JSON.parse(raw));
    if (!parsed || !parsed.success) return new Response(null, { status: 400 });
    const a = parsed.data;
    if (!(await takeLimit("community-" + uid, 40, 60)))
      return new Response(null, { status: 429 });
    if (a.type === "publish") {
      if (!(await takeLimit("publish-" + uid, 5, 60)))
        return new Response(null, { status: 429 });
      await sql`INSERT INTO ludex.posts(author,nickname,title,body) VALUES(${uid},${a.nickname},${a.title},${a.body})`;
    } else if (a.type === "remove")
      await sql`DELETE FROM ludex.posts WHERE id=${a.id} AND author=${uid}`;
    else if (a.liked)
      await sql`INSERT INTO ludex.likes(post,member) VALUES(${a.id},${uid}) ON CONFLICT DO NOTHING`;
    else
      await sql`DELETE FROM ludex.likes WHERE post=${a.id} AND member=${uid}`;
  }
  const rows =
    await sql`SELECT p.id,p.title,p.nickname,p.body,p.created_at,p.author=${uid} AS mine,
 (SELECT count(*)::int FROM ludex.likes WHERE post=p.id) AS likes,
 EXISTS(SELECT 1 FROM ludex.likes WHERE post=p.id AND member=${uid}) AS liked
 FROM ludex.posts p ORDER BY created_at DESC LIMIT 50`;
  return Response.json(rows, {
    headers: { "Cache-Control": "private,no-store" },
  });
}
export async function GET(req: Request) {
  try {
    return await feed(req);
  } catch (e) {
    return new Response(null, { status: e instanceof SyntaxError ? 400 : 503 });
  }
}
export const POST = GET;
