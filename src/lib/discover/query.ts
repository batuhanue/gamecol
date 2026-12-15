// Catalog Query Engine: filters are catalogue IDs, turned into one IGDB
// `where` clause on the server. Filters IGDB cannot join in one query
// (language support, time to beat) narrow the candidates first, and the
// result says so instead of pretending to cover the whole catalogue.
import { z } from "zod";
import { Taxonomy, termId, termIds } from "./taxonomy";

const ids = z.array(z.number().int().positive().safe()).max(20).default([]);
export const sorts = [
  "popular",
  "newest",
  "oldest",
  "players",
  "critics",
  "alpha",
  "anticipated",
  "shortest",
] as const;
export const lengths = {
  short: [0, 5],
  medium: [5, 10],
  weekend: [10, 20],
  long: [20, 50],
  epic: [50, 1000],
} as const;
export const filterSchema = z.object({
  platforms: ids,
  genres: ids,
  themes: ids,
  modes: ids,
  perspectives: ids,
  types: ids,
  collection: z.number().int().positive().safe().optional(),
  franchise: z.number().int().positive().safe().optional(),
  company: z.number().int().positive().safe().optional(),
  from: z.number().int().min(1950).max(2100).optional(),
  to: z.number().int().min(1950).max(2100).optional(),
  minRating: z.number().int().min(0).max(100).optional(),
  ratingBy: z.enum(["players", "critics"]).default("players"),
  turkish: z.enum(["interface", "subtitles", "audio"]).optional(),
  length: z.enum(Object.keys(lengths) as [keyof typeof lengths]).optional(),
  sort: z.enum(sorts).default("popular"),
});
export type Filter = z.infer<typeof filterSchema>;

// URLSearchParams <-> Filter, so a filtered view is a shareable address.
const listKeys = [
  "platforms",
  "genres",
  "themes",
  "modes",
  "perspectives",
  "types",
] as const;
export function readFilter(p: URLSearchParams) {
  const raw: Record<string, unknown> = {};
  for (const k of listKeys) {
    const v = p.get(k);
    if (v) raw[k] = v.split(",").map(Number);
  }
  for (const k of [
    "collection",
    "franchise",
    "company",
    "from",
    "to",
    "minRating",
  ] as const) {
    const v = p.get(k);
    if (v) raw[k] = Number(v);
  }
  for (const k of ["ratingBy", "turkish", "length", "sort"] as const) {
    const v = p.get(k);
    if (v) raw[k] = v;
  }
  return filterSchema.safeParse(raw);
}
export function writeFilter(f: Partial<Filter>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) {
    if (v == null || (Array.isArray(v) && !v.length)) continue;
    if (k === "sort" && v === "popular") continue;
    if (k === "ratingBy" && v === "players") continue;
    p.set(k, Array.isArray(v) ? v.join(",") : String(v));
  }
  return p;
}

// Semantic eligibility, per purpose: a shelf of main games is not a full
// catalogue, and a remake shelf is not a main-game shelf.
export type Eligibility = "main" | "catalog" | "any";
export function eligibility(kind: Eligibility, t?: Taxonomy, types?: number[]) {
  const parts = ["version_parent = null"];
  const main = termIds(t, "types", [
    "main-game",
    "remake",
    "remaster",
    "expanded-game",
  ]);
  if (types?.length) parts.push(`game_type = (${types.join(",")})`);
  else if (kind === "main")
    parts.push(`game_type = (${(main.length ? main : [0, 8, 9]).join(",")})`);
  else if (kind === "catalog") {
    const extra = termIds(t, "types", ["standalone-expansion", "port"]);
    parts.push(
      `game_type = (${(main.length ? [...main, ...extra] : [0, 4, 8, 9, 10, 11]).join(",")})`,
    );
  }
  // IGDB's id for the explicit theme is 42; the taxonomy confirms it.
  const erotic = t?.hidden?.length ? t.hidden : [42];
  if (erotic.length && kind !== "any")
    parts.push(`themes != (${erotic.join(",")})`);
  return parts.join(" & ");
}

const year = (y: number, end = false) =>
  Math.floor(Date.UTC(end ? y + 1 : y, 0, 1) / 1000) - (end ? 1 : 0);

export type CatalogPlan = {
  where: string;
  sort: string;
  // Candidate IDs from a narrowing query, when one is needed.
  narrow?: { endpoint: string; body: string; field: string; limited: true };
};
export function catalogPlan(
  f: Filter,
  t: Taxonomy | undefined,
  now = Math.floor(Date.now() / 1000),
): CatalogPlan {
  const w = [eligibility("catalog", t, f.types)];
  const any = (field: string, v: number[]) =>
    v.length && w.push(`${field} = (${v.join(",")})`);
  const all = (field: string, v: number[]) =>
    v.length && w.push(`${field} = [${v.join(",")}]`);
  any("platforms", f.platforms);
  all("genres", f.genres);
  all("themes", f.themes);
  all("game_modes", f.modes);
  any("player_perspectives", f.perspectives);
  if (f.collection) w.push(`collections = (${f.collection})`);
  if (f.franchise) w.push(`franchises = (${f.franchise})`);
  if (f.company) w.push(`involved_companies.company = ${f.company}`);
  if (f.from) w.push(`first_release_date >= ${year(f.from)}`);
  if (f.to) w.push(`first_release_date <= ${year(f.to, true)}`);
  const [rating, votes] =
    f.ratingBy === "critics"
      ? ["aggregated_rating", "aggregated_rating_count"]
      : ["rating", "rating_count"];
  // A floor on a rating also asks for a sample behind it.
  if (f.minRating != null)
    w.push(`${rating} >= ${f.minRating} & ${votes} >= 3`);
  // A sort never ranks a missing value as zero: records without it are
  // left out of that order, and the view says which measure it uses.
  let sort = "total_rating_count desc";
  switch (f.sort) {
    case "newest":
      w.push(`first_release_date <= ${now}`);
      sort = "first_release_date desc";
      break;
    case "oldest":
      w.push("first_release_date != null");
      sort = "first_release_date asc";
      break;
    case "players":
    case "critics": {
      const [r, n] =
        f.sort === "critics"
          ? ["aggregated_rating", "aggregated_rating_count"]
          : ["rating", "rating_count"];
      w.push(`${n} >= ${f.sort === "critics" ? 3 : 10}`);
      sort = `${r} desc`;
      break;
    }
    case "alpha":
      sort = "name asc";
      break;
    case "anticipated":
      w.push(`(first_release_date > ${now} | first_release_date = null)`);
      w.push("hypes > 0");
      sort = "hypes desc";
      break;
  }
  let narrow: CatalogPlan["narrow"];
  if (f.turkish && t?.turkish) {
    const type = termId(t, "supportTypes", f.turkish);
    if (type)
      narrow = {
        endpoint: "language_supports",
        body: `fields game; where language = ${t.turkish} & language_support_type = ${type}; limit 500;`,
        field: "game",
        limited: true,
      };
  } else if (f.length || f.sort === "shortest") {
    const [lo, hi] = lengths[f.length ?? "short"];
    const range = f.length
      ? `hastily >= ${lo * 3600} & hastily < ${hi * 3600}`
      : "hastily > 0";
    narrow = {
      endpoint: "game_time_to_beats",
      body: `fields game_id,hastily; where ${range} & count >= 2; sort ${f.sort === "shortest" ? "hastily asc" : "count desc"}; limit 500;`,
      field: "game_id",
      limited: true,
    };
  }
  return { where: w.join(" & "), sort, narrow };
}

// Sample-size confidence: a 100 from three people does not outrank a 90
// from thousands. m is the weight of the prior, c the prior mean.
export function bayes(
  rating: number | null | undefined,
  count = 0,
  m = 25,
  c = 70,
) {
  if (rating == null || !Number.isFinite(rating) || count <= 0) return null;
  return (count / (count + m)) * rating + (m / (count + m)) * c;
}
