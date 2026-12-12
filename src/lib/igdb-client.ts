import { createDiscovery } from "./discovery";
import { gameSchema, Game } from "./model";
import { ServiceError } from "./service-errors";
type Named = { id?: number; name: string };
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
  release_dates?: { date?: number; region?: number; platform?: Named }[];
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
const date = (epoch: number | undefined) =>
  epoch ? new Date(epoch * 1000).toISOString().slice(0, 10) : null;
export function mapGame(g: RawGame): Game {
  const relations: NonNullable<Game["relations"]> = [];
  for (const [field, type] of [
    ["similar_games", "similar"],
    ["dlcs", "dlc"],
    ["expansions", "expansion"],
    ["remakes", "remake"],
    ["remasters", "remaster"],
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
    genre:
      g.genres
        ?.map((x) => x.name)
        .slice(0, 2)
        .join(" • ") || "Oyun",
    platforms: g.platforms?.map((x) => x.name) || [],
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
    releaseDate: date(g.first_release_date),
    rating: typeof g.rating === "number" ? g.rating : null,
    ratingCount: g.rating_count ?? 0,
    releases:
      g.release_dates?.map((r) => ({
        platform: r.platform?.name || "Belirtilmedi",
        date: date(r.date),
        region: r.region,
      })) || [],
    relations,
  });
}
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
          "Twitch OAuth başarısız; IGDB uygulama bilgilerini kontrol et.",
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
  const fields =
    "name,summary,first_release_date,cover.image_id,artworks.image_id,artworks.width,artworks.height,screenshots.image_id,genres.name,platforms.name,involved_companies.developer,involved_companies.publisher,involved_companies.company.name,videos.video_id,alternative_names.name,themes.name,game_modes.name,franchises.name,rating,rating_count,release_dates.date,release_dates.region,release_dates.platform.name,similar_games.name,dlcs.name,expansions.name,remakes.name,remasters.name,parent_game.name,version_parent.name,external_games.uid,external_games.external_game_source.name";
  async function post(
    endpoint: "games" | "multiquery",
    body: string,
  ): Promise<unknown[]> {
    if (!config.id || !config.secret)
      throw new ServiceError(
        "IGDB_NOT_CONFIGURED",
        503,
        "IGDB anahtarları tanımlı değil.",
      );

    let response: Response | undefined;
    for (let attempt = 0; attempt < 2; attempt++) {
      response = await send("https://api.igdb.com/v4/" + endpoint, {
        method: "POST",
        headers: {
          "Client-ID": config.id,
          Authorization: `Bearer ${await accessToken()}`,
          "Content-Type": "text/plain",
        },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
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
          ? "IGDB hız sınırı; biraz sonra dene."
          : "IGDB katalog sorgusu başarısız.",
      );
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("Invalid catalog response");
    return data;
  }
  function mapRows(data: unknown[]) {
    return data.flatMap((g) => {
      try {
        return [mapGame(g as RawGame)];
      } catch {
        return [];
      }
    });
  }
  async function request(body: string, refresh = false) {
    const found = cache.get(body);
    if (!refresh && found && found.until > Date.now()) return found.games;
    const data = await post("games", body),
      games = mapRows(data);
    if (data.length && !games.length)
      throw new ServiceError(
        "IGDB_UNAVAILABLE",
        502,
        "IGDB yanıtı doğrulanamadı.",
      );
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    cache.set(body, { until: Date.now() + 3600000, games });
    return games;
  }
  const discover = createDiscovery(post, fields, mapRows);
  return {
    discover,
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
    async game(id: number, refresh = false) {
      if (!Number.isSafeInteger(id) || id <= 0)
        throw new Error("Invalid game id");
      return (
        (
          await request(`fields ${fields}; where id = ${id}; limit 1;`, refresh)
        )[0] ?? null
      );
    },
  };
}
