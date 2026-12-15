import { platformName } from "./catalog-data";
import { effectiveCopies, type Entry, type OwnedCopy } from "./model";

export const ownershipLabels: Record<OwnedCopy["ownership"], string> = {
  digital: "Dijital",
  physical: "Fiziksel",
  subscription: "Abonelik",
  borrowed: "Ödünç",
  none: "Sahip değilim",
  wishlist: "İstek listesinde",
};
export const defaultFilters = {
  platform: "",
  ownership: "",
  status: "",
  score: "",
  q: "",
  sort: "recent",
};
export type CollectionFilter = typeof defaultFilters;
const normalize = (s: string) =>
  s.toLocaleLowerCase("tr").replaceAll("ı", "i").trim();
const collator = new Intl.Collator("tr", {
  numeric: true,
  sensitivity: "base",
});
export function indexCollection(entries: Entry[], ranking: string[]) {
  const order = new Map(ranking.map((id, i) => [id, i + 1]));
  const platforms = new Map<string, number>();
  let sum = 0,
    rated = 0;
  const counts = {
    physical: 0,
    digital: 0,
    subscription: 0,
    borrowed: 0,
    none: 0,
    wishlist: 0,
  };
  const rows = entries.map((entry) => {
    const copies = effectiveCopies(entry);
    for (const c of copies) counts[c.ownership]++;
    for (const p of new Set(
      copies.map((c) => platformName(c.platform)).filter(Boolean),
    ))
      platforms.set(p, (platforms.get(p) ?? 0) + 1);
    if (entry.rating !== null) {
      sum += entry.rating;
      rated++;
    }
    const { title, genre, developer, id } = entry.game;
    const search = normalize(
      [
        title,
        genre,
        developer,
        ...copies.flatMap((c) => [
          c.platform,
          c.edition,
          c.region,
          ownershipLabels[c.ownership],
          c.ownership === "physical" && c.steelbook ? "steelbook" : "",
        ]),
      ].join(" "),
    );
    return { entry, copies, rank: order.get(id), search };
  });
  return {
    rows,
    counts,
    average: rated ? sum / rated : null,
    platforms: [...platforms].sort(
      (a, b) => b[1] - a[1] || collator.compare(a[0], b[0]),
    ),
  };
}
export type ShelfRow = ReturnType<typeof indexCollection>["rows"][number];
export function selectCollection(rows: ShelfRow[], f: CollectionFilter) {
  const query = normalize(f.q);
  const result = rows.filter(
    ({ entry: e, copies, search }) =>
      (!query || search.includes(query)) &&
      (!f.status ||
        (f.status === "favorite" ? e.favorite : e.status === f.status)) &&
      (!f.score ||
        (f.score === "empty"
          ? e.rating === null
          : e.rating !== null && e.rating >= Number(f.score))) &&
      // All copy filters must apply to the same item.
      ((!f.platform && !f.ownership) ||
        copies.some(
          (c) =>
            (!f.platform || platformName(c.platform) === f.platform) &&
            (!f.ownership || c.ownership === f.ownership),
        )),
  );
  return result.sort((a, b) => {
    switch (f.sort) {
      case "title":
        return collator.compare(a.entry.game.title, b.entry.game.title);
      case "rating":
        return (b.entry.rating ?? -1) - (a.entry.rating ?? -1);
      case "rank":
        return (a.rank ?? Infinity) - (b.rank ?? Infinity);
      case "hours":
        return b.entry.hours - a.entry.hours;
      default:
        return b.entry.updatedAt.localeCompare(a.entry.updatedAt);
    }
  });
}
