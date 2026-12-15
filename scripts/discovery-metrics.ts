// Discovery metrics against a deterministic fake IGDB (no network).
// Measures structure only: request counts, shelf fill, uniqueness and
// series diversity. Latency and real fill rates need Preview with IGDB.
// Run: node --import tsx scripts/discovery-metrics.ts
import { createEngine, type Deps } from "../src/lib/discover/engine";
import {
  homePlan,
  composeHome,
  type HomeShelf,
} from "../src/lib/discover/home";
import { shelves } from "../src/lib/discover/shelves";
import { seriesOf } from "../src/lib/discover/quality";
import { mapGame, type RawGame } from "../src/lib/igdb-client";

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const series = [
  "Halo",
  "Zelda",
  "Mario",
  "Final Fantasy",
  "Forza",
  "Souls",
  undefined,
  undefined,
  undefined,
  undefined,
];
const catalog: RawGame[] = Array.from({ length: 2000 }, (_, i) => {
  const s = series[Math.floor(rnd() * series.length)];
  const count = Math.floor(rnd() ** 3 * 3000);
  return {
    id: i + 1,
    name: (s ?? "Game") + " " + (i + 1),
    first_release_date: Math.floor(
      Date.UTC(1985, 0, 1) / 1000 + rnd() * 42 * 365 * 86400,
    ),
    cover: { image_id: "c" + i },
    genres: [
      { id: 1 + Math.floor(rnd() * 12), name: "G" + Math.floor(rnd() * 12) },
    ],
    collections: s ? [{ id: 900 + series.indexOf(s), name: s }] : [],
    total_rating: count ? 50 + rnd() * 48 : undefined,
    total_rating_count: count || undefined,
    aggregated_rating: rnd() > 0.5 ? 50 + rnd() * 48 : undefined,
    aggregated_rating_count: Math.floor(rnd() * 40),
    rating: 50 + rnd() * 48,
    rating_count: Math.floor(count * 0.8),
  };
});
// Enough taxonomy for every registry shelf to resolve its IDs.
const taxonomy: Record<string, object[]> = {
  genres: [
    "adventure",
    "indie",
    "racing",
    "strategy",
    "tactical",
    "role-playing-rpg",
  ].map((slug, i) => ({ id: 31 + i, slug, name: slug })),
  themes: ["open-world", "horror", "erotic"].map((slug, i) => ({
    id: [38, 19, 42][i],
    slug,
    name: slug,
  })),
  modes: [{ id: 3, slug: "co-operative", name: "Co-operative" }],
  perspectives: [],
  types: ["Main Game", "Remake", "Remaster", "Expanded Game"].map(
    (type, i) => ({ id: [0, 8, 9, 10][i], type }),
  ),
  statuses: [{ id: 6, status: "Cancelled" }],
  supportTypes: [
    { id: 2, name: "Subtitles" },
    { id: 3, name: "Interface" },
  ],
  popularity: [],
  turkish: [{ id: 26, locale: "tr-TR", name: "Turkish" }],
};
let calls = 0;
const pick = (body: string) => {
  const only = /id = \(([\d,]+)\)/.exec(body);
  const limit = Number(/limit (\d+)/.exec(body)?.[1] ?? 10);
  const offset = Number(/offset (\d+)/.exec(body)?.[1] ?? 0);
  // The fake ignores most of `where`; it shuffles per query so shelves
  // differ, as they would against IGDB.
  const h = [...body].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 0);
  const pool = only
    ? catalog.filter((g) => only[1].split(",").includes(String(g.id)))
    : catalog;
  const start = h % Math.max(1, pool.length - limit - offset);
  return pool.slice(start + offset, start + offset + limit);
};
const deps: Deps = {
  post: async (endpoint, body) => {
    calls++;
    if (endpoint === "multiquery")
      return [...body.matchAll(/query (\w+) "([^"]+)" \{ (.*?) \};/g)].map(
        (m) => ({
          name: m[2],
          result:
            m[1] === "games"
              ? pick(m[3])
              : Array.from({ length: 300 }, (_, i) => ({
                  game: i * 5 + 1,
                  game_id: i * 5 + 1,
                })),
        }),
      );
    if (endpoint === "events") return [];
    return pick(body);
  },
  map: (rows) => rows.map((r) => mapGame(r as RawGame, "summary")),
  profiles: { light: "light", release: "release", showcase: "showcase" },
  signals: async () => ({
    trending: catalog.slice(0, 24).map((r) => mapGame(r, "summary")),
    asOf: "",
  }),
};
(async () => {
  const engine = createEngine(deps);
  const plan = homePlan(new Date("2026-12-15T12:00:00Z"));
  const t0 = calls;
  const a = await engine.feed(
    1,
    plan.first.map((x) => x.id),
  );
  const b = await engine.feed(
    1,
    plan.second.map((x) => x.id),
  );
  const cold = calls - t0;
  const t1 = calls;
  await engine.feed(
    1,
    plan.first.map((x) => x.id),
  );
  await engine.feed(
    1,
    plan.second.map((x) => x.id),
  );
  const warm = calls - t1;
  const views = [...a.shelves, ...b.shelves].map((v) => ({
    ...v,
    eyebrow: [...plan.first, ...plan.second].find((x) => x.id === v.id)
      ?.eyebrow,
  })) as HomeShelf[];
  const raw = views.flatMap((v) => v.games.slice(0, 16));
  const home = composeHome(views, () => false);
  const shown = home.flatMap((v) => v.games.slice(0, 16));
  const dup = (list: { id: string }[]) =>
    1 - new Set(list.map((g) => g.id)).size / Math.max(1, list.length);
  const diversity = home.map((v) => {
    const top = v.games.slice(0, 12);
    const counts = new Map<string, number>();
    for (const g of top) {
      const s = seriesOf(g);
      if (s) counts.set(s, (counts.get(s) ?? 0) + 1);
    }
    return Math.max(0, ...counts.values());
  });
  const t2 = calls;
  const p0 = await engine.shelf("all-time", 0);
  const p1 = await engine.shelf("all-time", 1);
  const paging = calls - t2;
  const rows: [string, string][] = [
    ["Kayıttaki raf", String(shelves.length)],
    [
      "Ana sayfa bölümleri (vitrin + raflar + katalog girişi; Devam Et ve Sana özel varsa +2)",
      String(home.length + 2),
    ],
    ["Ana sayfa IGDB isteği, soğuk önbellek", String(cold)],
    ["Ana sayfa IGDB isteği, sıcak önbellek", String(warm)],
    ["Ana sayfadaki kart (ilk 16)", String(shown.length)],
    ["Tekil oyun", String(new Set(shown.map((g) => g.id)).size)],
    ["Tekrar oranı, sınırdan önce", (dup(raw) * 100).toFixed(1) + "%"],
    ["Tekrar oranı, sınırdan sonra", (dup(shown) * 100).toFixed(1) + "%"],
    ["Bir seriden en çok (raf başına ilk 12)", String(Math.max(...diversity))],
    [
      "Sayfa 1+2 ortak oyun (puan rafı)",
      String(
        p0!.games.filter((g) => p1!.games.some((x) => x.id === g.id)).length,
      ),
    ],
    ["Puan rafının iki sayfası için IGDB isteği", String(paging)],
    ["Gecikme", "ölçülmedi (IGDB bu ortamdan erişilemiyor)"],
  ];
  console.log("| Ölçü | Değer |\n|---|---|");
  for (const [k, v] of rows) console.log(`| ${k} | ${v} |`);
})();
