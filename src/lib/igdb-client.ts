import { createDiscovery } from "./discovery";
import { gameSchema, Game } from "./model";
import { ServiceError } from "./service-errors";
import { platformName } from "./catalog-data";
import { LogoAsset, validLogo } from "./brands";

type RawLogo = {
  image_id?: string;
  width?: number;
  height?: number;
  alpha_channel?: boolean;
};
type Named = {
  id?: number;
  name: string;
  logo?: RawLogo;
  abbreviation?: string;
  alternative_name?: string;
};
type RawRelease = {
  date?: number;
  region?: number;
  platform?: Named;
  category?: number;
  // The newer name of `category` (date precision); either may be present.
  date_format?: number;
  y?: number;
  m?: number;
  human?: string;
  status?: Named;
  release_region?: { region: string };
};
type Version = {
  id: number;
  name: string;
  version_title?: string;
  version_parent?: number;
  platforms?: number[];
  game_type?: { type: string };
  cover?: { image_id: string };
};
export function readLogo(l?: RawLogo): LogoAsset | undefined {
  const logo = {
    imageId: l?.image_id ?? "",
    width: l?.width ?? 0,
    height: l?.height ?? 0,
    alpha: !!l?.alpha_channel,
  };
  return validLogo(logo) ? logo : undefined;
}
const iso = (stamp?: number) =>
  stamp != null && Number.isFinite(stamp)
    ? new Date(stamp * 1000).toISOString().slice(0, 10)
    : null;
function release(r: RawRelease) {
  const year =
      r.y ?? (r.date ? new Date(r.date * 1000).getUTCFullYear() : null),
    c = r.date_format ?? r.category;
  const date = c === 0 ? iso(r.date) : null;
  const label =
    date ??
    (year && c != null && c >= 3 && c <= 6
      ? year + " · " + (c - 2) + ". çeyrek"
      : year && c === 1 && r.m
        ? year + "-" + String(r.m).padStart(2, "0")
        : c === 7
          ? "Tarih belirsiz"
          : year
            ? String(year)
            : r.human);
  return {
    date,
    label,
    platform: platformName(r.platform?.name ?? "Belirtilmedi"),
    platformId: r.platform?.id,
    region: r.region,
    territory: r.release_region?.region,
    precision: c,
    status: r.status?.name,
  };
}

export type RawGame = {
  id: number;
  name: string;
  first_release_date?: number;
  summary?: string;
  cover?: { image_id: string };
  artworks?: { image_id: string; width?: number; height?: number }[];
  screenshots?: { image_id: string }[];
  genres?: Named[];
  platforms?: Named[];
  themes?: Named[];
  game_modes?: Named[];
  alternative_names?: Named[];
  franchises?: Named[];
  involved_companies?: {
    developer?: boolean;
    publisher?: boolean;
    company: Named;
  }[];
  videos?: { video_id: string }[];
  rating?: number;
  rating_count?: number;
  release_dates?: RawRelease[];
  updated_at?: number;
  checksum?: string;
  storyline?: string;
  game_engines?: Named[];
  player_perspectives?: Named[];
  collections?: Named[];
  languages?: Named[];
  language_supports?: { language?: Named; language_support_type?: Named }[];
  age_ratings?: {
    organization?: Named;
    rating_category?: { rating?: string };
  }[];
  aggregated_rating?: number;
  aggregated_rating_count?: number;
  total_rating?: number;
  total_rating_count?: number;
  websites?: { url?: string }[];
  ports?: Named[];
  standalone_expansions?: Named[];
  game_type?: { type: string };
  version_title?: string;
  similar_games?: Named[];
  dlcs?: Named[];
  expansions?: Named[];
  remakes?: Named[];
  remasters?: Named[];
  parent_game?: Named;
  version_parent?: Named;
  external_games?: { uid?: string; external_game_source?: { name?: string } }[];
};
const image = (id: string | undefined, size: string) =>
  id && /^[a-zA-Z0-9_]+$/.test(id)
    ? `https://images.igdb.com/igdb/image/upload/${size}/${id}.jpg`
    : "";
export function mapGame(
  g: RawGame,
  profile: "summary" | "detail" = "detail",
): Game {
  const releases = (g.release_dates ?? []).map(release);
  const initial = g.release_dates?.find(
    (r) => r.date != null && r.date === g.first_release_date,
  );
  const first = initial ? release(initial) : undefined;
  const platforms = new Map<
    string,
    NonNullable<Game["platformInfo"]>[number]
  >();
  for (const p of [
    ...(g.platforms ?? []),
    ...(g.release_dates ?? []).map((r) => r.platform),
  ]) {
    if (!p?.name) continue;
    const name = platformName(p.name),
      key = p.id ? String(p.id) : name;
    const before = platforms.get(key);
    platforms.set(key, {
      id: p.id,
      name,
      aliases: [
        ...new Set(
          [
            ...(before?.aliases ?? []),
            p.name,
            p.abbreviation,
            p.alternative_name,
          ].filter((v): v is string => !!v),
        ),
      ],
      retired: name === "Stadia" || name === "OnLive",
    });
  }
  const genres = (g.genres ?? []).map((a) => a.name);
  const relations: NonNullable<Game["relations"]> = [];
  for (const [field, type] of [
    ["similar_games", "similar"],
    ["dlcs", "dlc"],
    ["expansions", "expansion"],
    ["remakes", "remake"],
    ["remasters", "remaster"],
    ["ports", "port"],
    ["standalone_expansions", "standalone"],
  ] as const)
    for (const related of g[field] ?? [])
      if (related.id && related.name)
        relations.push({ id: related.id, title: related.name, type });
  for (const [field, type] of [
    ["parent_game", "parent"],
    ["version_parent", "edition"],
  ] as const) {
    const r = g[field];
    if (r?.id && r.name) relations.push({ id: r.id, title: r.name, type });
  }
  const steamIds = [
    ...new Set(
      (g.external_games ?? [])
        .filter(
          (e) =>
            e.external_game_source?.name?.toLowerCase() === "steam" &&
            /^\d+$/.test(e.uid ?? ""),
        )
        .map((e) => Number(e.uid))
        .filter((x) => Number.isSafeInteger(x) && x > 0),
    ),
  ];
  return gameSchema.parse({
    steamAppId: steamIds.length === 1 ? steamIds[0] : undefined,
    id: `igdb-${g.id}`,
    igdbId: g.id,
    title: g.name,
    year: g.first_release_date
      ? new Date(g.first_release_date * 1000).getUTCFullYear()
      : null,
    summary: g.summary || "Bu oyun için henüz açıklama yok.",
    profile,
    sourceUpdatedAt: g.updated_at,
    releaseEpoch: g.first_release_date,
    checksum: g.checksum,
    genres,
    genre: genres.join(" • ") || "Oyun",
    platforms: [...new Set([...platforms.values()].map((p) => p.name))],
    platformInfo: [...platforms.values()],
    gameType: g.game_type?.type,
    versionTitle: g.version_title,
    versionParent: g.version_parent?.id,
    storyline: g.storyline,
    engines: g.game_engines?.map((n) => n.name),
    collections: g.collections?.map((n) => n.name),
    perspectives: g.player_perspectives?.map((n) => n.name),
    languages: g.language_supports?.flatMap((l) =>
      l.language?.name && l.language_support_type?.name
        ? [{ language: l.language.name, type: l.language_support_type.name }]
        : [],
    ),
    ages: g.age_ratings?.flatMap((a) =>
      a.organization?.name && a.rating_category?.rating
        ? [
            {
              organization: a.organization.name,
              rating: a.rating_category.rating,
            },
          ]
        : [],
    ),
    criticRating: g.aggregated_rating,
    criticCount: g.aggregated_rating_count,
    totalRating: g.total_rating,
    totalCount: g.total_rating_count,
    websites: g.websites?.flatMap((w) =>
      w.url?.startsWith("https://") && URL.canParse(w.url) ? [w.url] : [],
    ),
    artworks: g.artworks
      ?.flatMap((a) => image(a.image_id, "t_1080p") || [])
      .slice(0, 40),
    videos: g.videos?.flatMap((v) =>
      /^[\w-]{11}$/.test(v.video_id) ? [v.video_id] : [],
    ),
    cover: image(g.cover?.image_id, "t_cover_big"),
    hero: image(
      g.artworks
        ?.filter((a) => !a.width || !a.height || a.width / a.height >= 1.42)
        .sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.image_id ||
        g.screenshots?.[0]?.image_id ||
        g.cover?.image_id,
      "t_1080p",
    ),
    color: "#90bcd9",
    developer:
      g.involved_companies
        ?.filter((c) => c.developer)
        .map((c) => c.company.name)
        .join(", ")
        .slice(0, 150) || "Geliştirici belirtilmedi",
    companies: (() => {
      const out = new Map<
        string,
        {
          id?: number;
          name: string;
          roles: ("developer" | "publisher")[];
          logo?: LogoAsset;
        }
      >();
      for (const c of g.involved_companies ?? []) {
        if (!c.company?.name) continue;
        const key = c.company.id ? String(c.company.id) : c.company.name,
          item = out.get(key) ?? {
            id: c.company.id,
            name: c.company.name.slice(0, 300),
            roles: [],
            logo: readLogo(c.company.logo),
          };
        if (c.developer && !item.roles.includes("developer"))
          item.roles.push("developer");
        if (c.publisher && !item.roles.includes("publisher"))
          item.roles.push("publisher");
        if (item.roles.length) out.set(key, item);
      }
      return out.size ? [...out.values()].slice(0, 40) : undefined;
    })(),
    publisher:
      g.involved_companies
        ?.filter((c) => c.publisher)
        .map((c) => c.company.name)
        .join(", ")
        .slice(0, 300) || "",
    screenshots:
      g.screenshots
        ?.slice(0, 12)
        .map((s) => image(s.image_id, "t_screenshot_big")) || [],
    ...(g.videos?.[0]?.video_id && /^[\w-]{11}$/.test(g.videos[0].video_id)
      ? { videoId: g.videos[0].video_id }
      : {}),
    source: "igdb",
    fetchedAt: new Date().toISOString(),
    alternativeNames: g.alternative_names?.map((n) => n.name) || [],
    themes: g.themes?.map((n) => n.name) || [],
    modes: g.game_modes?.map((n) => n.name) || [],
    franchises: g.franchises?.map((n) => n.name) || [],
    releaseDate: first?.date ?? null,
    releaseLabel: first?.label,
    rating: typeof g.rating === "number" ? g.rating : null,
    ratingCount: g.rating_count,
    releases,
    relations,
  });
}
export type Endpoint =
  | "games"
  | "multiquery"
  | "platforms"
  | "events"
  | "language_supports"
  | "game_time_to_beats";
export function createIgdbClient(config: {
  id: string;
  secret: string;
  fetcher?: typeof fetch;
}) {
  const send = config.fetcher ?? fetch;
  let token: { value: string; expires: number } | null = null;
  let pending: Promise<string> | null = null;
  const cache = new Map<string, { until: number; games: Game[] }>();
  async function accessToken() {
    if (token && token.expires > Date.now()) return token.value;
    if (pending) return pending;
    pending = (async () => {
      const r = await send("https://id.twitch.tv/oauth2/token", {
        method: "POST",
        body: new URLSearchParams({
          client_id: config.id,
          client_secret: config.secret,
          grant_type: "client_credentials",
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (!r.ok)
        throw new ServiceError(
          "IGDB_AUTH_FAILED",
          502,
          "Oyun kataloğuna erişim doğrulanamadı.",
        );
      const data = await r.json();
      if (
        typeof data.access_token !== "string" ||
        !Number.isFinite(data.expires_in)
      )
        throw new ServiceError(
          "IGDB_AUTH_FAILED",
          502,
          "Twitch token yanıtı geçersiz.",
        );
      token = {
        value: data.access_token,
        expires: Date.now() + Math.max(0, data.expires_in - 60) * 1000,
      };
      return token.value;
    })();
    try {
      return await pending;
    } finally {
      pending = null;
    }
  }
  const legacyFields =
    "name,summary,first_release_date,cover.image_id,artworks.image_id,artworks.width,artworks.height,screenshots.image_id,genres.name,platforms.name,involved_companies.developer,involved_companies.publisher,involved_companies.company.name,videos.video_id,alternative_names.name,themes.name,game_modes.name,franchises.name,rating,rating_count,release_dates.date,release_dates.region,release_dates.platform.name,similar_games.name,dlcs.name,expansions.name,remakes.name,remasters.name,parent_game.name,version_parent.name,external_games.uid,external_games.external_game_source.name";
  const fields =
    "name,first_release_date,updated_at,checksum,cover.image_id,genres.name,platforms.name,rating,rating_count,version_title,version_parent.name,game_type.type";
  const showcase =
    fields +
    ",summary,artworks.image_id,artworks.width,artworks.height,screenshots.image_id,external_games.uid,external_games.external_game_source.name";
  const full =
    legacyFields +
    ",updated_at,checksum,platforms.abbreviation,platforms.alternative_name,release_dates.category,release_dates.y,release_dates.m,release_dates.human,release_dates.status.name,release_dates.release_region.region,game_type.type,version_title,storyline,aggregated_rating,aggregated_rating_count,total_rating,total_rating_count,language_supports.language.name,language_supports.language_support_type.name,game_engines.name,player_perspectives.name,collections.name,age_ratings.organization.name,age_ratings.rating_category.rating,websites.url,involved_companies.company.logo.image_id,involved_companies.company.logo.width,involved_companies.company.logo.height,involved_companies.company.logo.alpha_channel,ports.name,standalone_expansions.name";
  let next = 0,
    active = 0;
  const pendingRows = new Map<string, Promise<Game[]>>();
  const details = new Map<number, Promise<Game | null>>();
  async function slot() {
    while (active >= 8 || Date.now() < next)
      await new Promise((r) => setTimeout(r, Math.max(30, next - Date.now())));
    next = Date.now() + 260;
    active++;
  }
  async function post(endpoint: Endpoint, body: string): Promise<unknown[]> {
    if (!config.id || !config.secret)
      throw new ServiceError(
        "IGDB_NOT_CONFIGURED",
        503,
        "Oyun kataloğu yapılandırılmadı.",
      );

    let response: Response | undefined;
    for (let attempt = 0; attempt < 2; attempt++) {
      const tokenValue = await accessToken();
      await slot();
      try {
        response = await send("https://api.igdb.com/v4/" + endpoint, {
          method: "POST",
          headers: {
            "Client-ID": config.id,
            Authorization: `Bearer ${tokenValue}`,
            "Content-Type": "text/plain",
          },
          body,
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
        });
      } finally {
        active--;
      }
      if (response.status === 401 && attempt === 0) {
        token = null;
        continue;
      }
      if (
        (response.status === 429 || response.status >= 500) &&
        attempt === 0
      ) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      break;
    }
    if (!response?.ok)
      throw new ServiceError(
        response?.status === 429
          ? "RATE_LIMITED"
          : response?.status === 401
            ? "IGDB_AUTH_FAILED"
            : "IGDB_UNAVAILABLE",
        response?.status === 429 ? 429 : 502,
        response?.status === 429
          ? "Çok fazla arama yaptın. Biraz sonra tekrar dene."
          : "Katalog sorgusu başarısız.",
      );
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("Invalid catalog response");
    return data;
  }
  function mapRows(data: unknown[], profile: "summary" | "detail" = "summary") {
    return data.flatMap((g) => {
      try {
        return [mapGame(g as RawGame, profile)];
      } catch {
        return [];
      }
    });
  }
  function request(
    body: string,
    refresh = false,
    profile: "summary" | "detail" = "summary",
  ) {
    const inflight = pendingRows.get(body);
    if (inflight) return inflight;
    const task = load(body, refresh, profile).finally(() =>
      pendingRows.delete(body),
    );
    pendingRows.set(body, task);
    return task;
  }
  async function load(
    body: string,
    refresh: boolean,
    profile: "summary" | "detail",
  ) {
    const found = cache.get(body);
    if (!refresh && found && found.until > Date.now()) return found.games;
    const data = await post("games", body),
      games = mapRows(data, profile);
    if (data.length && !games.length)
      throw new ServiceError(
        "IGDB_UNAVAILABLE",
        502,
        "Katalog yanıtı doğrulanamadı.",
      );
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    cache.set(body, { until: Date.now() + 3600000, games });
    return games;
  }
  const discover = createDiscovery(post, showcase, mapRows);
  async function detail(id: number, refresh: boolean) {
    const key = "detail:" + id,
      hit = cache.get(key);
    if (!refresh && hit && hit.until > Date.now()) return hit.games[0];
    const query = (list: string) =>
      `fields ${list}; where id = ${id}; limit 1;`;
    const missing: NonNullable<Game["missingServices"]> = [];
    let game: Game | undefined;
    try {
      game = (await request(query(full), refresh, "detail")).find(
        (g) => g.igdbId === id,
      );
    } catch (e) {
      if (e instanceof ServiceError && e.code !== "IGDB_UNAVAILABLE") throw e;
      game = (await request(query(showcase), refresh)).find(
        (g) => g.igdbId === id,
      );
      missing.push("details");
    }
    if (!game) return null;
    const base = game.versionParent ?? id;
    const groups: unknown[] = await post(
      "multiquery",
      `query game_time_to_beats "time" { fields game_id,hastily,normally,completely,count,updated_at; where game_id = ${id}; limit 1; };
 query game_versions "versions" { fields game,games.name,games.version_title,games.version_parent,games.game_type.type,games.platforms,games.cover.image_id; where game = ${base}; limit 10; };
 query games "children" { fields name,version_parent,version_title,game_type.type,platforms,cover.image_id; where version_parent = ${base}; limit 100; };`,
    ).catch(() => []);
    const group = (key: string) =>
      groups.find(
        (x): x is { name: string; result: unknown[] } =>
          !!x &&
          typeof x === "object" &&
          "name" in x &&
          x.name === key &&
          "result" in x &&
          Array.isArray(x.result),
      )?.result;
    const times = group("time"),
      versions = group("versions");
    const time = times?.find((t) => (t as { game_id: number })?.game_id === id);
    const parsed = gameSchema.shape.playTime.safeParse(time);
    if (!times || !parsed.success || (times.length && !time))
      missing.push("playTime");
    const editions = new Map<number, NonNullable<Game["editions"]>[number]>();
    if (!versions) missing.push("editions");
    const children = group("children");
    for (const raw of [
      ...(versions ?? []),
      { game: base, games: children ?? [] },
    ]) {
      const v = raw as { game: number; games?: Version[] };
      if (v?.game !== base || !Array.isArray(v.games)) continue;
      for (const e of v.games) {
        if (
          !e ||
          e.version_parent !== base ||
          e.id === base ||
          !(e.version_title || e.name) ||
          !Array.isArray(e.platforms) ||
          !e.platforms.length ||
          /remake|remaster|expansion|standalone|port|dlc/i.test(
            e.game_type?.type ?? "",
          )
        )
          continue;
        const candidate = gameSchema.shape.editions.unwrap().element.safeParse({
          id: e.id,
          title: e.version_title || e.name,
          platforms: e.platforms,
          cover: image(e.cover?.image_id, "t_cover_big") || undefined,
        });
        if (candidate.success) editions.set(e.id, candidate.data);
      }
    }
    const out = gameSchema.parse({
      ...game,
      playTime: parsed.data,
      editions: [...editions.values()],
      missingServices: missing,
    });
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    cache.set(key, {
      until: Date.now() + (missing.length ? 60000 : 3600000),
      games: [out],
    });
    return out;
  }

  // Platform logos are shared by every game: one query for the whole
  // registry, kept for a week, never per detail.
  let logos: {
    key: string;
    until: number;
    data: Record<number, LogoAsset>;
  } | null = null;
  async function platformLogos(ids: number[]) {
    const clean = [...new Set(ids)]
      .filter((n) => Number.isSafeInteger(n) && n > 0)
      .sort((a, b) => a - b)
      .slice(0, 100);
    const key = clean.join(",");
    if (!key) return {};
    if (logos && logos.key === key && logos.until > Date.now())
      return logos.data;
    const rows = (await post(
      "platforms",
      `fields id,platform_logo.image_id,platform_logo.width,platform_logo.height,platform_logo.alpha_channel; where id = (${key}); limit 100;`,
    )) as { id?: number; platform_logo?: RawLogo }[];
    const data: Record<number, LogoAsset> = {};
    for (const r of rows) {
      const logo = readLogo(r.platform_logo);
      if (r.id && clean.includes(r.id) && logo) data[r.id] = logo;
    }
    logos = { key, until: Date.now() + 7 * 86400000, data };
    return data;
  }

  // Discovery cards: the light profile plus what ranking, taste matching
  // and diversity read. No summaries, screenshots or credits.
  const light =
    fields +
    ",total_rating,total_rating_count,aggregated_rating,aggregated_rating_count,themes.name,game_modes.name,player_perspectives.name,collections.name,franchises.name";
  const release =
    light +
    ",release_dates.date,release_dates.category,release_dates.date_format,release_dates.y,release_dates.m,release_dates.platform.name";
  return {
    discover,
    platformLogos,
    post,
    mapRows,
    profiles: {
      light,
      release,
      // Showcase cards also carry release precision for dated shelves.
      showcase: showcase + release.slice(fields.length),
    },
    search(query: string, page = 0) {
      const safe = query.replace(/[^\p{L}\p{N}\s:.'’\-]/gu, " ").slice(0, 80);
      if (!safe.trim())
        return discover().then((d) =>
          d.trending.length ? d.trending : d.recent,
        );
      return request(
        `fields ${fields}; search "${safe}"; limit 24; offset ${Math.min(9999, Math.max(0, Math.floor(page))) * 24};`,
      );
    },
    async game(id: number, refresh = false, light = false) {
      if (!Number.isSafeInteger(id) || id <= 0) throw Error("Invalid game id");
      if (light)
        return (
          (
            await request(
              `fields ${showcase}; where id = ${id}; limit 1;`,
              refresh,
            )
          )[0] ?? null
        );
      const current = details.get(id);
      if (current) return current;
      const task = detail(id, refresh).finally(() => details.delete(id));
      details.set(id, task);
      return task;
    },
  };
}
