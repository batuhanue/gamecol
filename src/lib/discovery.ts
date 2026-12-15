import { z } from "zod";
import type { Game } from "./model";
import { ServiceError } from "./service-errors";

const day = 86400;
const weights = [0.5, 0.2, 0.3]; // visits, wishlist additions, playing additions
const measure = z.object({
  game_id: z.number().int().positive().safe(),
  value: z.number().finite().positive(),
  popularity_type: z.number().int(),
  calculated_at: z.number().int().optional(),
});
const batch = z.array(
  z.object({ name: z.string(), result: z.array(z.unknown()) }),
);
export type Discovery = {
  trending: Game[];
  recent: Game[];
  upcoming: Game[];
  signals: number[];
  asOf: string;
};

export function rankSignals(groups: Map<string, unknown[]>, now: number) {
  const scores = new Map<number, number>(),
    signals: number[] = [];
  weights.forEach((weight, i) => {
    const type = i + 1;
    const rows = (groups.get("signal" + type) || [])
      .flatMap((raw) => {
        const item = measure.safeParse(raw);
        if (!item.success || item.data.popularity_type !== type) return [];
        const t = item.data.calculated_at;
        if (t != null && (t < now - 4 * day || t > now + day)) return [];
        return [item.data];
      })
      .sort((a, b) => b.value - a.value);
    const seen = new Set<number>();
    for (const row of rows) {
      if (seen.has(row.game_id)) continue;
      // Rank decay avoids adding incompatible raw volumes.
      const points = weight / (1 + seen.size / 6);
      scores.set(row.game_id, (scores.get(row.game_id) ?? 0) + points);
      seen.add(row.game_id);
    }
    if (seen.size) signals.push(type);
  });
  return { scores, signals };
}

export function createDiscovery(
  post: (endpoint: "games" | "multiquery", body: string) => Promise<unknown[]>,
  fields: string,
  map: (rows: unknown[]) => Game[],
) {
  let cached: Discovery | undefined,
    expires = 0,
    pending: Promise<Discovery> | undefined;
  async function load() {
    const now = Math.floor(Date.now() / 1000);
    const eligible =
      "cover != null & version_parent = null & parent_game = null & game_type = (0,8,9)";
    const windows = [
      [
        "recent",
        "first_release_date > " +
          (now - 45 * day) +
          " & first_release_date <= " +
          now,
        "total_rating_count",
      ],
      [
        "upcoming",
        "first_release_date > " +
          now +
          " & first_release_date <= " +
          (now + 90 * day) +
          " & hypes > 0",
        "hypes",
      ],
    ];
    const dates = windows
      .map(
        ([name, where, sort]) =>
          `query games "${name}" { fields ${fields}; where ${eligible} & ${where}; sort ${sort} desc; limit 20; };`,
      )
      .join("\n");
    const metrics = weights
      .map(
        (_, i) =>
          `query popularity_primitives "signal${i + 1}" { fields game_id,value,popularity_type,calculated_at; where popularity_type = ${i + 1}; sort value desc; limit 60; };`,
      )
      .join("\n");
    const run = async (body: string) =>
      new Map(
        batch
          .parse(await post("multiquery", body))
          .map((x) => [x.name, x.result]),
      );
    let groups;
    try {
      groups = await run(metrics + "\n" + dates);
    } catch (e) {
      if (e instanceof ServiceError && e.code !== "IGDB_UNAVAILABLE") throw e;
      groups = await run(dates);
    }
    const { scores, signals } = rankSignals(groups, now);
    const ids = Array.from(scores.keys())
      .sort((a, b) => scores.get(b)! - scores.get(a)!)
      .slice(0, 55);
    const recent = map(groups.get("recent") ?? []),
      upcoming = map(groups.get("upcoming") ?? []);
    const score = (g: Game) => {
      const age =
        g.releaseEpoch != null
          ? (now - g.releaseEpoch) / day
          : g.releaseDate
            ? (now - Date.parse(g.releaseDate) / 1000) / day
            : Infinity;
      return (
        (scores.get(g.igdbId!) ?? 0) *
        (age >= 0 && age < 35 ? 1 + 0.55 * (1 - age / 35) : 1)
      );
    };
    const trending = ids.length
      ? map(
          await post(
            "games",
            `fields ${fields}; where id = (${ids.join(",")}) & ${eligible}; limit 55;`,
          ),
        )
          .filter((g) => scores.has(g.igdbId!))
          .sort((a, b) => score(b) - score(a))
          .slice(0, 24)
      : [];
    if (!trending.length && !recent.length && !upcoming.length)
      throw new ServiceError(
        "IGDB_UNAVAILABLE",
        502,
        "Gündem verileri alınamadı.",
      );
    return {
      trending,
      recent,
      upcoming,
      signals,
      asOf: new Date(now * 1000).toISOString(),
    };
  }
  return function discover() {
    if (cached && Date.now() < expires) return Promise.resolve(cached);
    return (pending ??= load()
      .then((result) => {
        cached = result;
        expires = Date.now() + (result.trending.length ? 1800000 : 60000);
        return result;
      })
      .finally(() => {
        pending = undefined;
      }));
  };
}
