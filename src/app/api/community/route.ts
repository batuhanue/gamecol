import { after } from "next/server";
import { deliver } from "@/lib/web-push";
import { currentUser, sameOrigin } from "@/lib/auth";
import { db, databaseUrl, takeLimit } from "@/lib/db";
import { communityAction, handleSchema } from "@/lib/community";
import { socialMissing } from "@/lib/social";
import { z } from "zod";

export const runtime = "nodejs";
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private,no-store" },
  });
const fail = (status: number, error: string, code?: string) =>
  json({ error, code }, status);

/** Same account rule as /api/library: the header names the signed-in
 *  account, and a password owner may omit it. */
async function viewer(req: Request) {
  const uid = await currentUser();
  if (!uid) return null;
  const header = req.headers.get("x-ludex-account");
  if (header !== uid && (uid !== "owner" || header !== null)) return null;
  return uid;
}
const uuid = z.string().uuid();
// Migration 009 (private accounts, notifications) may arrive after this code.
// Until it is applied the earlier behaviour stays: everyone sees, follows are
// immediate and there are no notifications.
let privacyReady = false;
async function hasPrivacy() {
  if (privacyReady) return true;
  const [row] =
    await db()`SELECT to_regprocedure('ludex.social_notifications(text)') IS NOT NULL r`;
  privacyReady = !!row?.r;
  return privacyReady;
}
const cursor = z.string().datetime().nullable();

async function read(uid: string, url: URL) {
  const sql = db();
  const p = url.searchParams;
  if (p.has("me")) {
    const [row] =
      await sql`SELECT ludex.social_me(p.user_id) || jsonb_build_object(
 'styling',to_regprocedure('ludex.social_style(text,jsonb)') is not null,
 'avatarId',to_jsonb(p)->'avatar_id','bannerId',to_jsonb(p)->'banner_id') r
 FROM ludex.profiles p WHERE p.user_id=${uid}`;
    return json({ me: row?.r ?? null });
  }
  if (p.has("profile")) {
    const handle = handleSchema.safeParse(p.get("profile"));
    if (!handle.success) return fail(404, "Profil bulunamadı.");
    // Showcase choices travel only with a profile the viewer may see.
    const [row] =
      await sql`SELECT s.r || CASE WHEN s.r->'library' <> 'null'::jsonb THEN jsonb_build_object(
 'avatarId',to_jsonb(p)->'avatar_id','bannerId',to_jsonb(p)->'banner_id') ELSE '{}'::jsonb END r
 FROM ludex.profiles p, LATERAL (SELECT ludex.social_profile(${uid},p.handle) r) s
 WHERE p.handle=${handle.data}`;
    if (row?.r?.best && !row.r.self) row.r.best.reason = "";
    return row?.r ? json(row.r) : fail(404, "Profil bulunamadı.");
  }
  if (p.has("search")) {
    const q = (p.get("search") ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_. ]/gu, "")
      .slice(0, 40);
    const [row] = await sql`SELECT ludex.social_search(${q}) r`;
    return json(row.r);
  }
  if (p.has("unread")) {
    if (!(await hasPrivacy())) return json({ unread: 0 });
    const [row] = await sql`SELECT ludex.social_unread(${uid}) r`;
    return json({ unread: row.r });
  }
  if (p.has("notifications")) {
    if (!(await hasPrivacy())) return json({ unread: 0, items: [] });
    const [row] = await sql`SELECT ludex.social_notifications(${uid}) r`;
    return json(row.r);
  }
  if (p.has("comments")) {
    const id = uuid.safeParse(p.get("comments"));
    if (!id.success) return fail(400, "Geçersiz gönderi.");
    const [row] = await sql`SELECT ludex.social_comments(${uid},${id.data}) r`;
    return json(row.r);
  }
  const scopeRaw = p.get("scope") ?? "all";
  const user = scopeRaw.startsWith("user:")
    ? handleSchema.safeParse(scopeRaw.slice(5))
    : null;
  const single = scopeRaw.startsWith("post:")
    ? uuid.safeParse(scopeRaw.slice(5))
    : null;
  const scope = user
    ? "user"
    : single
      ? "post"
      : scopeRaw === "following"
        ? "following"
        : "all";
  const before = cursor.safeParse(p.get("before"));
  if ((user && !user.success) || (single && !single.success) || !before.success)
    return fail(400, "Geçersiz akış isteği.");
  if (single && !(await hasPrivacy())) return json([]);
  const target = user?.data ?? single?.data ?? null;
  const [row] =
    await sql`SELECT ludex.social_feed(${uid},${scope},${target},${before.data},${20}) r`;
  for (const item of row.r ?? [])
    if (item.kind === "best" && !item.mine && item.payload)
      delete item.payload.reason;
  return json(row.r);
}

async function write(uid: string, req: Request) {
  const raw = await req.text();
  if (raw.length > 12000) return fail(413, "İstek çok büyük.");
  const parsed = communityAction.safeParse(JSON.parse(raw));
  if (!parsed.success) return fail(400, "Gönderi geçersiz.");
  const a = parsed.data;
  if (!(await takeLimit("community-" + uid, 60, 60)))
    return fail(429, "Biraz bekleyip yeniden dene.");
  const sql = db();
  switch (a.type) {
    case "profile": {
      try {
        const [row] =
          a.profile.bannerId !== undefined || a.profile.avatarId !== undefined
            ? await sql`SELECT ludex.social_style(${uid},${JSON.stringify(a.profile)}::jsonb) r`
            : await sql`SELECT ludex.social_save_profile(${uid},${JSON.stringify(a.profile)}::jsonb) r`;
        return json({ me: row.r });
      } catch (e) {
        if ((e as { code?: string }).code === "23505")
          return fail(409, "Bu kullanıcı adı alınmış.", "HANDLE_TAKEN");
        throw e;
      }
    }
    case "publish": {
      if (!(await takeLimit("publish-" + uid, 6, 60)))
        return fail(429, "Biraz bekleyip yeniden dene.");
      const [me] = await sql`SELECT 1 FROM ludex.profiles WHERE user_id=${uid}`;
      if (!me) return fail(409, "Önce profilini oluştur.", "NO_PROFILE");
      const [row] =
        await sql`WITH p AS (INSERT INTO ludex.posts(author,kind,body,game) VALUES(${uid},'text',${a.body},${a.game ? JSON.stringify(a.game) : null}::jsonb) RETURNING *) SELECT ludex.social_post(p,${uid}) r FROM p`;
      return json(row.r);
    }
    case "remove":
      await sql`DELETE FROM ludex.posts WHERE id=${a.id} AND author=${uid}`;
      return json({ ok: true });
    case "like":
      if (a.liked && (await hasPrivacy()))
        await sql`INSERT INTO ludex.likes(post,member) SELECT ${a.id},${uid} WHERE EXISTS(SELECT 1 FROM ludex.posts WHERE id=${a.id} AND ludex.social_sees(${uid},author)) ON CONFLICT DO NOTHING`;
      else if (a.liked)
        await sql`INSERT INTO ludex.likes(post,member) SELECT ${a.id},${uid} WHERE EXISTS(SELECT 1 FROM ludex.posts WHERE id=${a.id}) ON CONFLICT DO NOTHING`;
      else
        await sql`DELETE FROM ludex.likes WHERE post=${a.id} AND member=${uid}`;
      return json({ ok: true });
    case "comment": {
      if (!(await takeLimit("comment-" + uid, 12, 60)))
        return fail(429, "Biraz bekleyip yeniden dene.");
      const [me] = await sql`SELECT 1 FROM ludex.profiles WHERE user_id=${uid}`;
      if (!me) return fail(409, "Önce profilini oluştur.", "NO_PROFILE");
      if (await hasPrivacy())
        await sql`INSERT INTO ludex.comments(post,author,body) SELECT ${a.id},${uid},${a.body} WHERE EXISTS(SELECT 1 FROM ludex.posts WHERE id=${a.id} AND ludex.social_sees(${uid},author))`;
      else
        await sql`INSERT INTO ludex.comments(post,author,body) SELECT ${a.id},${uid},${a.body} WHERE EXISTS(SELECT 1 FROM ludex.posts WHERE id=${a.id})`;
      const [row] = await sql`SELECT ludex.social_comments(${uid},${a.id}) r`;
      return json(row.r);
    }
    case "uncomment":
      await sql`DELETE FROM ludex.comments WHERE id=${a.id} AND author=${uid}`;
      return json({ ok: true });
    case "follow": {
      if (await hasPrivacy()) {
        const [row] =
          await sql`SELECT ludex.social_follow(${uid},${a.handle},${a.on}) r`;
        if (!row?.r) {
          const [me] =
            await sql`SELECT 1 FROM ludex.profiles WHERE user_id=${uid}`;
          return me
            ? fail(404, "Profil bulunamadı.")
            : fail(409, "Önce profilini oluştur.", "NO_PROFILE");
        }
        return json({ ok: true, state: row.r });
      }
      const [target] =
        await sql`SELECT user_id FROM ludex.profiles WHERE handle=${a.handle}`;
      if (!target || target.user_id === uid)
        return fail(404, "Profil bulunamadı.");
      if (a.on)
        await sql`INSERT INTO ludex.follows(follower,followee) VALUES(${uid},${target.user_id}) ON CONFLICT DO NOTHING`;
      else
        await sql`DELETE FROM ludex.follows WHERE follower=${uid} AND followee=${target.user_id}`;
      return json({ ok: true, state: a.on ? "accepted" : "none" });
    }
    case "respond": {
      if (!(await hasPrivacy()))
        return fail(503, "Topluluk henüz hazırlanıyor.", "NOT_READY");
      const [row] =
        await sql`SELECT ludex.social_respond(${uid},${a.handle},${a.accept}) r`;
      return json({ ok: !!row?.r });
    }
    case "read":
      if (await hasPrivacy())
        await sql`UPDATE ludex.notifications SET read=true WHERE recipient=${uid} AND NOT read`;
      return json({ ok: true });
  }
}

async function handle(req: Request) {
  const uid = await viewer(req);
  if (!uid) return fail(401, "Topluluğa katılmak için giriş yap.", "AUTH");
  if (!databaseUrl()) return fail(503, "Bulut hazır değil.", "NOT_READY");
  try {
    if (req.method === "GET") {
      const url = new URL(req.url);
      if (url.searchParams.has("unread")) after(deliver);
      return await read(uid, url);
    }
    if (!sameOrigin(req)) return fail(403, "Geçersiz kaynak.");
    const result = await write(uid, req);
    if (result.ok) after(deliver);
    return result;
  } catch (e) {
    if (e instanceof SyntaxError) return fail(400, "Geçersiz istek.");
    if (socialMissing(e))
      return fail(503, "Topluluk henüz hazırlanıyor.", "NOT_READY");
    return fail(503, "Topluluk şu an yanıt vermiyor. Tekrar dene.");
  }
}
export const GET = handle;
export const POST = handle;
