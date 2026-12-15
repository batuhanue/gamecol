import { test } from "node:test";
import assert from "node:assert/strict";
import {
  emptyLibrary,
  newEntry,
  type Game,
  type Library,
  type Entry,
} from "../src/lib/model";
import {
  tasteProfile,
  coldStart,
  seedOf,
  personalShelves,
  affinity,
  score,
  type Pools,
} from "../src/lib/discover/recommend";
import {
  createEngine,
  type Deps,
  type Store,
} from "../src/lib/discover/engine";

let next = 1;
const game = (title: string, extra: Partial<Game> = {}): Game =>
  ({
    id: "igdb-" + next,
    igdbId: next++,
    title,
    year: 2018,
    releaseEpoch: Date.UTC(2018, 0, 1) / 1000,
    summary: "",
    genre: "",
    genres: [],
    themes: [],
    modes: ["Single player"],
    perspectives: ["Third person"],
    platforms: [],
    platformInfo: [{ id: 6, name: "PC", aliases: [], retired: false }],
    cover: "",
    hero: "",
    color: "#000",
    developer: "",
    publisher: "",
    screenshots: [],
    source: "igdb",
    totalRating: 85,
    totalCount: 400,
    ...extra,
  }) as Game;
const entry = (g: Game, e: Partial<Entry> = {}): Entry => ({
  ...newEntry(g, "completed"),
  ...e,
});
const lib = (entries: Entry[], extra: Partial<Library> = {}): Library => ({
  ...emptyLibrary(),
  entries,
  ...extra,
});
const rpg = (t: string, x: Partial<Game> = {}) =>
  game(t, {
    genres: ["Role-playing (RPG)", "Adventure"],
    themes: ["Open world", "Fantasy"],
    ...x,
  });
const indie = (t: string, x: Partial<Game> = {}) =>
  game(t, { genres: ["Indie", "Platform"], themes: [], ...x });

// Fixture users A–F.
const A = lib([]);
const witcher = rpg("The Witcher 3", { collections: ["The Witcher"] });
const B = lib([
  entry(witcher, { rating: 10, favorite: true }),
  entry(rpg("Elden Ring"), { rating: 9 }),
  entry(rpg("Red Dead Redemption 2", { genres: ["Adventure", "Shooter"] }), {
    rating: 9,
  }),
  entry(rpg("Skyrim"), { rating: 8, hours: 300 }),
]);
const ori = indie("Ori and the Blind Forest", { collections: ["Ori"] });
const C = lib([
  entry(ori, { rating: 10, favorite: true }),
  entry(indie("Celeste"), { rating: 9 }),
  entry(indie("Hollow Knight", { genres: ["Indie", "Metroidvania"] }), {
    rating: 9,
  }),
  entry(indie("Inside", { genres: ["Indie", "Puzzle"] }), { rating: 8 }),
]);
const copy = (platformId: number) => ({
  id: "c" + platformId + next++,
  platform: "Xbox",
  platformId,
  ownership: "physical" as const,
  edition: "",
  region: "",
  originalRelease: true,
  steelbook: false,
  condition: "",
});
const D = lib(
  ["Halo 2", "Fable", "Gears of War", "Mass Effect"].map((t, i) =>
    entry(
      game(t, {
        genres: ["Shooter"],
        platformInfo: [
          { id: i < 2 ? 11 : 12, name: "Xbox", aliases: [], retired: true },
        ],
      }),
      {
        rating: 8,
        copies: [copy(i < 2 ? 11 : 12)] as Entry["copies"],
      },
    ),
  ),
);
const E = lib(
  ["It Takes Two", "Portal 2", "Overcooked", "Borderlands 2"].map((t) =>
    entry(
      game(t, {
        modes: ["Co-operative", "Multiplayer"],
        genres: ["Adventure", "Puzzle"],
      }),
      { rating: 9 },
    ),
  ),
);
const F = lib(
  [
    rpg("Mass Effect 2"),
    indie("Hades"),
    game("Forza Horizon 4", { genres: ["Racing"] }),
    game("XCOM 2", { genres: ["Strategy"] }),
    game("Doom", { genres: ["Shooter"] }),
    game("Tetris Effect", { genres: ["Puzzle"] }),
  ].map((g) => entry(g, { rating: 9 })),
);

const pool = (): Pools => ({
  forYou: [
    ...Array.from({ length: 8 }, (_, i) => rpg("Open RPG " + i)),
    ...Array.from({ length: 8 }, (_, i) => indie("Small Indie " + i)),
    ...Array.from({ length: 6 }, (_, i) =>
      game("Racer " + i, { genres: ["Racing"] }),
    ),
    ...Array.from({ length: 6 }, (_, i) =>
      game("Tactic " + i, { genres: ["Strategy"] }),
    ),
    ...Array.from({ length: 6 }, (_, i) =>
      game("Coop " + i, { modes: ["Co-operative"], genres: ["Puzzle"] }),
    ),
    witcher, // already owned by B
  ],
  series: [
    rpg("The Witcher 2", {
      collections: ["The Witcher"],
      releaseEpoch: 1300000000,
    }),
    rpg("The Witcher", {
      collections: ["The Witcher"],
      releaseEpoch: 1190000000,
    }),
    indie("Ori and the Will of the Wisps", { collections: ["Ori"] }),
  ],
  platforms: Array.from({ length: 6 }, (_, i) =>
    game("PC game " + i, { genres: ["Adventure"] }),
  ),
  unexplored: Array.from({ length: 6 }, (_, i) =>
    game("Sports " + i, { genres: ["Sport"], totalRating: 80 + i }),
  ),
  fit: Array.from({ length: 6 }, (_, i) =>
    game("Xbox classic " + i, {
      genres: ["Shooter"],
      platformInfo: [{ id: 12, name: "Xbox 360", aliases: [], retired: true }],
    }),
  ),
});

test("user A: an empty archive is a cold start with no personal shelves", () => {
  const p = tasteProfile(A);
  assert.ok(coldStart(p));
  assert.deepEqual(personalShelves(p, pool()), []);
});

test("explicit acts outweigh hours, and a dropped game is not negative", () => {
  const g = game("X");
  const loved = affinity(
    entry(g, { rating: 10, favorite: true, hours: 0 }),
    new Map(),
  );
  const played = affinity(entry(g, { rating: null, hours: 5000 }), new Map());
  assert.ok(loved > played * 3);
  assert.ok(
    affinity(entry(g, { status: "dropped", rating: null }), new Map()) >= 0,
  );
});

test("the seed carries catalogue IDs and names only, never reviews, ratings or hours", () => {
  const withReview = lib(
    B.entries.map((e) => ({ ...e, review: "GİZLİ İNCELEME", hours: 999 })),
  );
  const seed = seedOf(tasteProfile(withReview));
  assert.deepEqual(Object.keys(seed).sort(), [
    "genres",
    "liked",
    "physical",
    "platforms",
    "similar",
    "themes",
  ]);
  const text = JSON.stringify(seed);
  assert.ok(!text.includes("GİZLİ") && !text.includes("999"));
  assert.ok(seed.genres.includes("Role-playing (RPG)"));
});

test("user B: open-world RPGs lead, owned games never appear, reasons are truthful", () => {
  const shelves = personalShelves(tasteProfile(B), pool());
  const forYou = shelves.find((s) => s.id === "for-you")!;
  assert.ok(
    forYou.picks.slice(0, 5).every((x) => x.game.title.startsWith("Open RPG")),
  );
  assert.ok(!forYou.picks.some((x) => x.game.id === witcher.id));
  assert.match(forYou.picks[0].reason, / gibi$/);
  const series = shelves.find((s) => s.id === "series")!;
  assert.deepEqual(
    series.picks.map((x) => x.game.title),
    ["The Witcher", "The Witcher 2"],
  );
});

test("user C: indie taste ranks indie games first", () => {
  const forYou = personalShelves(tasteProfile(C), pool()).find(
    (s) => s.id === "for-you",
  )!;
  assert.ok(
    forYou.picks
      .slice(0, 4)
      .every((x) => x.game.title.startsWith("Small Indie")),
  );
});

test("user D: a physical old-gen Xbox collector gets collection-fit picks", () => {
  const p = tasteProfile(D);
  assert.deepEqual(seedOf(p).physical.sort(), [11, 12]);
  const fit = personalShelves(p, pool()).find((s) => s.id === "collection-fit");
  assert.ok(fit && fit.picks.length >= 4);
});

test("user E: co-op players see co-op games near the top", () => {
  const forYou = personalShelves(tasteProfile(E), pool()).find(
    (s) => s.id === "for-you",
  )!;
  assert.ok(
    forYou.picks.slice(0, 6).some((x) => x.game.title.startsWith("Coop")),
  );
});

test("user F: a broad high scorer gets several interests, none dominant", () => {
  const forYou = personalShelves(tasteProfile(F), pool()).find(
    (s) => s.id === "for-you",
  )!;
  const reasons = new Set(
    forYou.picks.slice(0, 12).map((x) => x.because ?? x.reason),
  );
  assert.ok(reasons.size >= 3, String(reasons.size));
  const counts = new Map<string, number>();
  for (const x of forYou.picks.slice(0, 12)) {
    const k = x.because ?? x.reason;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  assert.ok(Math.max(...counts.values()) <= 3);
});

test("a missing signal is renormalised, not scored as zero", () => {
  const p = tasteProfile(B);
  const unknown = score(
    game("No data", {
      genres: ["Role-playing (RPG)"],
      platformInfo: [],
      totalRating: undefined,
      totalCount: undefined,
    }),
    p,
  );
  const mismatch = score(
    game("Wrong platform", {
      genres: ["Role-playing (RPG)"],
      platformInfo: [{ id: 999, name: "?", aliases: [], retired: false }],
      totalRating: 40,
      totalCount: 500,
    }),
    p,
  );
  assert.ok(unknown.score > mismatch.score);
  assert.ok(unknown.score >= 0 && unknown.score <= 1);
});

test("the personal endpoint batches its queries and never writes the shared cache", async () => {
  const bodies: string[] = [];
  let writes = 0;
  const store: Store = {
    get: async () => null,
    put: async () => void writes++,
  };
  const deps: Deps = {
    post: async (endpoint, body) => {
      bodies.push(endpoint + ":" + body);
      if (endpoint === "multiquery" && body.includes('"genres"'))
        return [
          {
            name: "genres",
            result: [
              { id: 12, name: "Role-playing (RPG)", slug: "role-playing-rpg" },
            ],
          },
        ];
      if (endpoint === "games") return [{ collections: [55] }];
      return [...body.matchAll(/"(\w+)"/g)].map((m) => ({
        name: m[1],
        result: [],
      }));
    },
    map: () => [],
    profiles: { light: "name", release: "name", showcase: "name" },
    signals: async () => ({ trending: [], asOf: "" }),
    store,
  };
  const engine = createEngine(deps);
  await engine.taxonomy();
  const before = bodies.length;
  writes = 0;
  await engine.personal({
    liked: [1, 2, 3],
    similar: [9],
    genres: ["Role-playing (RPG)"],
    themes: [],
    platforms: [6],
    physical: [12],
  });
  const calls = bodies.slice(before);
  assert.equal(calls.length, 2);
  assert.match(calls[1], /collections = \(55\)/);
  assert.match(calls[1], /genres = \(12\)/);
  assert.equal(writes, 0);
});
