import { z } from "zod";
export const statuses = [
  "playing",
  "backlog",
  "completed",
  "paused",
  "wishlist",
  "dropped",
] as const;
export const statusLabels: Record<Status, string> = {
  playing: "Oynuyorum",
  backlog: "Sırada",
  completed: "Bitirdim",
  paused: "Ara verdim",
  wishlist: "İstek listem",
  dropped: "Bıraktım",
};
export type Status = (typeof statuses)[number];
const asset = z
  .string()
  .max(1000)
  .refine(
    (v) =>
      v === "" ||
      /^\/art\/[a-z0-9-]+\.webp$/.test(v) ||
      /^https:\/\/(images\.igdb\.com|cdn\.akamai\.steamstatic\.com|shared\.fastly\.steamstatic\.com)\//.test(
        v,
      ),
    "Desteklenmeyen görsel adresi",
  );
export const gameSchema = z.object({
  id: z.string().min(1).max(80),
  igdbId: z.number().int().positive().optional(),
  title: z.string().min(1).max(200),
  year: z.number().int().min(1950).max(2100).nullable(),
  genre: z.string().max(120),
  platforms: z.array(z.string().max(100)).max(30),
  cover: asset,
  hero: asset,
  logo: asset.optional(),
  summary: z.string().max(10000),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  developer: z.string().max(150),
  screenshots: z.array(asset).max(12).default([]),
  videoId: z
    .string()
    .regex(/^[\w-]{11}$/)
    .optional(),
});
export type Game = z.infer<typeof gameSchema>;
export const entrySchema = z.object({
  game: gameSchema,
  status: z.enum(statuses),
  format: z.enum(["digital", "physical", "subscription"]),
  platform: z.string().max(100),
  rating: z.number().min(0).max(10).nullable(),
  hours: z.number().min(0).max(100000),
  review: z.string().max(10000),
  spoiler: z.boolean(),
  favorite: z.boolean(),
  updatedAt: z.string().datetime(),
  physical: z
    .object({
      box: z.boolean(),
      disc: z.boolean(),
      manual: z.boolean(),
      map: z.boolean(),
      notes: z.string().max(1000),
    })
    .optional(),
});
export type Entry = z.infer<typeof entrySchema>;
export const awardSchema = z.object({
  id: z.string().max(80),
  title: z.string().min(1).max(70),
  year: z.number().int().min(1970).max(2100),
  gameId: z.string().max(80),
});
export const librarySchema = z
  .object({
    schemaVersion: z.literal(1),
    entries: z.array(entrySchema).max(5000),
    ranking: z.array(z.string().max(80)).max(5000),
    awards: z.array(awardSchema).max(300),
  })
  .superRefine((v, ctx) => {
    const ids = new Set(v.entries.map((e) => e.game.id));
    if (ids.size !== v.entries.length)
      ctx.addIssue({
        code: "custom",
        message: "Aynı oyun birden fazla kaydedilemez",
      });
    if (
      new Set(v.ranking).size !== v.ranking.length ||
      v.ranking.some((id) => !ids.has(id))
    )
      ctx.addIssue({ code: "custom", message: "Geçersiz sıralama" });
    if (v.awards.some((a) => !ids.has(a.gameId)))
      ctx.addIssue({
        code: "custom",
        message: "Ödül oyunu koleksiyonda bulunamadı",
      });
  });
export type Library = z.infer<typeof librarySchema>;
export const emptyLibrary = (): Library => ({
  schemaVersion: 1,
  entries: [],
  ranking: [],
  awards: [],
});
export function newEntry(game: Game, status: Status = "backlog"): Entry {
  return {
    game,
    status,
    format: "digital",
    platform: game.platforms[0] || "PC",
    rating: null,
    hours: 0,
    review: "",
    spoiler: false,
    favorite: false,
    updatedAt: new Date().toISOString(),
  };
}
export function upsertEntry(library: Library, entry: Entry): Library {
  const exists = library.entries.some((e) => e.game.id === entry.game.id);
  return {
    ...library,
    entries: exists
      ? library.entries.map((e) => (e.game.id === entry.game.id ? entry : e))
      : [...library.entries, entry],
    ranking: exists ? library.ranking : [...library.ranking, entry.game.id],
  };
}
export function removeEntry(library: Library, id: string): Library {
  return {
    ...library,
    entries: library.entries.filter((e) => e.game.id !== id),
    ranking: library.ranking.filter((x) => x !== id),
    awards: library.awards.filter((a) => a.gameId !== id),
  };
}
export function moveRank(ranking: string[], id: string, delta: number) {
  const next = [...ranking],
    i = next.indexOf(id),
    j = i + delta;
  if (i < 0 || j < 0 || j >= next.length) return next;
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
export function searchGames(games: Game[], query: string) {
  const q = query.toLocaleLowerCase("tr").trim();
  return games.filter((g) =>
    [g.title, g.genre, g.developer, ...g.platforms]
      .join(" ")
      .toLocaleLowerCase("tr")
      .includes(q),
  );
}
