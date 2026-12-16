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
    assert.equal((await view("owner", "ayse")).library, null);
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
    assert.equal((await view("owner", "ayse")).library, null);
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
