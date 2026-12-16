// Content quality: canonical dedupe and series diversity. Pure, shared by
// server shelves and client composition. Rules: docs/discovery/CONTENT-QUALITY.md.
import type { Game } from "../model";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[™®©]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// One record per game. An edition whose parent is listed collapses into it;
// two records with the same title and year are one. Remakes, remasters and
// sequels have other titles or years, so they stay: dedupe is not strict.
export function canonical(games: Game[]) {
  const ids = new Set(games.map((g) => g.igdbId));
  const seen = new Set<string>();
  return games.filter((g) => {
    if (g.versionParent && ids.has(g.versionParent)) return false;
    const keys = [
      "id:" + (g.igdbId ?? g.id),
      "parent:" + (g.versionParent ?? g.igdbId ?? g.id),
      "title:" + norm(g.title) + ":" + (g.year ?? "?"),
    ];
    if (keys.some((k) => seen.has(k))) return false;
    keys.forEach((k) => seen.add(k));
    return true;
  });
}

export const seriesOf = (g: Game) =>
  g.collections?.[0] ?? g.franchises?.[0] ?? undefined;

// Order-preserving diversity: within any window of `window` cards at most
// `max` share a series. Others move later; nothing is dropped.
export function spread(games: Game[], max = 2, window = 8) {
  const out: Game[] = [];
  const waiting: Game[] = [];
  const fits = (g: Game) => {
    const s = seriesOf(g);
    if (!s) return true;
    return out.slice(-window + 1).filter((x) => seriesOf(x) === s).length < max;
  };
  for (const g of games) {
    for (let i = 0; i < waiting.length; i++)
      if (fits(waiting[i])) out.push(...waiting.splice(i--, 1));
    if (fits(g)) out.push(g);
    else waiting.push(g);
  }
  for (const g of waiting) out.push(g);
  return out;
}

// Home feed: a game may lead at most `max` shelves. Shelves that allow
// repeats (trending) keep everything; a shelf is never cut below `floor`.
export function limitRepeats<
  T extends { games: Game[]; repeat?: "allow" | "limit" },
>(list: T[], max = 2, floor = 6): T[] {
  const count = new Map<string, number>();
  return list.map((s) => {
    let kept = s.games;
    if (s.repeat !== "allow") {
      const fresh = s.games.filter((g) => (count.get(g.id) ?? 0) < max);
      // Too few left: put back repeats, in their order, up to the floor.
      kept =
        fresh.length >= floor
          ? fresh
          : s.games.filter(
              (g, i, all) =>
                fresh.includes(g) ||
                all.slice(0, i + 1).filter((x) => !fresh.includes(x)).length <=
                  floor - fresh.length,
            );
    }
    for (const g of kept.slice(0, 12))
      count.set(g.id, (count.get(g.id) ?? 0) + 1);
    return { ...s, games: kept };
  });
}
