// Discovery Orchestrator: fills registry shelves and catalogue pages from
// IGDB, in as few requests as possible, with honest per-shelf states.
// No personal data passes through here; see docs/discovery/ARCHITECTURE.md.
import { z } from "zod";
import type { Game } from "../model";
import { ServiceError } from "../service-errors";
import { Taxonomy, readTaxonomy, taxonomyQuery, idsByName } from "./taxonomy";
import { catalogPlan, Filter, bayes, writeFilter, eligibility } from "./query";
import type { Seed } from "./recommend";
import { Shelf, ShelfPlan, shelves, shelfById, Rank } from "./shelves";
import { canonical, spread } from "./quality";

export const PAGE = 20;
export type ShelfState =
  | "fresh"
  | "stale"
  | "empty"
  | "unavailable"
  | "inactive";
export type EventView = {
  id: number;
  name: string;
  start?: string;
  end?: string;
  logo?: string;
  live?: string;
  links: string[];
  videoId?: string;
  games: Game[];
};
export type ShelfView = {
  id: string;
  title: string;
  description: string;
  family: Shelf["family"];
  variant: Shelf["variant"];
  dated?: boolean;
  unowned?: boolean;
  state: ShelfState;
  games: Game[];
  page: number;
  hasMore: boolean;
  asOf?: string;
  events?: EventView[];
  note?: string;
};
export type Feed = {
  version: 2;
  generatedAt: string;
  tier: number;
  shelves: ShelfView[];
  partial: boolean;
};
export type CatalogPage = {
  games: Game[];
  page: number;
  hasMore: boolean;
  // Set when a filter could only be applied to a candidate subset.
  scope?: string;
  asOf: string;
};

type Endpoint =
  | "games"
  | "multiquery"
  | "events"
  | "language_supports"
  | "game_time_to_beats";
// A shared store behind the instance cache (Neon in production). Optional:
// without it each instance keeps its own memory.
export type Store = {
  get(key: string): Promise<{ payload: unknown; fresh: boolean } | null>;
  put(
    key: string,
    payload: unknown,
    fresh: number,
    stale: number,
  ): Promise<void>;
};
export type Deps = {
  post(endpoint: Endpoint, body: string): Promise<unknown[]>;
  map(rows: unknown[]): Game[];
  profiles: { light: string; release: string; showcase: string };
  signals(): Promise<{ trending: Game[]; asOf: string }>;
  store?: Store;
  now?: () => number;
};

const groups = z.array(
  z.object({ name: z.string(), result: z.array(z.unknown()) }),
);
const idRow = z.object({
  game: z.number().int().positive().optional(),
  game_id: z.number().int().positive().optional(),
});
const eventRow = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  start_time: z.number().optional(),
  end_time: z.number().optional(),
  live_stream_url: z.string().optional(),
  event_logo: z.object({ image_id: z.string().optional() }).optional(),
  event_networks: z.array(z.object({ url: z.string().optional() })).optional(),
  videos: z.array(z.object({ video_id: z.string().optional() })).optional(),
  games: z.array(z.number().int().positive()).optional(),
});
const https = (u?: string) =>
  u && u.startsWith("https://") && URL.canParse(u) ? u : undefined;
const iso = (s?: number) => (s ? new Date(s * 1000).toISOString() : undefined);

type Ranked = { games: Game[]; asOf: string };
type Slot = { value: Ranked; freshUntil: number; staleUntil: number };

export function createEngine(deps: Deps) {
  const now = () => deps.now?.() ?? Math.floor(Date.now() / 1000);
  const memory = new Map<string, Slot>();
  const inflight = new Map<string, Promise<Ranked>>();

  function remember(key: string, value: Ranked, ttl: number) {
    if (memory.size >= 400) memory.delete(memory.keys().next().value!);
    const t = Date.now();
    memory.set(key, {
      value,
      freshUntil: t + ttl * 1000,
      staleUntil: t + ttl * 4000,
    });
    void deps.store?.put(key, value, ttl, ttl * 4).catch(() => {});
  }
  // Fresh from memory or the shared store, else undefined; a stale copy is
  // returned separately so a failed refresh can still show something.
  async function lookup(key: string) {
    const hit = memory.get(key);
    if (hit && hit.freshUntil > Date.now()) return { fresh: hit.value };
    const stored = await deps.store?.get(key).catch(() => null);
    if (stored?.fresh) {
      const value = stored.payload as Ranked;
      memory.set(key, {
        value,
        freshUntil: Date.now() + 60000,
        staleUntil: Date.now() + 60000,
      });
      return { fresh: value };
    }
    const stale =
      hit && hit.staleUntil > Date.now()
        ? hit.value
        : (stored?.payload as Ranked | undefined);
    return { stale };
  }
  async function cached(key: string, ttl: number, load: () => Promise<Ranked>) {
    const { fresh, stale } = await lookup(key);
    if (fresh) return { value: fresh, state: "fresh" as const };
    let task = inflight.get(key);
    if (!task) {
      task = load().finally(() => inflight.delete(key));
      inflight.set(key, task);
    }
    try {
      const value = await task;
      remember(key, value, ttl);
      return { value, state: "fresh" as const };
    } catch (e) {
      if (stale) return { value: stale, state: "stale" as const };
      throw e;
    }
  }

  async function multi(body: string[]) {
    const out = new Map<string, unknown[]>();
    for (let i = 0; i < body.length; i += 10) {
      const rows = groups.parse(
        await deps.post("multiquery", body.slice(i, i + 10).join("\n")),
      );
      for (const g of rows) out.set(g.name, g.result);
    }
    return out;
  }

  // Taxonomy changes rarely: a week fresh, a month stale.
  async function taxonomy(): Promise<Taxonomy | undefined> {
    try {
      const { value } = await cached("taxonomy", 7 * 86400, async () => {
        const raw = await deps.post("multiquery", taxonomyQuery);
        return {
          games: [],
          asOf: new Date().toISOString(),
          taxonomy: readTaxonomy(raw),
        } as Ranked;
      });
      return (value as Ranked & { taxonomy?: Taxonomy }).taxonomy;
    } catch {
      return undefined;
    }
  }

  const profile = (s: Shelf) => deps.profiles[s.fields];
  const ids = (rows: unknown[]) =>
    rows.flatMap((r) => {
      const p = idRow.safeParse(r);
      const id = p.success ? (p.data.game ?? p.data.game_id) : undefined;
      return id ? [id] : [];
    });
  const score = (g: Game, r: Rank) => {
    const [v, n] =
      r.by === "critics"
        ? [g.criticRating, g.criticCount]
        : r.by === "players"
          ? [g.rating, g.ratingCount]
          : [g.totalRating, g.totalCount];
    return bayes(v, n ?? 0, r.m, r.c);
  };
  function finish(games: Game[], plan: Extract<ShelfPlan, { kind: "query" }>) {
    let list = canonical(games);
    if (plan.rank) {
      const scored = list.flatMap((g) => {
        const s = score(g, plan.rank!);
        return s == null ? [] : [{ g, s }];
      });
      // Ties fall back to the IGDB id so pages never reshuffle.
      scored.sort((a, b) => b.s - a.s || a.g.igdbId! - b.g.igdbId!);
      list = scored.map((x) => x.g);
    }
    return spread(list);
  }

  // One shelf's whole ordered list (ranked pools) or one page of it.
  function shelfQuery(
    s: Shelf,
    plan: Extract<ShelfPlan, { kind: "query" }>,
    page: number,
    only?: number[],
  ) {
    const where = plan.where + (only ? ` & id = (${only.join(",") || 0})` : "");
    return plan.rank
      ? `fields ${profile(s)}; where ${where}; sort ${plan.sort}; limit ${plan.pool ?? 200};`
      : `fields ${profile(s)}; where ${where}; sort ${plan.sort}; limit ${PAGE + 1}; offset ${page * PAGE};`;
  }
  const keyOf = (
    s: Shelf,
    plan: Extract<ShelfPlan, { kind: "query" }>,
    page: number,
  ) => `shelf:${s.id}:${plan.rank ? "all" : page}`;

  async function events(): Promise<Ranked & { events: EventView[] }> {
    const t = now();
    const rows = (
      await deps.post(
        "events",
        `fields name,start_time,end_time,live_stream_url,event_logo.image_id,event_networks.url,videos.video_id,games; where start_time >= ${t - 45 * 86400} & start_time <= ${t + 120 * 86400}; sort start_time desc; limit 8;`,
      )
    ).flatMap((r) => {
      const p = eventRow.safeParse(r);
      return p.success ? [p.data] : [];
    });
    const wanted = [...new Set(rows.flatMap((e) => e.games ?? []))].slice(
      0,
      120,
    );
    const games = wanted.length
      ? canonical(
          deps.map(
            await deps.post(
              "games",
              `fields ${deps.profiles.light}; where id = (${wanted.join(",")}) & cover != null & version_parent = null; limit 120;`,
            ),
          ),
        )
      : [];
    const byId = new Map(games.map((g) => [g.igdbId, g]));
    const list: EventView[] = rows
      .map((e) => ({
        id: e.id,
        name: e.name,
        start: iso(e.start_time),
        end: iso(e.end_time),
        logo: /^[\w]+$/.test(e.event_logo?.image_id ?? "")
          ? `https://images.igdb.com/igdb/image/upload/t_logo_med/${e.event_logo!.image_id}.png`
          : undefined,
        live: https(e.live_stream_url),
        links: [
          ...new Set(
            (e.event_networks ?? []).flatMap((n) => https(n.url) ?? []),
          ),
        ].slice(0, 4),
        videoId: e.videos
          ?.map((v) => v.video_id)
          .find((v) => /^[\w-]{11}$/.test(v ?? "")),
        games: (e.games ?? []).flatMap((id) => byId.get(id) ?? []).slice(0, 16),
      }))
      .filter((e) => e.games.length);
    return {
      games: list[0]?.games ?? [],
      events: list,
      asOf: new Date().toISOString(),
    };
  }

  // paged: value holds the whole ordered list; otherwise it is this page
  // (with one look-ahead row).
  function view(
    s: Shelf,
    page: number,
    value: Ranked | undefined,
    state: ShelfState,
    paged: boolean,
  ): ShelfView {
    const all = value?.games ?? [];
    const from = paged ? page * PAGE : 0;
    const games = all.slice(from, from + PAGE);
    const hasMore = all.length > from + PAGE;
    const v: ShelfView = {
      id: s.id,
      title: s.title,
      description: s.description,
      family: s.family,
      variant: s.variant,
      ...(s.dated ? { dated: true } : {}),
      ...(s.unowned ? { unowned: true } : {}),
      state:
        state !== "fresh" && state !== "stale"
          ? state
          : page === 0 && games.length < s.minimum
            ? "empty"
            : state,
      games,
      page,
      hasMore: state === "fresh" || state === "stale" ? hasMore : false,
      asOf: value?.asOf,
    };
    const ev = (value as { events?: EventView[] } | undefined)?.events;
    if (ev) v.events = ev;
    return v;
  }

  // Several shelves at once: narrowing pre-queries in one batch, then every
  // shelf query in batches of ten. Each shelf keeps its own state.
  async function fill(list: Shelf[], page: number): Promise<ShelfView[]> {
    const t = await taxonomy();
    const ctx = { now: now(), t };
    const out = new Map<string, ShelfView>();
    const pending: {
      s: Shelf;
      plan: Extract<ShelfPlan, { kind: "query" }>;
      key: string;
      stale?: Ranked;
    }[] = [];
    await Promise.all(
      list.map(async (s) => {
        const plan = s.plan(ctx);
        if (!plan)
          return out.set(s.id, view(s, page, undefined, "inactive", false));
        if (plan.kind === "signals")
          return deps
            .signals()
            .then((d) =>
              out.set(
                s.id,
                view(
                  s,
                  page,
                  { games: d.trending, asOf: d.asOf },
                  "fresh",
                  true,
                ),
              ),
            )
            .catch(() =>
              out.set(s.id, view(s, page, undefined, "unavailable", false)),
            );
        if (plan.kind === "events")
          return cached("shelf:events", s.ttl, events)
            .then(({ value, state }) =>
              out.set(s.id, view(s, page, value, state, false)),
            )
            .catch(() =>
              out.set(s.id, view(s, page, undefined, "unavailable", false)),
            );
        const key = keyOf(s, plan, page);
        const { fresh, stale } = await lookup(key);
        if (fresh) out.set(s.id, view(s, page, fresh, "fresh", !!plan.rank));
        else pending.push({ s, plan, key, stale });
      }),
    );
    if (pending.length) {
      let narrowed = new Map<string, unknown[]>();
      const narrows = pending.filter((p) => p.plan.narrow);
      try {
        if (narrows.length)
          narrowed = await multi(
            narrows.map(
              (p) =>
                `query ${p.plan.narrow!.endpoint} "${p.s.id}" { ${p.plan.narrow!.body} };`,
            ),
          );
      } catch {
        // Narrowed shelves fall back below; the others still load.
      }
      const ready = pending.filter(
        (p) => !p.plan.narrow || narrowed.has(p.s.id),
      );
      let results = new Map<string, unknown[]>();
      try {
        results = await multi(
          ready.map(
            (p) =>
              `query games "${p.s.id}" { ${shelfQuery(p.s, p.plan, page, p.plan.narrow ? ids(narrowed.get(p.s.id)!) : undefined)} };`,
          ),
        );
      } catch {
        // Every pending shelf falls back to a stale copy or "unavailable".
      }
      for (const p of pending) {
        const rows = results.get(p.s.id);
        if (!rows) {
          out.set(
            p.s.id,
            p.stale
              ? view(p.s, page, p.stale, "stale", !!p.plan.rank)
              : view(p.s, page, undefined, "unavailable", false),
          );
          continue;
        }
        const games = finish(deps.map(rows), p.plan);
        const value = { games, asOf: new Date().toISOString() };
        remember(p.key, value, p.s.ttl);
        // A plain page came with one extra row to tell whether more exist.
        out.set(p.s.id, view(p.s, page, value, "fresh", !!p.plan.rank));
      }
    }
    return list.map((s) => out.get(s.id)!);
  }

  // Candidate pools for personal shelves. Only the public seed arrives
  // here; nothing is cached across requests or written to the shared store.
  async function personal(seed: Seed) {
    const t = await taxonomy();
    const n = now();
    const main = eligibility("main", t) + " & cover != null";
    const light = deps.profiles.light;
    const list = (v: number[]) => v.join(",");
    let series: number[] = [];
    if (seed.liked.length) {
      const rows = z
        .array(z.object({ collections: z.array(z.number()).optional() }))
        .safeParse(
          await deps.post(
            "games",
            `fields collections; where id = (${list(seed.liked)}); limit ${seed.liked.length};`,
          ),
        );
      series = [
        ...new Set(
          rows.success ? rows.data.flatMap((r) => r.collections ?? []) : [],
        ),
      ].slice(0, 20);
    }
    const genres = idsByName(t, "genres", seed.genres);
    const themes = idsByName(t, "themes", seed.themes);
    const q: string[] = [];
    const add = (name: string, where: string, sort: string, limit: number) =>
      q.push(
        `query games "${name}" { fields ${light}; where ${main} & ${where}; sort ${sort}; limit ${limit}; };`,
      );
    const near = [
      seed.similar.length ? `id = (${list(seed.similar)})` : "",
      genres.length ? `genres = (${list(genres)})` : "",
      themes.length ? `themes = (${list(themes)})` : "",
    ].filter(Boolean);
    if (near.length)
      add(
        "forYou",
        `(${near.join(" | ")}) & total_rating_count >= 15 & first_release_date <= ${n}`,
        "total_rating_count desc",
        300,
      );
    if (series.length)
      add(
        "series",
        `collections = (${list(series)})`,
        "first_release_date asc",
        120,
      );
    if (seed.platforms.length)
      add(
        "platforms",
        `platforms = (${list(seed.platforms)}) & total_rating_count >= 60`,
        "total_rating_count desc",
        200,
      );
    if (genres.length)
      add(
        "unexplored",
        `genres != (${list(genres)}) & total_rating >= 80 & total_rating_count >= 150`,
        "total_rating_count desc",
        120,
      );
    if (seed.physical.length)
      add(
        "fit",
        `platforms = (${list(seed.physical)}) & first_release_date < ${n - 2 * 365 * 86400} & total_rating >= 75 & total_rating_count >= 30`,
        "total_rating_count desc",
        150,
      );
    const got = q.length ? await multi(q) : new Map<string, unknown[]>();
    const pool = (k: string) => deps.map(got.get(k) ?? []);
    return {
      forYou: pool("forYou"),
      series: pool("series"),
      platforms: pool("platforms"),
      unexplored: pool("unexplored"),
      fit: pool("fit"),
    };
  }

  return {
    taxonomy,
    personal,
    // A tier, or an explicit list of registry ids (the home composition).
    async feed(tier: 1 | 2 | 3, ids?: string[]): Promise<Feed> {
      const list = ids
        ? ids.flatMap((id) => shelfById.get(id) ?? [])
        : shelves.filter((s) => s.tier === tier);
      const views = await fill(list, 0);
      return {
        version: 2,
        generatedAt: new Date().toISOString(),
        tier,
        shelves: views,
        partial: views.some(
          (v) => v.state === "unavailable" || v.state === "stale",
        ),
      };
    },
    async shelf(id: string, page: number): Promise<ShelfView | null> {
      const s = shelfById.get(id);
      if (!s) return null;
      return (await fill([s], page))[0];
    },
    async catalog(f: Filter, page: number): Promise<CatalogPage> {
      const t = await taxonomy();
      const plan = catalogPlan(f, t, now());
      const key = `catalog:${writeFilter(f)}:${page}`;
      const size = 24;
      const { value } = await cached(key, 3600, async () => {
        let only: number[] | undefined;
        if (plan.narrow) {
          const { value: n } = await cached(
            `narrow:${plan.narrow.body}`,
            86400,
            async () =>
              ({
                games: [],
                asOf: new Date().toISOString(),
                ids: ids(
                  await deps.post(
                    plan.narrow!.endpoint as Endpoint,
                    plan.narrow!.body,
                  ),
                ),
              }) as Ranked,
          );
          only = (n as Ranked & { ids: number[] }).ids;
        }
        // Shortest first keeps the order of the time-to-beat list itself.
        if (only && f.sort === "shortest") {
          const slice = only.slice(page * size, page * size + size);
          const rows = slice.length
            ? deps.map(
                await deps.post(
                  "games",
                  `fields ${deps.profiles.light}; where ${plan.where} & id = (${slice.join(",")}); limit ${size};`,
                ),
              )
            : [];
          const order = new Map(slice.map((id, i) => [id, i]));
          rows.sort((a, b) => order.get(a.igdbId!)! - order.get(b.igdbId!)!);
          return {
            games: rows,
            asOf: new Date().toISOString(),
            more: only.length > (page + 1) * size,
          } as Ranked;
        }
        const where =
          plan.where + (only ? ` & id = (${only.join(",") || 0})` : "");
        const rows = deps.map(
          await deps.post(
            "games",
            `fields ${deps.profiles.light}; where ${where}; sort ${plan.sort}; limit ${size + 1}; offset ${page * size};`,
          ),
        );
        return {
          games: canonical(rows),
          asOf: new Date().toISOString(),
          more: rows.length > size,
        } as Ranked;
      });
      const v = value as Ranked & { more?: boolean };
      return {
        games: v.games.slice(0, size),
        page,
        hasMore: !!v.more,
        asOf: v.asOf,
        ...(plan.narrow
          ? {
              scope:
                plan.narrow.endpoint === "language_supports"
                  ? "Türkçe dil filtresi IGDB'deki dil kayıtlarının ilk 500 oyununa uygulanır."
                  : "Süre filtresi IGDB'de oyuncu süresi kaydı olan ilk 500 oyuna uygulanır.",
            }
          : {}),
      };
    },
  };
}
export type Engine = ReturnType<typeof createEngine>;
export function assertAvailable(views: ShelfView[]) {
  if (views.every((v) => v.state === "unavailable" || v.state === "inactive"))
    throw new ServiceError(
      "IGDB_UNAVAILABLE",
      502,
      "Keşfet rafları alınamadı.",
    );
}
