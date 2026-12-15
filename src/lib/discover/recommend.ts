// Recommendation Engine. Runs in the browser: the archive never leaves the
// device except as the compact public seed below. No reviews, ratings or
// hours are sent anywhere. Rules: docs/discovery/RECOMMENDATIONS.md.
import type { Entry, Game, Library } from "../model";
import { bayes } from "./query";
import { canonical } from "./quality";

// How much one entry says about taste. Explicit acts (a rating, a favourite,
// an award, Best for Me) outweigh implicit ones (status, hours, copies).
// A dropped game is not a negative signal by itself.
export function affinity(e: Entry, honours: Map<string, number>) {
  let explicit = 0,
    implicit = 0;
  if (e.rating != null && e.rating > 0) explicit += (e.rating - 5) / 5;
  if (e.favorite) explicit += 1;
  explicit += honours.get(e.game.id) ?? 0;
  if (e.status === "completed" || e.status === "mastered") implicit += 0.5;
  if (e.status === "playing" || e.status === "replaying") implicit += 0.4;
  if (e.status === "backlog" || e.status === "wishlist") implicit += 0.15;
  // Hours only support: capped, logarithmic.
  if (e.hours > 0) implicit += Math.min(0.3, Math.log10(1 + e.hours) / 7);
  if (e.copies.some((c) => c.ownership === "physical")) implicit += 0.15;
  return explicit + implicit * 0.5;
}

export type Facet = "genres" | "themes" | "modes" | "perspectives" | "series";
export type Profile = {
  weights: Record<Facet, Map<string, number>>;
  platforms: Map<number, number>;
  physical: Set<number>;
  liked: { game: Game; score: number }[];
  owned: Set<string>;
  ownedSeries: Map<string, number>;
  backlog: Entry[];
};
const facetsOf = (g: Game): Record<Facet, string[]> => ({
  genres: g.genres ?? [],
  themes: g.themes ?? [],
  modes: g.modes ?? [],
  perspectives: g.perspectives ?? [],
  series: [...(g.collections ?? []), ...(g.franchises ?? [])].slice(0, 2),
});
const keyOf = (g: Game) => (g.igdbId ? "igdb:" + g.igdbId : "id:" + g.id);

export function tasteProfile(library: Library): Profile {
  const honours = new Map<string, number>();
  const bump = (id: string | null | undefined, v: number) =>
    id && honours.set(id, (honours.get(id) ?? 0) + v);
  for (const a of library.awards) bump(a.gameId, 1);
  for (const c of library.ceremonies)
    for (const cat of c.categories)
      bump(cat.winner, cat.type === "goty" ? 1.5 : 0.75);
  for (const b of library.bestHistory) bump(b.gameId, b.endedAt ? 1 : 2);
  const weights = {
    genres: new Map(),
    themes: new Map(),
    modes: new Map(),
    perspectives: new Map(),
    series: new Map(),
  } as Profile["weights"];
  const platforms = new Map<number, number>(),
    physical = new Set<number>(),
    owned = new Set<string>(),
    ownedSeries = new Map<string, number>();
  const liked: Profile["liked"] = [];
  for (const e of library.entries) {
    owned.add(keyOf(e.game));
    owned.add("id:" + e.game.id);
    const score = affinity(e, honours);
    const f = facetsOf(e.game);
    for (const s of f.series) ownedSeries.set(s, (ownedSeries.get(s) ?? 0) + 1);
    for (const facet of Object.keys(f) as Facet[])
      for (const v of f[facet])
        weights[facet].set(v, (weights[facet].get(v) ?? 0) + score);
    for (const c of e.copies) {
      if (!c.platformId || c.ownership === "wishlist" || c.ownership === "none")
        continue;
      platforms.set(c.platformId, (platforms.get(c.platformId) ?? 0) + 1);
      if (c.ownership === "physical") physical.add(c.platformId);
    }
    if (score >= 0.8) liked.push({ game: e.game, score });
  }
  liked.sort((a, b) => b.score - a.score);
  const backlog = library.entries.filter((e) => e.status === "backlog");
  return { weights, platforms, physical, liked, owned, ownedSeries, backlog };
}
// Fewer than three clearly liked games: no personal shelves at all, and no
// generic shelf is labelled as personal.
export const coldStart = (p: Profile) => p.liked.length < 3;

const top = (m: Map<string, number>, n: number) =>
  [...m.entries()]
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k]) => k);

// The only thing sent to the server: catalogue IDs and taxonomy names.
export type Seed = {
  liked: number[];
  similar: number[];
  genres: string[];
  themes: string[];
  platforms: number[];
  physical: number[];
};
export function seedOf(p: Profile): Seed {
  const liked = p.liked.slice(0, 20);
  return {
    liked: liked.flatMap((l) => l.game.igdbId ?? []),
    similar: [
      ...new Set(
        liked.flatMap((l) =>
          (l.game.relations ?? [])
            .filter((r) => r.type === "similar")
            .map((r) => r.id),
        ),
      ),
    ].slice(0, 80),
    genres: top(p.weights.genres, 5),
    themes: top(p.weights.themes, 4),
    platforms: [...p.platforms.keys()].slice(0, 8),
    physical: [...p.physical].slice(0, 6),
  };
}

export type Pick = {
  game: Game;
  score: number;
  reason: string;
  because?: string;
};
const weightsOf = {
  similarity: 30,
  match: 25,
  quality: 15,
  platform: 15,
  novelty: 10,
  recency: 5,
};

function jaccard(a: string[], b: string[]) {
  if (!a.length || !b.length) return 0;
  const s = new Set(a);
  const inter = b.filter((x) => s.has(x)).length;
  return inter / (a.length + b.length - inter);
}
// Scores a candidate with the brief's weights. A missing signal is left out
// and the remaining weights are renormalised, never counted as zero.
export function score(
  g: Game,
  p: Profile,
  now = Date.now(),
  similarTo: Map<number, Game> = new Map(),
): Pick {
  const parts: [keyof typeof weightsOf, number | null][] = [];
  const f = facetsOf(g);
  // Similarity: the closest liked game, by catalogue relation or shared facets.
  let best = 0,
    because: Game | undefined;
  const related = g.igdbId ? similarTo.get(g.igdbId) : undefined;
  if (related) {
    best = 1;
    because = related;
  } else {
    const near: { game: Game; s: number }[] = [];
    for (const l of p.liked.slice(0, 30)) {
      const o = facetsOf(l.game);
      const s =
        0.45 * jaccard(f.genres, o.genres) +
        0.3 * jaccard(f.themes, o.themes) +
        0.15 * jaccard(f.perspectives, o.perspectives) +
        0.1 * jaccard(f.modes, o.modes) +
        (f.series.some((x) => o.series.includes(x)) ? 0.3 : 0);
      near.push({ game: l.game, s: Math.min(1, s) });
      best = Math.max(best, Math.min(1, s));
    }
    // Only a real resemblance (genre, theme or series) explains a pick.
    // Equally close liked games share the explanations, deterministically.
    if (best >= 0.4) {
      const ties = near.filter((x) => x.s >= best - 0.05);
      because = ties[(g.igdbId ?? 0) % ties.length].game;
    }
  }
  parts.push(["similarity", p.liked.length ? best : null]);
  // Personal match: the profile's facet weights, squashed to 0..1.
  const facetScore = (facet: Facet) => {
    const m = p.weights[facet];
    const max = Math.max(0, ...m.values());
    if (!max || !f[facet].length) return null;
    return Math.max(...f[facet].map((v) => Math.max(0, m.get(v) ?? 0))) / max;
  };
  const match = (["genres", "themes", "perspectives", "modes"] as Facet[])
    .map(facetScore)
    .filter((x): x is number => x != null);
  parts.push([
    "match",
    match.length ? match.reduce((a, b) => a + b) / match.length : null,
  ]);
  const q = bayes(g.totalRating, g.totalCount ?? 0, 30, 70);
  parts.push(["quality", q == null ? null : Math.max(0, (q - 55) / 40)]);
  const ids = (g.platformInfo ?? []).flatMap((x) => x.id ?? []);
  parts.push([
    "platform",
    !ids.length || !p.platforms.size
      ? null
      : ids.some((id) => p.platforms.has(id))
        ? 1
        : 0,
  ]);
  const seen = Math.max(0, ...f.series.map((s) => p.ownedSeries.get(s) ?? 0));
  parts.push(["novelty", 1 / (1 + seen)]);
  const age =
    g.releaseEpoch != null ? (now / 1000 - g.releaseEpoch) / 86400 / 365 : null;
  parts.push([
    "recency",
    age == null || age < 0 ? null : Math.max(0, 1 - age / 4),
  ]);
  let total = 0,
    sum = 0;
  for (const [k, v] of parts)
    if (v != null) {
      total += weightsOf[k];
      sum += weightsOf[k] * Math.min(1, Math.max(0, v));
    }
  const value = total ? sum / total : 0;
  const reason = because
    ? `${because.title} gibi`
    : f.genres[0] && p.weights.genres.get(f.genres[0])
      ? `Sık oynadığın türden`
      : "Yüksek puanlı";
  return { game: g, score: value, reason, because: because?.id };
}

// Several interests, none dominant: at most `perReason` picks explained by
// the same liked game, interleaving clusters in score order.
export function diversify(picks: Pick[], perReason = 3) {
  const out: Pick[] = [],
    later: Pick[] = [];
  const used = new Map<string, number>();
  for (const x of picks) {
    const k = x.because ?? x.reason;
    if ((used.get(k) ?? 0) < perReason) {
      used.set(k, (used.get(k) ?? 0) + 1);
      out.push(x);
    } else later.push(x);
  }
  return [...out, ...later];
}

export type Pools = {
  forYou: Game[];
  series: Game[];
  platforms: Game[];
  unexplored: Game[];
  fit: Game[];
};
export type PersonalShelf = {
  id: string;
  title: string;
  description: string;
  picks: Pick[];
  // Release order, not story order (series shelf).
  ordered?: boolean;
};
// Builds the personal shelves from the server's candidate pools and the
// archive. Owned games never appear; each shelf states what it measures.
export function personalShelves(
  p: Profile,
  pools: Pools,
  now = Date.now(),
): PersonalShelf[] {
  if (coldStart(p)) return [];
  const similarTo = new Map<number, Game>();
  for (const l of p.liked)
    for (const r of l.game.relations ?? [])
      if (r.type === "similar" && !similarTo.has(r.id))
        similarTo.set(r.id, l.game);
  const fresh = (list: Game[]) =>
    canonical(list).filter(
      (g) => !p.owned.has(keyOf(g)) && !p.owned.has("id:" + g.id),
    );
  const rank = (list: Game[]) =>
    diversify(
      fresh(list)
        .map((g) => score(g, p, now, similarTo))
        .sort(
          (a, b) =>
            b.score - a.score || (a.game.igdbId ?? 0) - (b.game.igdbId ?? 0),
        ),
    );
  const forYou = rank(pools.forYou);
  const like = forYou
    .filter((x) => x.because)
    .sort((a, b) => b.score - a.score);
  const backlog = p.backlog
    .map((e) => ({
      ...score(e.game, { ...p, owned: new Set() }, now, similarTo),
      reason: "Arşivinde bekliyor",
    }))
    .sort((a, b) => b.score - a.score);
  const series = fresh(pools.series)
    .filter((g) => facetsOf(g).series.some((s) => p.ownedSeries.has(s)))
    .sort((a, b) => (a.releaseEpoch ?? Infinity) - (b.releaseEpoch ?? Infinity))
    .map((g) => ({
      game: g,
      score: 0,
      reason: facetsOf(g).series.find((s) => p.ownedSeries.has(s)) ?? "Seri",
    }));
  const shelves: PersonalShelf[] = [
    {
      id: "for-you",
      title: "Sana özel",
      description:
        "Puanların, favorilerin, ödüllerin ve koleksiyonuna göre sıralandı. İnceleme metinlerin kullanılmaz.",
      picks: forYou,
    },
    {
      id: "like-favorites",
      title: "Favorilerine benzer",
      description:
        "En sevdiğin oyunlarla tür, tema ya da IGDB benzerlik kaydı paylaşan oyunlar.",
      picks: like,
    },
    {
      id: "next-up",
      title: "Sıradaki oyunun",
      description:
        "Arşivinde bekleyen oyunlar, zevkine en yakın olandan başlayarak.",
      picks: backlog,
    },
    {
      id: "series",
      title: "Seriyi tamamla",
      description:
        "Arşivindeki serilerin henüz eklemediğin oyunları, çıkış sırasıyla. Çıkış sırası hikâye sırası olmayabilir.",
      picks: series,
      ordered: true,
    },
    {
      id: "collection-fit",
      title: "Koleksiyonuna yakışacak",
      description:
        "Fiziksel kopya biriktirdiğin platformlarda, zevkine uyan iyi puanlı oyunlar.",
      picks: rank(pools.fit),
    },
    {
      id: "your-platforms",
      title: "Platformlarına uygun",
      description: "Sahip olduğun platformlarda çıkmış, zevkine uyan oyunlar.",
      picks: rank(pools.platforms),
    },
    {
      id: "unexplored",
      title: "Henüz keşfetmediklerin",
      description:
        "Pek oynamadığın türlerden, çok sayıda oyuncunun yüksek puan verdiği oyunlar.",
      picks: fresh(pools.unexplored)
        .map((g) => ({ ...score(g, p, now), reason: "Yeni bir tür" }))
        .sort((a, b) => (b.game.totalRating ?? 0) - (a.game.totalRating ?? 0)),
    },
  ];
  // A series can be completed by a single missing game.
  return shelves.filter((s) => s.picks.length >= (s.ordered ? 1 : 4));
}
