import "server-only";
import { Game } from "./model";
let token: { value: string; expires: number } | null = null;
let pending: Promise<string> | null = null;
async function accessToken() {
  if (token && token.expires > Date.now()) return token.value;
  if (pending) return pending;
  pending = (async () => {
    const res = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: process.env.IGDB_CLIENT_ID!,
        client_secret: process.env.IGDB_CLIENT_SECRET!,
        grant_type: "client_credentials",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error("Twitch authentication failed");
    const data = await res.json();
    token = {
      value: data.access_token,
      expires: Date.now() + (data.expires_in - 60) * 1000,
    };
    return token.value;
  })();
  try {
    return await pending;
  } finally {
    pending = null;
  }
}
type RawGame = {
  id: number;
  name: string;
  first_release_date?: number;
  summary?: string;
  cover?: { image_id: string };
  artworks?: { image_id: string }[];
  screenshots?: { image_id: string }[];
  genres?: { name: string }[];
  platforms?: { name: string }[];
  involved_companies?: { developer: boolean; company: { name: string } }[];
  videos?: { video_id: string }[];
};
const image = (id: string | undefined, size: string) =>
  id ? `https://images.igdb.com/igdb/image/upload/${size}/${id}.jpg` : "";
export async function fetchGames(query: string): Promise<Game[]> {
  const safe = query.replace(/[^\p{L}\p{N}\s:.'’\-]/gu, " ").slice(0, 80);
  const body = `fields name,summary,first_release_date,cover.image_id,artworks.image_id,screenshots.image_id,genres.name,platforms.name,involved_companies.developer,involved_companies.company.name,videos.video_id; ${safe ? `search "${safe}";` : "sort total_rating_count desc; where cover != null;"} limit 24;`;
  let res = await fetch("https://api.igdb.com/v4/games", {
    method: "POST",
    headers: {
      "Client-ID": process.env.IGDB_CLIENT_ID!,
      Authorization: `Bearer ${await accessToken()}`,
      "Content-Type": "text/plain",
    },
    body,
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(12000),
  });
  if (res.status === 401) {
    token = null;
    res = await fetch("https://api.igdb.com/v4/games", {
      method: "POST",
      headers: {
        "Client-ID": process.env.IGDB_CLIENT_ID!,
        Authorization: `Bearer ${await accessToken()}`,
        "Content-Type": "text/plain",
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
  }
  if (!res.ok) throw new Error(`IGDB ${res.status}`);
  const data: RawGame[] = await res.json();
  return data.map((g) => ({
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
      g.artworks?.[0]?.image_id ||
        g.screenshots?.[0]?.image_id ||
        g.cover?.image_id,
      "t_1080p",
    ),
    color: "#90bcd9",
    developer:
      g.involved_companies?.find((c) => c.developer)?.company.name ||
      "Geliştirici belirtilmedi",
    screenshots:
      g.screenshots
        ?.slice(0, 6)
        .map((s) => image(s.image_id, "t_screenshot_big")) || [],
    ...(g.videos?.[0]?.video_id && /^[\w-]{11}$/.test(g.videos[0].video_id)
      ? { videoId: g.videos[0].video_id }
      : {}),
  }));
}
