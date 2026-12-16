import { z } from "zod";
import {
  allEntries,
  displayGame,
  gameSchema,
  sgdbImageSchema,
  type Entry,
  type Library,
  type Status,
} from "./model";

/* Topluluk: what other members may see. Only the game, the score, the
   status and what the person wrote for the community leave the archive;
   notes, play sessions, copies and private reviews never do. */

export const handlePattern = /^[a-z0-9_.]{3,20}$/;
const reserved = new Set([
  "ludex",
  "admin",
  "owner",
  "topluluk",
  "destek",
  "support",
  "api",
]);
export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(handlePattern)
  .refine((h) => !reserved.has(h) && !/^[._]|[._]$/.test(h));

export function suggestHandle(name: string) {
  const base = name
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 16);
  return base.length >= 3 ? base : "oyuncu_" + base;
}

const art = gameSchema.shape.cover.or(sgdbImageSchema);
export function publicArt(value?: string) {
  return art.safeParse(value).data || undefined;
}
const focus = z.number().int().min(0).max(100).optional();
const gameRef = z.object({
  focus,
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(200),
  cover: art.optional(),
  hero: art.optional(),
  year: z.number().int().nullable().optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
});
export type GameRef = z.infer<typeof gameRef>;

export const profileInput = z.object({
  bannerId: z.string().min(1).max(80).nullable().optional(),
  avatarId: z.string().min(1).max(80).nullable().optional(),
  handle: handleSchema,
  name: z.string().trim().min(1).max(40),
  bio: z.string().trim().max(280).default(""),
  shareActivity: z.boolean(),
  publicLibrary: z.boolean(),
});
export type ProfileInput = z.infer<typeof profileInput>;

const id = z.string().uuid();
export const communityAction = z.discriminatedUnion("type", [
  z.object({ type: z.literal("profile"), profile: profileInput }),
  z.object({
    type: z.literal("publish"),
    body: z.string().trim().min(1).max(1400),
    game: gameRef.nullable().optional(),
  }),
  z.object({ type: z.literal("like"), id, liked: z.boolean() }),
  z.object({ type: z.literal("remove"), id }),
  z.object({
    type: z.literal("comment"),
    id,
    body: z.string().trim().min(1).max(600),
  }),
  z.object({ type: z.literal("uncomment"), id }),
  z.object({
    type: z.literal("follow"),
    handle: handleSchema,
    on: z.boolean(),
  }),
  z.object({
    type: z.literal("respond"),
    handle: handleSchema,
    accept: z.boolean(),
  }),
  z.object({ type: z.literal("read") }),
]);
export type CommunityAction = z.infer<typeof communityAction>;

export type Author = { handle: string | null; name: string };
export type PostKind = "text" | "add" | "rating" | "best" | "bulk";
export type Post = {
  id: string;
  kind: PostKind;
  body: string;
  game: GameRef | null;
  payload: {
    rating?: number;
    status?: Status;
    count?: number;
    games?: GameRef[];
    reason?: string;
  };
  createdAt: string;
  author: Author;
  mine: boolean;
  likes: number;
  liked: boolean;
  comments: number;
};
export type Comment = {
  id: string;
  body: string;
  createdAt: string;
  author: Author;
  mine: boolean;
};
export type MemberSummary = {
  handle: string;
  name: string;
  games: number;
  private?: boolean;
};
/** none: not following; pending: a request waits for a private account. */
export type FollowState = "none" | "pending" | "accepted";
export type NoticeKind = "follow" | "request" | "accepted" | "like" | "comment";
export type Notice = {
  id: string;
  kind: NoticeKind;
  read: boolean;
  createdAt: string;
  actor: Author;
  post?: string;
  snippet?: string;
  /** For a request: whether it still waits for an answer. */
  pending?: boolean;
};
export type Inbox = { unread: number; items: Notice[] };
export type LibraryItem = {
  hero?: string;
  genre?: string;
  id: string;
  title: string;
  cover?: string;
  color?: string;
  rating: number | null;
  status: Status;
  favorite: boolean;
};
type Style = {
  styling?: boolean;
  bannerId?: string | null;
  avatarId?: string | null;
};
export type ProfileView = Style & {
  handle: string;
  name: string;
  bio: string;
  joinedAt: string;
  self: boolean;
  following: boolean;
  followers: number;
  followingCount: number;
  stats: { games: number; rated: number; average: number | null };
  best: (GameRef & { reason: string }) | null;
  awards: { year: number; title: string; game: GameRef }[];
  library: LibraryItem[] | null;
  shareActivity?: boolean;
  publicLibrary?: boolean;
  /** A private account: only accepted followers see what it shares. */
  private?: boolean;
  /** Private and you are not an accepted follower. */
  locked?: boolean;
  /** Your follow request waits for an answer. */
  requested?: boolean;
};
export type Me =
  | (Style & {
      handle: string;
      name: string;
      bio: string;
      shareActivity: boolean;
      publicLibrary: boolean;
    })
  | null;

export function gameRefOf(entry: Entry): GameRef {
  const g = displayGame(entry.game, entry);
  return {
    id: g.id,
    title: g.title,
    cover: g.cover || undefined,
    hero: g.hero || undefined,
    year: g.year,
    color: g.color,
  };
}

export const selectionSchema = z.object({
  focus,
  id: z.string().min(1).max(80),
  kind: z.enum(["add", "rating", "best"]),
  image: art.optional(),
});
export type Selection = z.infer<typeof selectionSchema>;
export function postImages(e: Entry) {
  const g = e.game;
  return [
    ...new Set(
      [
        e.artwork?.hero,
        g.hero,
        ...(g.artworks ?? []),
        ...g.screenshots,
        e.artwork?.landscape,
        e.artwork?.cover,
        g.cover,
      ]
        .map(publicArt)
        .filter((v): v is string => !!v),
    ),
  ];
}
export type Activity =
  | { kind: "add"; game: GameRef; status: Status }
  | { kind: "rating"; game: GameRef; rating: number }
  | { kind: "best"; game: GameRef; reason: string }
  | { kind: "bulk"; count: number; games: GameRef[] };

/** The public moments between two saved archives. A first upload is an
 *  import, not news, and a large batch becomes one post. */
export function activityFrom(
  prior: Library | null,
  next: Library,
  bulkFrom = 6,
  explicit = false,
): Activity[] {
  if (!prior || (!explicit && !allEntries(prior).length)) return [];
  const before = new Map(allEntries(prior).map((e) => [e.game.id, e]));
  const out: Activity[] = [];
  const added: Entry[] = [];
  const rated: Entry[] = [];
  for (const e of next.entries) {
    const old = before.get(e.game.id);
    if (!old) added.push(e);
    if (e.rating != null && e.rating !== (old?.rating ?? null)) rated.push(e);
  }
  const bulk = added.length >= bulkFrom;
  if (bulk)
    out.push({
      kind: "bulk",
      count: added.length,
      games: added.slice(0, 8).map(gameRefOf),
    });
  else
    for (const e of added)
      out.push({ kind: "add", game: gameRefOf(e), status: e.status });
  // A batch import keeps its scores to the profile, not the feed.
  for (const e of rated)
    if (!bulk || before.has(e.game.id))
      out.push({ kind: "rating", game: gameRefOf(e), rating: e.rating! });
  const known = new Set(prior.bestHistory.map((b) => b.id));
  for (const b of next.bestHistory)
    if (!known.has(b.id) && !b.endedAt) {
      const e = allEntries(next).find((x) => x.game.id === b.gameId);
      if (e)
        out.push({
          kind: "best",
          game: gameRefOf(e),
          reason: "",
        });
    }
  return out.slice(0, 40);
}

export function selectedActivity(
  prior: Library | null,
  next: Library,
  raw: unknown,
) {
  const choices = selectionSchema.array().max(40).safeParse(raw).data ?? [];
  const entries = allEntries(next);
  const initial = choices.some(
    (c) =>
      c.kind === "add" &&
      next.entries.length === 1 &&
      next.entries[0].game.id === c.id,
  );
  return activityFrom(
    prior ?? { ...next, entries: [], archivedEntries: [], bestHistory: [] },
    next,
    6,
    initial,
  ).map((event) => {
    if (event.kind === "bulk") return event;
    const selected = choices.find(
      (c) => c.id === event.game.id && c.kind === event.kind,
    );
    const entry = entries.find((e) => e.game.id === event.game.id);
    if (
      entry &&
      selected?.image &&
      postImages(entry).includes(selected.image)
    ) {
      event.game.hero = selected.image;
      event.game.focus = selected.focus;
    }
    return event;
  });
}
/** Your own profile reads from the archive on this device, so it is
 *  always current and works before anything is shared. */
export function libraryItems(library: Library): LibraryItem[] {
  return library.entries.map((e) => {
    const g = gameRefOf(e);
    return {
      id: g.id,
      title: g.title,
      cover: g.cover,
      hero: g.hero,
      genre: e.game.genre,
      color: g.color,
      rating: e.rating,
      status: e.status,
      favorite: e.favorite,
    };
  });
}
export function libraryStats(items: LibraryItem[]) {
  const rated = items.filter((i) => i.rating != null);
  return {
    games: items.length,
    rated: rated.length,
    average: rated.length
      ? Math.round(
          (rated.reduce((n, i) => n + (i.rating ?? 0), 0) / rated.length) * 10,
        ) / 10
      : null,
  };
}

export function relativeTime(iso: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 45) return "şimdi";
  if (s < 3600) return `${Math.round(s / 60)} dk`;
  if (s < 86400) return `${Math.round(s / 3600)} sa`;
  if (s < 7 * 86400) return `${Math.round(s / 86400)} g`;
  return new Date(iso).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
    ...(s > 300 * 86400 ? { year: "numeric" } : {}),
  });
}

export const score = (n: number) => n.toFixed(1).replace(".", ",");

const noticeVerbs: Record<NoticeKind, string> = {
  follow: "seni takip etmeye başladı",
  request: "seni takip etmek istiyor",
  accepted: "takip isteğini onayladı",
  like: "gönderini beğendi",
  comment: "gönderine yorum yaptı",
};
export function noticeText(kind: NoticeKind) {
  return noticeVerbs[kind];
}
