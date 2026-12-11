import { z } from "zod";
import { sgdbImageSchema } from "./model";
import { ServiceError } from "./service-errors";
const candidateSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(250),
  release_date: z.number().optional().nullable(),
  verified: z.boolean().optional(),
});
export type ArtworkCandidate = z.infer<typeof candidateSchema>;
const imageSchema = z.object({
  id: z.number().int().positive(),
  url: sgdbImageSchema,
  thumb: sgdbImageSchema.optional(),
  width: z.number().positive(),
  height: z.number().positive(),
  score: z.number().default(0),
  nsfw: z.boolean().optional(),
  humor: z.boolean().optional(),
  epilepsy: z.boolean().optional(),
  style: z.string().optional(),
});
export type ArtworkImage = z.infer<typeof imageSchema>;
export const artKinds = ["hero", "logo", "cover", "landscape", "icon"] as const;
export type ArtKind = (typeof artKinds)[number];
export const normalizeTitle = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
export function exactMatch(
  candidates: ArtworkCandidate[],
  title: string,
  year: number | null,
) {
  const exact = candidates.filter(
    (g) =>
      normalizeTitle(g.name) === normalizeTitle(title) &&
      g.release_date &&
      year &&
      new Date(g.release_date * 1000).getUTCFullYear() === year,
  );
  return exact.length === 1 ? exact[0] : null;
}
export function createSteamGridClient(key: string, send: typeof fetch = fetch) {
  const cache = new Map<string, { until: number; data: unknown }>();
  let tail = Promise.resolve();
  async function request(path: string) {
    if (!key)
      throw new ServiceError(
        "STEAMGRIDDB_NOT_CONFIGURED",
        503,
        "SteamGridDB anahtarı tanımlı değil.",
      );
    const hit = cache.get(path);
    if (hit && hit.until > Date.now()) return hit.data;
    const task = tail
      .catch(() => {})
      .then(async () => {
        let res: Response;
        try {
          res = await send("https://www.steamgriddb.com/api/v2" + path, {
            headers: { Authorization: "Bearer " + key },
            redirect: "error",
            signal: AbortSignal.timeout(12000),
            cache: "no-store",
          });
        } catch {
          throw new ServiceError(
            "STEAMGRIDDB_UNAVAILABLE",
            502,
            "SteamGridDB bağlantısı başarısız.",
          );
        }
        if (!res.ok)
          throw new ServiceError(
            res.status === 429
              ? "RATE_LIMITED"
              : res.status === 401 || res.status === 403
                ? "STEAMGRIDDB_AUTH_FAILED"
                : "STEAMGRIDDB_UNAVAILABLE",
            res.status === 429 ? 429 : 502,
            res.status === 429
              ? "SteamGridDB hız sınırı."
              : "SteamGridDB sorgusu başarısız.",
          );
        const data = await res.json();
        if (data.success !== true)
          throw new ServiceError(
            "STEAMGRIDDB_UNAVAILABLE",
            502,
            "SteamGridDB yanıtı doğrulanamadı.",
          );
        if (cache.size >= 100) cache.delete(cache.keys().next().value!);
        cache.set(path, { until: Date.now() + 3600000, data: data.data });
        return data.data;
      });
    tail = task.then(
      () => new Promise<void>((r) => setTimeout(r, 200)),
      () => {},
    );
    return task;
  }
  const unwrap = (data: unknown) => (Array.isArray(data) ? data : []);
  return {
    async search(title: string) {
      return unwrap(
        await request(
          "/search/autocomplete/" +
            encodeURIComponent(title.trim().slice(0, 150)),
        ),
      )
        .flatMap((raw) => {
          const c = candidateSchema.safeParse(raw);
          return c.success ? [c.data] : [];
        })
        .slice(0, 20);
    },
    async steam(appId: number) {
      if (!Number.isSafeInteger(appId) || appId <= 0) return null;
      return candidateSchema.parse(await request("/games/steam/" + appId));
    },
    async artwork(id: number, kind: ArtKind) {
      if (!Number.isSafeInteger(id) || id <= 0 || !artKinds.includes(kind))
        throw new Error("Invalid artwork query");
      const endpoint =
        kind === "hero"
          ? "heroes"
          : kind === "logo"
            ? "logos"
            : kind === "icon"
              ? "icons"
              : "grids";
      const data = unwrap(
        await request(
          `/${endpoint}/game/${id}?types=static&nsfw=false&humor=false&epilepsy=false`,
        ),
      );
      return data
        .flatMap((raw) => {
          const a = imageSchema.safeParse(raw);
          return a.success &&
            a.data.nsfw !== true &&
            a.data.humor !== true &&
            a.data.epilepsy !== true
            ? [a.data]
            : [];
        })
        .filter((a) =>
          kind === "cover"
            ? a.height > a.width
            : kind === "landscape"
              ? a.width > a.height
              : true,
        )
        .sort(
          (a, b) =>
            Number(b.style === "official") - Number(a.style === "official") ||
            b.score - a.score,
        )
        .slice(0, 24);
    },
  };
}
