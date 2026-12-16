import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import { catalog, demoLibrary } from "../src/lib/catalog";
import {
  activityFrom,
  communityAction,
  handleSchema,
  libraryStats,
  libraryItems,
  relativeTime,
  suggestHandle,
} from "../src/lib/community";
import { chooseBest } from "../src/lib/ceremonies";
import { newEntry, upsertEntry, type Library } from "../src/lib/model";

const clone = (l: Library) => structuredClone(l);

test("activity: additions, score changes and Best for Me, never private fields", () => {
  const prior = demoLibrary();
  const next = clone(prior);
  const extra = catalog.find(
    (g) => !prior.entries.some((e) => e.game.id === g.id),
  );
  assert.ok(extra);
  const added = upsertEntry(next, { ...newEntry(extra), rating: 7.5 });
  added.entries[0].rating = 3.2;
  const withBest = chooseBest(added, added.entries[0].game.id, "Çünkü");
  const events = activityFrom(prior, withBest);
  const kinds = events.map((e) => e.kind).sort();
  assert.deepEqual(kinds, ["add", "best", "rating", "rating"]);
  const text = JSON.stringify(events);
  assert.ok(!text.includes("Çünkü"));
  for (const secret of ["notes", "playSessions", "copies", "review"])
    assert.ok(!text.includes(`"${secret}"`), secret);
});

test("activity: a first upload or a large import is not a flood", () => {
  const lib = demoLibrary();
  assert.deepEqual(activityFrom(null, lib), []);
  const small = clone(lib);
  small.entries = small.entries.slice(0, 1);
  small.archivedEntries = [];
  const events = activityFrom(small, lib);
  assert.equal(events.length, 1);
  assert.equal(events[0].kind, "bulk");
  assert.equal(
    events[0].kind === "bulk" && events[0].count,
    lib.entries.length - 1,
  );
  // unchanged archives say nothing
  assert.deepEqual(activityFrom(lib, clone(lib)), []);
});

test("handles, actions and display helpers", () => {
  assert.equal(handleSchema.safeParse("Batu_92").data, "batu_92");
  for (const bad of ["ab", "admin", "_batu", "batu.", "çağ", "a".repeat(21)])
    assert.equal(handleSchema.safeParse(bad).success, false, bad);
  assert.equal(suggestHandle("Ayşe Çağlar"), "ayse_caglar");
  assert.equal(suggestHandle("Ö"), "oyuncu_o");
  assert.equal(
    communityAction.safeParse({ type: "publish", body: "  " }).success,
    false,
  );
  assert.equal(
    communityAction.safeParse({ type: "follow", handle: "ayse", on: true })
      .success,
    true,
  );
  const now = Date.parse("2026-12-16T12:00:00Z");
  assert.equal(relativeTime("2026-12-16T11:59:50Z", now), "şimdi");
  assert.equal(relativeTime("2026-12-16T11:30:00Z", now), "30 dk");
  assert.equal(relativeTime("2026-12-16T09:00:00Z", now), "3 sa");
  const stats = libraryStats(libraryItems(demoLibrary()));
  assert.ok(stats.games > 0 && stats.rated > 0 && stats.average! <= 10);
});

test("social SQL: profiles, feed scopes, privacy and coalescing", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "CREATE TABLE public.libraries(owner_id text PRIMARY KEY,data jsonb,version int,updated_at timestamptz)",
    );
    for (const f of (await readdir("migrations")).sort())
      await db.exec(await readFile("migrations/" + f, "utf8"));
    await db.query("SELECT ludex.account_save_library('owner',0,$1::jsonb)", [
      JSON.stringify(demoLibrary()),
    ]);
    const profile = (handle: string, share = true, pub = true) =>
      JSON.stringify({
        handle,
        name: handle,
        bio: "",
        shareActivity: share,
        publicLibrary: pub,
      });
    // no profile, nothing recorded
    const none = await db.query<{ n: number }>(
      "SELECT ludex.social_record('owner',$1::jsonb) n",
      [JSON.stringify([{ kind: "add", game: { id: "g", title: "G" } }])],
    );
    assert.equal(none.rows[0].n, 0);
    await db.query("SELECT ludex.social_save_profile('owner',$1::jsonb)", [
      profile("batu"),
    ]);
    await db.query("SELECT ludex.social_save_profile('u_b',$1::jsonb)", [
      profile("ayse", true, false),
    ]);
    await assert.rejects(
      db.query("SELECT ludex.social_save_profile('u_c',$1::jsonb)", [
        profile("ayse"),
      ]),
      /duplicate|unique/i,
    );
    const rating = (r: number) => ({
      kind: "rating",
      game: { id: "demo-ori", title: "Ori" },
      rating: r,
    });
    await db.query("SELECT ludex.social_record('owner',$1::jsonb)", [
      JSON.stringify([rating(9), rating(9.5)]),
    ]);
    const posted = await db.query<{ r: { id: string } }>(
      "WITH p AS (INSERT INTO ludex.posts(author,kind,body,game) VALUES('u_b','text','Merhaba',NULL) RETURNING *) SELECT ludex.social_post(p,'u_b') r FROM p",
    );
    assert.ok(posted.rows[0].r.id);
    type P = { kind: string; payload: { rating?: number }; mine: boolean };
    const feed = async (viewer: string, scope: string, target?: string) =>
      (
        await db.query<{ r: P[] }>(
          "SELECT ludex.social_feed($1,$2,$3,null,20) r",
          [viewer, scope, target ?? null],
        )
      ).rows[0].r;
    const all = await feed("owner", "all");
    assert.equal(all.filter((p) => p.kind === "rating").length, 1);
    assert.equal(all.find((p) => p.kind === "rating")!.payload.rating, 9.5);
    assert.equal((await feed("owner", "following")).length, 1);
    await db.query("INSERT INTO ludex.follows VALUES('owner','u_b')");
    assert.equal((await feed("owner", "following")).length, 2);
    assert.equal((await feed("u_b", "user", "batu")).length, 1);
    // a private library stays private to others, visible to its owner
    type V = { library: unknown[] | null; self: boolean; followers: number };
    const view = async (viewer: string, h: string) =>
      (
        await db.query<{ r: V }>("SELECT ludex.social_profile($1,$2) r", [
          viewer,
          h,
        ])
      ).rows[0].r;
    // an accepted follower sees a private account; everyone else does not
    assert.ok((await view("owner", "ayse")).library);
    assert.equal((await view("u_c", "ayse")).library, null);
    assert.equal((await view("owner", "ayse")).followers, 1);
    assert.ok((await view("u_b", "batu")).library!.length > 0);
    assert.equal((await view("owner", "batu")).self, true);
    const bannerId = demoLibrary().entries[0].game.id;
    const style = async (uid: string, handle: string) =>
      db.query<{ r: { bannerId: string } }>(
        "select ludex.social_style($1,$2::jsonb) r",
        [uid, JSON.stringify({ ...JSON.parse(profile(handle)), bannerId })],
      );
    assert.equal((await style("owner", "batu")).rows[0].r.bannerId, bannerId);
    await assert.rejects(style("u_b", "ayse"), /Unavailable showcase game/);
    assert.equal((await view("u_c", "ayse")).library, null);
    await db.exec(await readFile("migrations/008_showcase.sql", "utf8"));
    // turning sharing off removes automatic posts, keeps written ones
    await db.query("SELECT ludex.social_save_profile('owner',$1::jsonb)", [
      profile("batu", false),
    ]);
    assert.equal((await feed("u_b", "user", "batu")).length, 0);
    assert.equal((await feed("u_b", "user", "ayse")).length, 1);
  } finally {
    await db.close();
  }
});

test("editing fixture artwork cannot mutate the catalogue or other accounts", () => {
  const first = demoLibrary().entries[0].game;
  const original = first.cover;
  first.cover = "";
  assert.ok(original);
  assert.equal(demoLibrary().entries[0].game.cover, original);
  assert.equal(catalog[0].cover, original);
});

test("private accounts, follow requests and notifications", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "CREATE TABLE public.libraries(owner_id text PRIMARY KEY,data jsonb,version int,updated_at timestamptz)",
    );
    for (const f of (await readdir("migrations")).sort())
      await db.exec(await readFile("migrations/" + f, "utf8"));
    const save = (uid: string, handle: string, pub: boolean) =>
      db.query("SELECT ludex.social_save_profile($1,$2::jsonb)", [
        uid,
        JSON.stringify({
          handle,
          name: handle,
          bio: "",
          shareActivity: true,
          publicLibrary: pub,
        }),
      ]);
    await save("u_a", "ayse", false);
    await save("u_m", "mert", true);
    await save("u_d", "deniz", true);
    const one = async <T>(q: string, args: unknown[]) =>
      (await db.query<{ r: T }>(q, args)).rows[0].r;
    const follow = (uid: string, h: string, on = true) =>
      one<string | null>("SELECT ludex.social_follow($1,$2,$3) r", [
        uid,
        h,
        on,
      ]);
    type N = {
      unread: number;
      items: {
        kind: string;
        actor: { handle: string };
        pending?: boolean;
        snippet?: string;
        post?: string;
      }[];
    };
    const inbox = (uid: string) =>
      one<N>("SELECT ludex.social_notifications($1) r", [uid]);
    const feed = (viewer: string, scope: string, target: string | null) =>
      one<{ id: string }[]>("SELECT ludex.social_feed($1,$2,$3,null,20) r", [
        viewer,
        scope,
        target,
      ]);
    const view = (viewer: string, h: string) =>
      one<{
        locked: boolean;
        requested: boolean;
        following: boolean;
        followers: number;
        library: unknown[] | null;
      }>("SELECT ludex.social_profile($1,$2) r", [viewer, h]);
    const post = await one<string>(
      "INSERT INTO ludex.posts(author,kind,body) VALUES('u_a','text','Gizli yazı') RETURNING id r",
      [],
    );

    // no profile, no follow; your own handle neither
    assert.equal(await follow("u_x", "ayse"), null);
    assert.equal(await follow("u_a", "ayse"), null);
    // a private account: request first, nothing visible yet
    assert.equal(await follow("u_m", "ayse"), "pending");
    let v = await view("u_m", "ayse");
    assert.deepEqual(
      [v.locked, v.requested, v.following, v.followers],
      [true, true, false, 0],
    );
    assert.equal(v.library, null);
    assert.equal((await feed("u_m", "user", "ayse")).length, 0);
    assert.equal((await feed("u_m", "post", post)).length, 0);
    let n = await inbox("u_a");
    assert.equal(n.unread, 1);
    assert.deepEqual(
      [n.items[0].kind, n.items[0].actor.handle, n.items[0].pending],
      ["request", "mert", true],
    );
    // approving lets them in and tells them
    assert.equal(
      await one("SELECT ludex.social_respond('u_a','mert',true) r", []),
      true,
    );
    v = await view("u_m", "ayse");
    assert.deepEqual([v.locked, v.following, v.followers], [false, true, 1]);
    assert.equal((await feed("u_m", "post", post)).length, 1);
    assert.equal((await inbox("u_m")).items[0].kind, "accepted");
    n = await inbox("u_a");
    assert.deepEqual(
      n.items.map((i) => i.kind),
      ["follow"],
    );
    assert.equal(n.unread, 0);
    // a declined request leaves nothing behind
    assert.equal(await follow("u_d", "ayse"), "pending");
    await one("SELECT ludex.social_respond('u_a','deniz',false) r", []);
    assert.equal((await view("u_d", "ayse")).requested, false);
    assert.equal((await inbox("u_a")).items.length, 1);
    // likes and comments reach the author once; undoing removes the notice
    await db.query("INSERT INTO ludex.likes VALUES($1,'u_m')", [post]);
    await db.query("INSERT INTO ludex.likes VALUES($1,'u_a')", [post]);
    await db.query(
      "INSERT INTO ludex.comments(post,author,body) VALUES($1,'u_m','Harika')",
      [post],
    );
    n = await inbox("u_a");
    assert.deepEqual(
      n.items.slice(0, 2).map((i) => [i.kind, i.snippet]),
      [
        ["comment", "Harika"],
        ["like", "Gizli yazı"],
      ],
    );
    assert.equal(n.unread, 2);
    await db.query("DELETE FROM ludex.likes WHERE member='u_m'");
    assert.equal(
      (await inbox("u_a")).items.filter((i) => i.kind === "like").length,
      0,
    );
    await db.query(
      "UPDATE ludex.notifications SET read=true WHERE recipient='u_a'",
    );
    assert.equal(await one("SELECT ludex.social_unread('u_a') r", []), 0);
    // a public account is followed at once; going public admits waiting requests
    assert.equal(await follow("u_a", "mert"), "accepted");
    assert.equal(await follow("u_d", "ayse"), "pending");
    await save("u_a", "ayse", true);
    assert.equal((await view("u_d", "ayse")).following, true);
    assert.equal((await feed("u_d", "following", null)).length, 1);
    // unfollowing takes the follow notice away
    assert.equal(await follow("u_d", "ayse", false), "none");
    assert.ok(
      !(await inbox("u_a")).items.some((i) => i.actor.handle === "deniz"),
    );
  } finally {
    await db.close();
  }
});

test("push jobs are per recipient device and disappear on undo", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "CREATE TABLE public.libraries(owner_id text PRIMARY KEY,data jsonb,version int,updated_at timestamptz)",
    );
    for (const file of (await readdir("migrations")).sort())
      await db.exec(await readFile("migrations/" + file, "utf8"));
    await db.exec(await readFile("migrations/010_web_push.sql", "utf8"));
    await db.exec(
      "INSERT INTO ludex.push_devices(owner_id,endpoint,p256dh,auth) VALUES ('a','d1','p','k'),('a','d2','p','k'),('b','d3','p','k'); INSERT INTO ludex.posts(author,body) VALUES ('a','post');INSERT INTO ludex.likes(post,member) SELECT id,'b' FROM ludex.posts",
    );
    const jobs = async () =>
      (
        await db.query(
          "select owner_id from ludex.push_jobs join ludex.push_devices on device=id",
        )
      ).rows;
    assert.deepEqual(await jobs(), [{ owner_id: "a" }, { owner_id: "a" }]);
    await db.exec("DELETE FROM ludex.likes");
    assert.equal((await jobs()).length, 0);
  } finally {
    await db.close();
  }
});
test("device push accepts only known HTTPS gateways", async () => {
  const { endpoint } = await import("../src/lib/push-schema");
  assert.ok(
    endpoint.safeParse("https://fcm.googleapis.com/fcm/send/device").success,
  );
  for (const bad of [
    "http://localhost/",
    "https://fcm.googleapis.com.example.org/path",
    "https://user@web.push.apple.com/path",
  ])
    assert.equal(endpoint.safeParse(bad).success, false);
});
test("art selections are scoped to each event and to the matching game", async () => {
  const { selectedActivity, postImages } = await import("../src/lib/community");
  const base = demoLibrary(),
    next = clone(base);
  const entry = next.entries[0];
  entry.rating = 3;
  const id = entry.game.id,
    images = postImages(entry);
  const best = chooseBest(next, id, "");
  const events = selectedActivity(base, best, [
    { id, kind: "best", image: images[0] },
    { id, kind: "rating", image: images[1] },
  ]);
  assert.equal(events.find((x) => x.kind === "best")?.game.hero, images[0]);
  assert.equal(events.find((x) => x.kind === "rating")?.game.hero, images[1]);
  const other = next.entries[1].game.cover;
  assert.notEqual(
    selectedActivity(base, next, [{ id, kind: "rating", image: other }]).find(
      (x) => x.kind === "rating",
    )?.game.hero,
    other,
  );
  assert.deepEqual(postImages(entry), images);
});
