import { test } from "node:test";
import assert from "node:assert/strict";
import {
  readTaxonomy,
  taxonomyQuery,
  Taxonomy,
} from "../src/lib/discover/taxonomy";
import {
  catalogPlan,
  filterSchema,
  readFilter,
  writeFilter,
  bayes,
  eligibility,
} from "../src/lib/discover/query";
import { shelves } from "../src/lib/discover/shelves";
import { createEngine, Deps } from "../src/lib/discover/engine";
import {
  canonical,
  spread,
  limitRepeats,
  seriesOf,
} from "../src/lib/discover/quality";
import { mapGame, RawGame } from "../src/lib/igdb-client";
import type { Game } from "../src/lib/model";

// A deliberately mixed fixture catalogue: eras, genres, series, sample
// sizes and missing values.
const genres = [
  "Adventure",
  "Role-playing (RPG)",
  "Indie",
  "Racing",
  "Strategy",
  "Shooter",
];
const series = ["Halo", "Zelda", "Ori", undefined, undefined, undefined];
export const fixture: RawGame[] = Array.from({ length: 300 }, (_, i) => ({
  id: i + 1,
  name: `Game ${i + 1}`,
  first_release_date: Date.UTC(1985 + (i % 40), i % 12, 1) / 1000,
  cover: { image_id: "c" + (i + 1) },
  genres: [{ id: 1 + (i % 6), name: genres[i % 6] }],
  collections: series[i % 6]
    ? [{ id: 900 + (i % 6), name: series[i % 6]! }]
    : [],
  total_rating: i % 7 === 0 ? undefined : 60 + ((i * 37) % 40),
  total_rating_count: i % 7 === 0 ? undefined : 1 + ((i * 53) % 900),
  rating: 55 + ((i * 17) % 45),
  rating_count: (i * 11) % 400,
}));
const taxonomyRaw = [
  {
    name: "genres",
    result: [
      { id: 31, name: "Adventure", slug: "adventure" },
      { id: 32, name: "Indie", slug: "indie" },
      { id: 10, name: "Racing", slug: "racing" },
    ],
  },
  {
    name: "themes",
    result: [
      { id: 38, name: "Open world", slug: "open-world" },
      { id: 42, name: "Erotic", slug: "erotic" },
      { id: 19, name: "Horror", slug: "horror" },
    ],
  },
  {
    name: "modes",
    result: [{ id: 3, name: "Co-operative", slug: "co-operative" }],
  },
  {
    name: "perspectives",
    result: [{ id: 1, name: "First person", slug: "first-person" }],
  },
  {
    name: "types",
    result: [
      { id: 0, type: "Main Game" },
      { id: 8, type: "Remake" },
      { id: 9, type: "Remaster" },
      { id: 10, type: "Expanded Game" },
      { id: 4, type: "Standalone Expansion" },
      { id: 11, type: "Port" },
    ],
  },
  { name: "statuses", result: [{ id: 6, status: "Cancelled" }] },
  {
    name: "supportTypes",
    result: [
      { id: 1, name: "Audio" },
      { id: 2, name: "Subtitles" },
      { id: 3, name: "Interface" },
    ],
  },
  { name: "popularity", result: [{ id: 1, name: "Visits" }] },
  { name: "turkish", result: [{ id: 26, locale: "tr-TR", name: "Turkish" }] },
];
const t: Taxonomy = readTaxonomy(taxonomyRaw);

type Call = { endpoint: string; body: string };
function fakeIgdb(opts: { failGames?: () => boolean } = {}) {
  const calls: Call[] = [];
  const pick = (body: string) => {
    const only = /id = \(([\d,]+)\)/.exec(body);
    const limit = Number(/limit (\d+)/.exec(body)?.[1] ?? 10);
    const offset = Number(/offset (\d+)/.exec(body)?.[1] ?? 0);
    const pool = only
      ? fixture.filter((g) => only[1].split(",").includes(String(g.id)))
      : fixture;
    return pool.slice(offset, offset + limit);
  };
  const post: Deps["post"] = async (endpoint, body) => {
    calls.push({ endpoint, body });
    if (endpoint === "multiquery") {
      if (body === taxonomyQuery) return taxonomyRaw;
      const out = [];
      for (const m of body.matchAll(/query (\w+) "([^"]+)" \{ (.*?) \};/g)) {
        if (m[1] === "games" && opts.failGames?.()) throw new Error("down");
        const result =
          m[1] === "games"
            ? pick(m[3])
            : Array.from({ length: 40 }, (_, i) => ({
                game: i * 3 + 1,
                game_id: i * 3 + 1,
              }));
        out.push({ name: m[2], result });
      }
      return out;
    }
    if (endpoint === "events")
      return [
        {
          id: 7,
          name: "Showcase",
          start_time: 1765000000,
          games: [1, 2, 3],
          live_stream_url: "http://insecure",
          event_networks: [{ url: "https://example.org/show" }],
        },
      ];
    if (endpoint === "games") return pick(body);
    return Array.from({ length: 60 }, (_, i) => ({
      game: 300 - i * 2,
      game_id: 300 - i * 2,
    }));
  };
  const map = (rows: unknown[]) =>
    rows.map((r) => mapGame(r as RawGame, "summary"));
  const trending = fixture.slice(0, 24).map((r) => mapGame(r, "summary"));
  const deps: Deps = {
    post,
    map,
    profiles: {
      light: "name",
      release: "name,release_dates.date",
      showcase: "name,summary",
    },
    signals: async () => ({ trending, asOf: "2026-12-15T00:00:00.000Z" }),
    now: () => 1765800000,
  };
  return { deps, calls };
}

test("taxonomy maps IGDB slugs to Turkish labels and hides explicit themes", () => {
  assert.equal(t.genres.find((g) => g.slug === "adventure")?.label, "Macera");
  assert.ok(!t.themes.some((x) => x.slug === "erotic"));
  assert.equal(t.turkish, 26);
  assert.ok(t.types.some((x) => x.slug === "main-game" && x.id === 0));
});

test("eligibility keeps editions and DLC out and excludes explicit content", () => {
  const main = eligibility("main", t);
  assert.match(main, /version_parent = null/);
  assert.match(main, /game_type = \(0,8,9,10\)/);
  assert.deepEqual(t.hidden, [42]);
  assert.match(main, /themes != \(42\)/);
  assert.match(eligibility("main", undefined), /themes != \(42\)/);
  const catalog = eligibility("catalog", t);
  assert.match(catalog, /game_type = \(0,8,9,10,4,11\)/);
});

test("catalogue filters combine by ID and never rank missing values as zero", () => {
  const f = filterSchema.parse({
    platforms: [6, 48],
    genres: [31, 32],
    minRating: 80,
    sort: "critics",
  });
  const plan = catalogPlan(f, t, 1765800000);
  assert.match(plan.where, /platforms = \(6,48\)/);
  assert.match(plan.where, /genres = \[31,32\]/);
  assert.match(plan.where, /rating >= 80 & rating_count >= 3/);
  assert.match(plan.where, /aggregated_rating_count >= 3/);
  assert.equal(plan.sort, "aggregated_rating desc");
  assert.equal(plan.narrow, undefined);
  const soon = catalogPlan(filterSchema.parse({ sort: "anticipated" }), t, 100);
  assert.match(
    soon.where,
    /first_release_date > 100 \| first_release_date = null/,
  );
  const tr = catalogPlan(filterSchema.parse({ turkish: "subtitles" }), t);
  assert.equal(tr.narrow?.endpoint, "language_supports");
  assert.match(tr.narrow!.body, /language = 26 & language_support_type = 2/);
  const len = catalogPlan(filterSchema.parse({ length: "weekend" }), t);
  assert.match(len.narrow!.body, /hastily >= 36000 & hastily < 72000/);
});

test("filters round-trip through the address bar and reject bad input", () => {
  const f = filterSchema.parse({
    genres: [12],
    from: 2000,
    to: 2009,
    sort: "newest",
  });
  const back = readFilter(writeFilter(f));
  assert.ok(back.success);
  assert.deepEqual(back.data, f);
  assert.equal(readFilter(new URLSearchParams("genres=abc")).success, false);
  assert.equal(readFilter(new URLSearchParams("sort=price")).success, false);
});

test("bayesian confidence pulls thin samples toward the prior", () => {
  assert.equal(bayes(undefined, 10), null);
  assert.equal(bayes(95, 0), null);
  assert.ok(bayes(100, 3)! < bayes(92, 2000)!);
});

test("the registry declares 30–50 distinct shelves with honest cache policies", () => {
  const ids = new Set(shelves.map((s) => s.id));
  assert.equal(ids.size, shelves.length);
  assert.ok(
    shelves.length >= 30 && shelves.length <= 50,
    String(shelves.length),
  );
  for (const s of shelves) {
    assert.ok(s.description.length > 20, s.id);
    assert.ok(s.initial >= 12 && s.initial <= 20);
    if (s.id === "trending") assert.ok(s.ttl <= 1800);
    if (s.family === "history") assert.ok(s.ttl >= 86400);
  }
  const ctx = { now: 1765800000, t };
  for (const s of shelves) {
    const plan = s.plan(ctx);
    if (plan?.kind === "query")
      assert.match(plan.where, /version_parent = null/, s.id);
  }
  // No history data: the resurging shelf is registered but off.
  assert.equal(shelves.find((s) => s.id === "resurging")!.plan(ctx), null);
});

test("a feed tier loads in batched requests and is served from cache after", async () => {
  const { deps, calls } = fakeIgdb();
  const engine = createEngine(deps);
  const feed = await engine.feed(2);
  assert.equal(feed.version, 2);
  assert.ok(feed.shelves.length >= 8);
  const requests = calls.length;
  // taxonomy + narrowing batch + ceil(shelves/10) game batches: no N+1.
  assert.ok(requests <= 4, String(requests));
  for (const s of feed.shelves) {
    assert.ok(["fresh", "empty", "inactive"].includes(s.state), s.id + s.state);
    assert.ok(s.games.length <= 20);
    assert.equal(new Set(s.games.map((g) => g.id)).size, s.games.length);
  }
  await engine.feed(2);
  assert.equal(calls.length, requests);
});

test("a failing provider marks shelves unavailable, never demo, and recovers", async () => {
  let down = true;
  const { deps } = fakeIgdb({ failGames: () => down });
  const engine = createEngine(deps);
  const first = await engine.feed(1);
  const trending = first.shelves.find((s) => s.id === "trending")!;
  assert.equal(trending.state, "fresh");
  assert.ok(first.partial);
  assert.ok(
    first.shelves.some((s) => s.state === "unavailable" && !s.games.length),
  );
  down = false;
  const ok = await engine.shelf("all-time", 0);
  assert.equal(ok!.state, "fresh");
});

test("ranked shelves paginate deterministically without repeats", async () => {
  const { deps } = fakeIgdb();
  const engine = createEngine(deps);
  const a = await engine.shelf("all-time", 0);
  const b = await engine.shelf("all-time", 1);
  const again = await engine.shelf("all-time", 0);
  assert.deepEqual(
    a!.games.map((g) => g.id),
    again!.games.map((g) => g.id),
  );
  const overlap = a!.games.filter((g) => b!.games.some((x) => x.id === g.id));
  assert.equal(overlap.length, 0);
  assert.ok(a!.hasMore);
  // Unrated records never appear in a ranked list.
  assert.ok(a!.games.every((g) => g.totalRating != null));
});

test("narrowed catalogue filters disclose their scope", async () => {
  const { deps } = fakeIgdb();
  const engine = createEngine(deps);
  const page = await engine.catalog(
    filterSchema.parse({ sort: "shortest" }),
    0,
  );
  assert.ok(page.scope);
  assert.equal(page.games[0].igdbId, 300);
  const plain = await engine.catalog(filterSchema.parse({}), 0);
  assert.equal(plain.scope, undefined);
  assert.equal(plain.games.length, 24);
  assert.ok(plain.hasMore);
});

test("events keep official https links only and never invent awards", async () => {
  const { deps } = fakeIgdb();
  const engine = createEngine(deps);
  const ev = await engine.shelf("events", 0);
  assert.equal(ev!.events![0].live, undefined);
  assert.deepEqual(ev!.events![0].links, ["https://example.org/show"]);
  assert.equal(ev!.events![0].games.length, 3);
});

const g = (id: number, title: string, extra: Partial<Game> = {}) =>
  ({ id: "igdb-" + id, igdbId: id, title, year: 2020, ...extra }) as Game;

test("canonical dedupe collapses editions and twins but keeps remakes", () => {
  const list = canonical([
    g(1, "Ori"),
    g(2, "Ori – Definitive Edition", { versionParent: 1 }),
    g(3, "ORI™"),
    g(4, "Ori", { year: 2024 }),
  ]);
  assert.deepEqual(
    list.map((x) => x.igdbId),
    [1, 4],
  );
});

test("series diversity spreads a franchise without dropping games", () => {
  const list = Array.from({ length: 10 }, (_, i) =>
    g(i + 1, "G" + i, { collections: i < 6 ? ["Halo"] : [String(i)] }),
  );
  const out = spread(list);
  assert.equal(out.length, 10);
  for (let i = 0; i < 8; i++)
    assert.ok(
      out.slice(i, i + 8).filter((x) => seriesOf(x) === "Halo").length <= 4,
    );
  assert.ok(
    out.slice(0, 8).filter((x) => seriesOf(x) === "Halo").length <= 2 + 2,
  );
});

test("home repeats are limited without cutting a shelf below its floor", () => {
  const same = Array.from({ length: 8 }, (_, i) => g(i + 1, "G" + i));
  const out = limitRepeats([
    { games: same, repeat: "limit" as const },
    { games: same, repeat: "limit" as const },
    { games: same, repeat: "limit" as const },
  ]);
  assert.equal(out[2].games.length, 6);
});

import { homePlan, composeHome, homeOrder } from "../src/lib/discover/home";
import type { HomeShelf } from "../src/lib/discover/home";

test("home composition is stable within a week and rotates weekly", () => {
  const mon = homePlan(new Date("2026-12-14T08:00:00Z"));
  const sun = homePlan(new Date("2026-12-20T22:00:00Z"));
  const next = homePlan(new Date("2026-12-21T08:00:00Z"));
  assert.deepEqual(mon, sun);
  assert.notDeepEqual(mon.second[0], next.second[0]);
  const all = [...mon.first, ...mon.second];
  // Hero, Devam Et, personal and the catalogue entry join these on the page.
  // Hero and Devam Et add two; one of events/era is shown.
  assert.ok(homeOrder.length - 1 + 2 >= 8 && homeOrder.length - 1 + 2 <= 12);
  for (const s of all)
    assert.ok(
      shelves.some((x) => x.id === s.id),
      s.id,
    );
});

test("home hides failed and thin shelves and owned games where asked", () => {
  const list = (n: number, from = 0) =>
    Array.from({ length: n }, (_, i) => g(from + i + 1, "G" + (from + i)));
  const view = (id: string, games: Game[], extra: Partial<HomeShelf> = {}) =>
    ({
      id,
      title: id,
      description: "",
      family: "live",
      variant: "rail",
      state: "fresh",
      games,
      page: 0,
      hasMore: false,
      ...extra,
    }) as HomeShelf;
  const out = composeHome(
    [
      view("trending", list(10)),
      view("critics", [], { state: "unavailable" }),
      view("this-week", list(2, 50)),
      view("hidden-gems", list(8, 100), { unowned: true }),
    ],
    (x) => x.igdbId === 101,
  );
  assert.deepEqual(
    out.map((v) => v.id),
    ["trending", "hidden-gems"],
  );
  assert.ok(!out[1].games.some((x) => x.igdbId === 101));
});

test("release precision is read from date_format as well as category", () => {
  const at = Date.UTC(2027, 6, 1) / 1000;
  const q = mapGame(
    {
      id: 9,
      name: "Q",
      first_release_date: at,
      release_dates: [{ date: at, date_format: 5, y: 2027 }],
    } as RawGame,
    "summary",
  );
  assert.equal(q.releaseDate, null);
  assert.equal(q.releaseLabel, "2027 · 3. çeyrek");
  const exact = mapGame(
    {
      id: 10,
      name: "E",
      first_release_date: at,
      release_dates: [{ date: at, category: 0 }],
    } as RawGame,
    "summary",
  );
  assert.equal(exact.releaseDate, "2027-07-01");
});
