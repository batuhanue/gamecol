import { z } from "zod";
import type { Game } from "./model";
const id = z.number().int().positive();
const text = z.string().max(300),
  list = z.array(text).max(200);
const score = z.number().min(0).max(100).optional(),
  count = z.number().int().nonnegative().optional();
const platform = z.object({
  id: id.optional(),
  name: text,
  aliases: list,
  retired: z.boolean(),
});
const safeUrl = z
  .url()
  .max(2048)
  .refine((s) => s.startsWith("https://"));
const logo = z.object({
  imageId: z.string().regex(/^[a-zA-Z0-9_]{1,64}$/),
  width: z.number().positive(),
  height: z.number().positive(),
  alpha: z.boolean(),
});
export const catalogFields = {
  companies: z
    .array(
      z.object({
        id: id.optional(),
        name: text,
        roles: z
          .array(z.enum(["developer", "publisher"]))
          .min(1)
          .max(2),
        logo: logo.optional(),
      }),
    )
    .max(40)
    .optional(),
  profile: z.enum(["summary", "detail"]).optional(),
  checksum: text.optional(),
  sourceUpdatedAt: count,
  releaseEpoch: z.number().int().optional(),
  releaseLabel: text.optional(),
  platformInfo: z.array(platform).max(200).optional(),
  genres: list.optional(),
  perspectives: list.optional(),
  engines: list.optional(),
  collections: list.optional(),
  languages: z
    .array(z.object({ language: text, type: text }))
    .max(600)
    .optional(),
  ages: z
    .array(z.object({ organization: text, rating: text }))
    .max(100)
    .optional(),
  storyline: z.string().max(20000).optional(),
  websites: z.array(safeUrl).max(150).optional(),
  criticRating: score,
  criticCount: count,
  totalRating: score,
  totalCount: count,
  artworks: z.array(safeUrl).max(40).optional(),
  videos: z
    .array(z.string().regex(/^[\w-]{11}$/))
    .max(100)
    .optional(),
  gameType: text.optional(),
  versionTitle: text.optional(),
  versionParent: id.optional(),
  editions: z
    .array(
      z.object({
        id,
        title: text,
        platforms: z.array(id),
        cover: safeUrl.optional(),
      }),
    )
    .max(200)
    .optional(),
  playTime: z
    .object({
      hastily: count,
      normally: count,
      completely: count,
      count,
      updated_at: count,
    })
    .optional(),
  missingServices: z
    .array(z.enum(["editions", "playTime", "details"]))
    .optional(),
};
export function platformName(name: string) {
  const s = name.trim();
  return (
    (
      {
        "xbox series x": "Xbox Series X|S",
        "xbox series s": "Xbox Series X|S",
        "xbox series x/s": "Xbox Series X|S",
        "xbox series x | s": "Xbox Series X|S",
        "xbox series": "Xbox Series X|S",
        xone: "Xbox One",
        ps4: "PlayStation 4",
        ps5: "PlayStation 5",
        "pc (microsoft windows)": "PC",
        windows: "PC",
        "google stadia": "Stadia",
      } as Record<string, string>
    )[s.toLowerCase()] ?? s
  );
}
export function timeLabel(sec?: number) {
  if (!sec) return "—";
  const m = Math.max(1, Math.round(sec / 60));
  return [
    m >= 60 ? Math.floor(m / 60) + " sa" : "",
    m % 60 ? (m % 60) + " dk" : "",
  ]
    .filter(Boolean)
    .join(" ");
}
export function preferCatalog(previous: Game, incoming: Game): Game {
  if (!incoming.igdbId || previous.igdbId !== incoming.igdbId) return previous;
  if (previous.profile === "detail" && incoming.profile !== "detail")
    return previous;
  if (
    previous.sourceUpdatedAt &&
    (incoming.sourceUpdatedAt ?? 0) < previous.sourceUpdatedAt
  )
    return previous;
  if (
    previous.profile === incoming.profile &&
    (previous.sourceUpdatedAt ?? 0) === (incoming.sourceUpdatedAt ?? 0) &&
    Date.parse(previous.fetchedAt || "") > Date.parse(incoming.fetchedAt || "")
  )
    return previous;
  const merged = { ...incoming, id: previous.id };
  for (const key of incoming.missingServices ?? []) {
    if (key === "playTime") merged.playTime = previous.playTime;
    if (key === "editions") merged.editions = previous.editions;
  }
  return merged;
}
