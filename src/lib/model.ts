import { catalogFields } from "./catalog-data";
import { z } from "zod";
export const statuses = [
  "playing",
  "backlog",
  "completed",
  "paused",
  "wishlist",
  "dropped",
  "mastered",
  "replaying",
] as const;
export const statusLabels: Record<Status, string> = {
  playing: "Oynuyorum",
  backlog: "Sırada",
  completed: "Bitirdim",
  paused: "Ara verdim",
  wishlist: "İstek listem",
  dropped: "Bıraktım",
  mastered: "%100 tamamladım",
  replaying: "Tekrar oynuyorum",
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
  ...catalogFields,
  id: z.string().min(1).max(80),
  igdbId: z.number().int().positive().optional(),
  steamAppId: z.number().int().positive().optional(),
  title: z.string().min(1).max(200),
  year: z.number().int().min(1950).max(2100).nullable(),
  genre: z.string().max(4000),
  platforms: z.array(z.string().max(100)).max(200),
  cover: asset,
  hero: asset,
  logo: asset.optional(),
  summary: z.string().max(10000),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  developer: z.string().max(150),
  source: z.enum(["igdb", "demo"]).optional(),
  fetchedAt: z.string().datetime().optional(),
  alternativeNames: z.array(z.string().max(200)).max(100).optional(),
  publisher: z.string().max(300).optional(),
  themes: z.array(z.string()).max(100).optional(),
  modes: z.array(z.string()).max(50).optional(),
  releaseDate: z.string().max(10).nullable().optional(),
  rating: z.number().min(0).max(100).nullable().optional(),
  ratingCount: z.number().int().min(0).optional(),
  releases: z
    .array(
      z.object({
        platform: z.string(),
        date: z.string().nullable(),
        region: z.number().optional(),
        platformId: z.number().int().positive().optional(),
        precision: z.number().optional(),
        label: z.string().optional(),
        status: z.string().optional(),
        territory: z.string().optional(),
      }),
    )
    .max(1000)
    .optional(),
  relations: z
    .array(
      z.object({
        id: z.number().int().positive(),
        title: z.string().max(200),
        type: z.enum([
          "similar",
          "dlc",
          "expansion",
          "remake",
          "remaster",
          "parent",
          "edition",
          "port",
          "standalone",
        ]),
      }),
    )
    .max(200)
    .optional(),
  franchises: z.array(z.string()).max(50).optional(),
  screenshots: z.array(asset).max(12).default([]),
  videoId: z
    .string()
    .regex(/^[\w-]{11}$/)
    .optional(),
});
export type Game = z.infer<typeof gameSchema>;
export const copySchema = z.object({
  platformId: z.number().int().positive().optional(),
  editionId: z.number().int().positive().optional(),
  service: z.string().max(120).optional(),
  compatibleDevice: z.string().max(100).optional(),
  itemStates: z
    .record(z.string().max(80), z.enum(["present", "missing", "unknown", "na"]))
    .optional(),
  id: z.string().min(1).max(80),
  platform: z.string().max(100),
  ownership: z.enum([
    "physical",
    "digital",
    "subscription",
    "borrowed",
    "none",
    "wishlist",
  ]),
  edition: z.string().max(150).default(""),
  region: z.string().max(80).default(""),
  originalRelease: z.boolean().default(false),
  steelbook: z.boolean().default(false),
  condition: z.string().max(200).default(""),
  purchasedAt: z.string().max(10).default(""),
  price: z.number().min(0).max(100000000).nullable().default(null),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .default("TRY"),
  notes: z.string().max(2000).default(""),
  items: z
    .array(
      z.object({
        id: z.string().max(80),
        name: z.string().min(1).max(100),
        present: z.boolean(),
        condition: z.string().max(200).default(""),
      }),
    )
    .max(100)
    .default([]),
});
export type OwnedCopy = z.infer<typeof copySchema>;
export const sgdbImageSchema = z
  .string()
  .max(1000)
  .refine((v) => {
    try {
      const u = new URL(v);
      return (
        u.protocol === "https:" &&
        !u.username &&
        !u.password &&
        (u.hostname === "cdn2.steamgriddb.com" ||
          u.hostname === "cdn.steamgriddb.com" ||
          (u.hostname === "s3.amazonaws.com" &&
            u.pathname.startsWith("/steamgriddb/"))) &&
        /\.(png|jpe?g|webp)$/i.test(u.pathname)
      );
    } catch {
      return false;
    }
  }, "Geçersiz SteamGridDB görseli");
export const artworkSchema = z.object({
  steamGridId: z.number().int().positive(),
  hero: sgdbImageSchema.optional(),
  logo: sgdbImageSchema.optional(),
  cover: sgdbImageSchema.optional(),
  landscape: sgdbImageSchema.optional(),
  icon: sgdbImageSchema.optional(),
});
export type Artwork = z.infer<typeof artworkSchema>;
export const playSessionSchema = z.object({
  id: z.string().min(1).max(80),
  date: z.iso.date(),
  minutes: z.number().int().min(1).max(1440),
  platform: z.string().max(100),
  note: z.string().max(1000),
});
export type PlaySession = z.infer<typeof playSessionSchema>;
export const entrySchema = z.object({
  game: gameSchema,
  artwork: artworkSchema.optional(),
  status: z.enum(statuses),
  format: z.enum(["digital", "physical", "subscription"]).nullable(),
  ownershipReviewed: z.boolean().optional(),
  unverifiedOwnership: z
    .object({
      platform: z.string().max(100),
      ownership: copySchema.shape.ownership,
    })
    .optional(),
  platform: z.string().max(100),
  rating: z.number().min(0).max(10).nullable(),
  hours: z.number().min(0).max(100000),
  review: z.string().max(10000),
  spoiler: z.boolean(),
  favorite: z.boolean(),
  updatedAt: z.string().datetime(),
  copies: z.array(copySchema).max(100).default([]),
  playSessions: z.array(playSessionSchema).max(5000).default([]),
  notes: z.string().max(10000).default(""),
  progress: z.number().min(0).max(100).nullable().default(null),
  startedAt: z.string().max(10).default(""),
  finishedAt: z.string().max(10).default(""),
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
const criterionSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(100),
  weight: z.number().positive().max(100),
});
export const ceremonyCategorySchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(70),
  type: z.enum(["goty", "category"]),
  nominees: z.array(z.string().max(80)).max(500),
  criteria: z.array(criterionSchema).max(30),
  evaluations: z
    .array(
      z.object({
        gameId: z.string().max(80),
        criterionId: z.string().max(80),
        score: z.number().min(0).max(10),
      }),
    )
    .max(15000),
  notes: z.string().max(5000),
  winner: z.string().max(80).nullable(),
  reason: z.string().max(5000),
  sealedAt: z.string().datetime().nullable(),
  revisions: z
    .array(
      z.object({
        gameId: z.string().max(80),
        reason: z.string().max(5000),
        sealedAt: z.string().datetime(),
      }),
    )
    .max(100),
});
export type CeremonyCategory = z.infer<typeof ceremonyCategorySchema>;
export const ceremonySchema = z.object({
  id: z.string().min(1).max(80),
  year: z.number().int().min(1970).max(2100),
  categories: z.array(ceremonyCategorySchema).max(100),
  currentCategory: z.string().max(80).nullable(),
  stage: z.enum([
    "draft",
    "nomination",
    "evaluation",
    "decision",
    "reveal",
    "complete",
  ]),
});
export type Ceremony = z.infer<typeof ceremonySchema>;
const bestSchema = z.object({
  id: z.string().min(1).max(80),
  gameId: z.string().max(80),
  reason: z.string().max(5000),
  selectedAt: z.string().datetime(),
  endedAt: z.string().datetime().nullable(),
});
const libraryV2 = z.object({
  schemaVersion: z.literal(2),
  entries: z.array(entrySchema).max(5000),
  archivedEntries: z.array(entrySchema).max(5000).default([]),
  ranking: z.array(z.string().max(80)).max(5000),
  awards: z.array(awardSchema).max(1000),
  ceremonies: z.array(ceremonySchema).max(150).default([]),
  bestHistory: z.array(bestSchema).max(1000).default([]),
  preferences: z
    .object({
      background: z.enum(["dynamic", "aurora", "night"]),
      motion: z.boolean(),
      opaque: z.boolean(),
    })
    .optional(),
});
export type Library = z.infer<typeof libraryV2>;
export function migrateLibrary(input: unknown): unknown {
  if (!input || typeof input !== "object") return input;
  const v = input as Record<string, unknown>;
  if (v.schemaVersion !== 1 || !Array.isArray(v.entries)) return input;
  return {
    ...v,
    schemaVersion: 2,
    archivedEntries: [],
    ceremonies: [],
    bestHistory: [],
    entries: ((v.entries as unknown[]) ?? []).map((raw) => {
      const e = raw as z.input<typeof entrySchema>;
      if (!e || !e.game) return e;
      const items = e.physical
        ? Object.entries(e.physical)
            .filter(([k]) => k !== "notes")
            .map(([k, val]) => ({
              id: k,
              name: (
                {
                  box: "Orijinal kutu",
                  disc: "Oyun diski",
                  manual: "Kılavuz",
                  map: "Harita / ek materyal",
                } as Record<string, string>
              )[k],
              present: val,
              condition: "",
            }))
        : [];
      return {
        ...e,
        copies: e.copies?.length
          ? e.copies
          : !e.format || !e.platform
            ? []
            : [
                {
                  id: `legacy-${e.game.id}`.slice(0, 80),
                  platform: e.platform,
                  ownership: e.format,
                  items,
                  notes: e.physical?.notes ?? "",
                },
              ],
      };
    }),
  };
}
export const librarySchema = z
  .preprocess(migrateLibrary, libraryV2)
  .superRefine((v, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    const ids = new Set(v.entries.map((e) => e.game.id));
    const all = [...v.entries, ...v.archivedEntries];
    const games = new Set(all.map((e) => e.game.id));
    if (ids.size !== v.entries.length || games.size !== all.length)
      fail("Tekrarlı oyun kaydı");
    const igdb = all.map((e) => e.game.igdbId).filter((x) => x !== undefined);
    if (new Set(igdb).size !== igdb.length)
      fail("Aynı katalog kaydı birden fazla oyuna bağlanamaz.");
    if (
      new Set(v.ranking).size !== v.ranking.length ||
      v.ranking.some((id) => !ids.has(id))
    )
      fail("Geçersiz sıralama");
    if (v.awards.some((a) => !games.has(a.gameId)))
      fail("Ödül oyunu bulunamadı");
    if (new Set(v.ceremonies.map((c) => c.year)).size !== v.ceremonies.length)
      fail("Yılda tek tören olabilir");
    const unique = (a: string[]) => new Set(a).size === a.length;
    if (
      !unique(v.awards.map((a) => a.id)) ||
      !unique(v.ceremonies.map((c) => c.id))
    )
      fail("Tekrarlı kayıt kimliği");
    for (const e of all)
      if (
        !unique(e.copies.map((c) => c.id)) ||
        !unique(e.playSessions.map((s) => s.id)) ||
        e.copies.some((c) => !unique(c.items.map((i) => i.id)))
      )
        fail("Tekrarlı kopya veya içerik");
    for (const c of v.ceremonies) {
      if (!unique(c.categories.map((k) => k.id))) fail("Tekrarlı kategori");
      if (
        c.currentCategory &&
        !c.categories.some((k) => k.id === c.currentCategory)
      )
        fail("Geçersiz tören adımı");
      for (const k of c.categories) {
        if (!unique(k.nominees) || k.nominees.some((id) => !games.has(id)))
          fail("Geçersiz adaylar");
        if (!unique(k.criteria.map((r) => r.id))) fail("Tekrarlı kriter");
        if (
          !unique(k.evaluations.map((e) => e.gameId + ":" + e.criterionId)) ||
          k.evaluations.some(
            (e) =>
              !k.nominees.includes(e.gameId) ||
              !k.criteria.some((r) => r.id === e.criterionId),
          )
        )
          fail("Geçersiz değerlendirme");
        if (k.winner && !k.nominees.includes(k.winner))
          fail("Kazanan adaylar arasından seçilmeli");
        if (Boolean(k.winner) !== Boolean(k.sealedAt))
          fail("Kazanan mühürlenmeli");
        if (k.revisions.some((r) => !games.has(r.gameId)))
          fail("Geçersiz ödül geçmişi");
      }
    }
    if (
      v.bestHistory.filter((b) => !b.endedAt).length > 1 ||
      v.bestHistory.some((b) => !games.has(b.gameId)) ||
      !unique(v.bestHistory.map((b) => b.id))
    )
      fail("Geçersiz Best for Me geçmişi");
  });
export const emptyLibrary = (): Library => ({
  schemaVersion: 2,
  entries: [],
  archivedEntries: [],
  ranking: [],
  awards: [],
  ceremonies: [],
  bestHistory: [],
});
export function allEntries(library: Library) {
  return [...library.entries, ...library.archivedEntries];
}
export function mergeLibraries(current: Library, incoming: Library): Library {
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);
  const combine = <T>(a: T[], b: T[], key: (v: T) => string) => {
    const out = new Map(a.map((x) => [key(x), x]));
    for (const x of b) {
      const old = out.get(key(x));
      if (old && !same(old, x))
        throw new Error(
          "Aynı kayıt için farklı veri var. Yedekler korunuyor; önce çakışan kayıtları incele.",
        );
      out.set(key(x), x);
    }
    return [...out.values()];
  };
  const active = new Set(
    [...current.entries, ...incoming.entries].map((e) => e.game.id),
  );
  const entries = combine(
    allEntries(current),
    allEntries(incoming),
    (e) => e.game.id,
  );
  if (
    current.bestHistory.some((b) => !b.endedAt) &&
    incoming.bestHistory.some((b) => !b.endedAt) &&
    current.bestHistory.find((b) => !b.endedAt)?.id !==
      incoming.bestHistory.find((b) => !b.endedAt)?.id
  )
    throw new Error("İki farklı aktif Best for Me seçimi var.");
  return librarySchema.parse({
    ...current,
    entries: entries.filter((e) => active.has(e.game.id)),
    archivedEntries: entries.filter((e) => !active.has(e.game.id)),
    ranking: [...new Set([...current.ranking, ...incoming.ranking])],
    awards: combine(current.awards, incoming.awards, (a) => a.id),
    ceremonies: combine(current.ceremonies, incoming.ceremonies, (c) =>
      String(c.year),
    ),
    bestHistory: combine(
      current.bestHistory,
      incoming.bestHistory,
      (b) => b.id,
    ),
    preferences: current.preferences ?? incoming.preferences,
  });
}
export function newEntry(game: Game, status: Status = "backlog"): Entry {
  return {
    game,
    copies: [],
    playSessions: [],
    notes: "",
    progress: null,
    startedAt: "",
    finishedAt: "",
    status,
    format: null,
    platform: "",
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
    archivedEntries: library.archivedEntries.filter(
      (e) => e.game.id !== entry.game.id,
    ),
  };
}
export function removeEntry(library: Library, id: string): Library {
  if (!library.entries.some((e) => e.game.id === id)) return library;
  return {
    ...library,
    entries: library.entries.filter((e) => e.game.id !== id),
    ranking: library.ranking.filter((x) => x !== id),
    archivedEntries: [
      ...(library.archivedEntries ?? []).filter((e) => e.game.id !== id),
      ...library.entries.filter((e) => e.game.id === id),
    ],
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

export function displayGame(game: Game, entry?: Entry): Game {
  const a = entry?.artwork;
  return a
    ? {
        ...game,
        hero: a.hero ?? game.hero,
        logo: a.logo ?? game.logo,
        cover: a.cover ?? game.cover,
      }
    : game;
}

export function effectiveCopies(entry: Entry): OwnedCopy[] {
  return entry.copies.filter(
    (c) =>
      c.ownership !== "none" &&
      c.ownership !== "wishlist" &&
      (entry.ownershipReviewed || !c.id.startsWith("legacy-")),
  );
}
export function ownershipAudit(entry: Entry) {
  if (entry.ownershipReviewed) return null;
  const legacy = entry.copies.find((c) => c.id.startsWith("legacy-"));
  if (legacy) return legacy;
  if (entry.unverifiedOwnership) return entry.unverifiedOwnership;
  if (!entry.copies.length && entry.format)
    return { platform: entry.platform, ownership: entry.format };
  return null;
}
export function withCopies(entry: Entry, copies: OwnedCopy[]): Entry {
  const primary = copies.find((c) =>
    ["physical", "digital", "subscription"].includes(c.ownership),
  );
  const format = primary?.ownership;
  return {
    ...entry,
    copies,
    ownershipReviewed: true,
    platform: primary?.platform ?? "",
    format:
      format === "physical" || format === "digital" || format === "subscription"
        ? format
        : null,
  };
}
export function linkCatalogGame(entry: Entry, game: Game): Entry {
  if (!game.igdbId) throw new Error("Bir katalog kaydı seçmelisin.");
  return {
    ...entry,
    game: { ...game, id: entry.game.id },
    updatedAt: new Date().toISOString(),
  };
}
