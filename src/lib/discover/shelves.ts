// Content Shelf Registry: every Discover shelf is declared here, once, with
// its purpose, selection, ordering, cache and presentation. A new themed
// shelf is a new entry, not a new component. Rules: docs/discovery/SHELVES.md.
import { Taxonomy, termId, termIds } from "./taxonomy";
import { eligibility } from "./query";

export type Rank = {
  by: "total" | "players" | "critics";
  m: number;
  c: number;
};
export type ShelfPlan =
  | { kind: "signals" }
  | { kind: "events" }
  | {
      kind: "query";
      where: string;
      sort: string;
      // Re-ranked by sample-weighted rating over a candidate pool.
      rank?: Rank;
      pool?: number;
      narrow?: { endpoint: string; body: string; field: string };
    };
export type Family = "live" | "editorial" | "history" | "event";
export type Variant = "rail" | "ranked" | "feature" | "event";
export type Shelf = {
  id: string;
  title: string;
  description: string;
  family: Family;
  variant: Variant;
  // Loading priority: 1 opens with the page, 2 near the fold, 3 on demand.
  tier: 1 | 2 | 3;
  // Seconds a page stays fresh; a stale page may still be shown, marked.
  ttl: number;
  initial: number;
  minimum: number;
  fields: "light" | "release" | "showcase";
  // How far a game may repeat across shelves on the home feed.
  repeat: "allow" | "limit";
  // Card shows the release date (upcoming and new releases).
  dated?: boolean;
  // Games already in the user's archive are left out on the client.
  unowned?: boolean;
  // Why the shelf is off when plan() returns null.
  needs?: string;
  plan(c: Ctx): ShelfPlan | null;
};
export type Ctx = { now: number; t?: Taxonomy };

const day = 86400,
  hour = 3600;
const utc = (y: number, m = 0, d = 1) => Math.floor(Date.UTC(y, m, d) / 1000);
const yearOf = (now: number) => new Date(now * 1000).getUTCFullYear();
const startOfDay = (now: number) => now - (now % day);
const endOfMonth = (now: number) => {
  const d = new Date(now * 1000);
  return utc(d.getUTCFullYear(), d.getUTCMonth() + 1) - 1;
};
const main = (c: Ctx) => eligibility("main", c.t) + " & cover != null";
const released = (c: Ctx) => `first_release_date <= ${c.now}`;
const between = (a: number, b: number) =>
  `first_release_date >= ${a} & first_release_date <= ${b}`;

function base(
  s: Omit<Shelf, "ttl" | "initial" | "minimum" | "fields" | "repeat"> &
    Partial<Shelf>,
): Shelf {
  return {
    ttl: 12 * hour,
    initial: 16,
    minimum: 6,
    // Editorial features can lead the hero, so they carry wide artwork.
    fields: s.variant === "feature" ? "showcase" : "light",
    repeat: "limit",
    ...s,
  };
}
// A ranked shelf: a pool of candidates with enough votes, re-ranked by
// sample-weighted rating so a handful of perfect scores cannot lead.
function best(
  c: Ctx,
  where: string,
  by: Rank["by"] = "total",
  m = 40,
  pool = 200,
): ShelfPlan {
  const count =
    by === "critics"
      ? "aggregated_rating_count"
      : by === "players"
        ? "rating_count"
        : "total_rating_count";
  return {
    kind: "query",
    where: `${main(c)} & ${released(c)} & ${where}`,
    sort: `${count} desc`,
    rank: { by, m, c: 70 },
    pool,
  };
}
function genre(c: Ctx, slugs: string[], where: string, m = 60) {
  const ids = termIds(c.t, "genres", slugs);
  return ids.length
    ? best(c, `genres = (${ids.join(",")}) & ${where}`, "total", m)
    : null;
}
function theme(c: Ctx, slugs: string[], where: string, m = 60) {
  const ids = termIds(c.t, "themes", slugs);
  return ids.length
    ? best(c, `themes = (${ids.join(",")}) & ${where}`, "total", m)
    : null;
}
function ttb(c: Ctx, lo: number, hi: number, m = 30): ShelfPlan {
  return {
    ...(best(c, "total_rating_count >= 10", "total", m, 300) as Extract<
      ShelfPlan,
      { kind: "query" }
    >),
    narrow: {
      endpoint: "game_time_to_beats",
      body: `fields game_id; where hastily >= ${lo * hour} & hastily < ${hi * hour} & count >= 3; sort count desc; limit 500;`,
      field: "game_id",
    },
  };
}
const decade = (from: number, title: string, description: string, m = 80) =>
  base({
    id: `decade-${from}`,
    title,
    description,
    family: "history",
    variant: "ranked",
    tier: 3,
    ttl: 48 * hour,
    plan: (c) =>
      best(
        c,
        `${between(utc(from), utc(from + 10) - 1)} & total_rating_count >= 20`,
        "total",
        m,
      ),
  });
const classics = (
  id: string,
  title: string,
  platforms: number[],
  until?: number,
) =>
  base({
    id,
    title,
    description:
      "Bu platformda çıkmış, çok sayıda oyuncunun yüksek puan verdiği oyunlar.",
    family: "history",
    variant: "rail",
    tier: 3,
    ttl: 48 * hour,
    plan: (c) =>
      best(
        c,
        `platforms = (${platforms.join(",")}) & total_rating_count >= 15${until ? ` & first_release_date < ${utc(until)}` : ""}`,
        "total",
        50,
      ),
  });

export const shelves: Shelf[] = [
  // Live: the current state of the games world.
  base({
    id: "trending",
    title: "Gündemde",
    description:
      "IGDB'deki ziyaret, istek listesi ve oynama sinyallerinin son günlerdeki sıralaması. Satış ya da oyuncu sayısı değildir.",
    family: "live",
    variant: "rail",
    tier: 1,
    ttl: 30 * 60,
    fields: "showcase",
    repeat: "allow",
    plan: () => ({ kind: "signals" }),
  }),
  base({
    id: "recent",
    title: "Yeni çıkanlar",
    description:
      "Son 60 günde ilk kez çıkan ana oyunlar, takip edenlerin sayısına göre.",
    family: "live",
    variant: "rail",
    tier: 1,
    ttl: 2 * hour,
    fields: "showcase",
    dated: true,
    plan: (c) => ({
      kind: "query",
      where: `${main(c)} & ${between(c.now - 60 * day, c.now)}`,
      sort: "hypes desc",
    }),
  }),
  base({
    id: "this-week",
    title: "Bu hafta çıkacaklar",
    description: "Önümüzdeki yedi gün içinde ilk kez çıkacak oyunlar.",
    family: "live",
    variant: "rail",
    tier: 1,
    ttl: 4 * hour,
    fields: "release",
    minimum: 3,
    dated: true,
    plan: (c) => ({
      kind: "query",
      where: `${main(c)} & ${between(startOfDay(c.now), startOfDay(c.now) + 8 * day)}`,
      sort: "hypes desc",
    }),
  }),
  base({
    id: "anticipated",
    title: "En çok beklenenler",
    description:
      "Henüz çıkmamış ya da tarihi açıklanmamış oyunlar, IGDB'de çıkıştan önce takip edilme sayısına göre.",
    family: "live",
    variant: "rail",
    tier: 1,
    ttl: 4 * hour,
    fields: "showcase",
    dated: true,
    plan: (c) => ({
      kind: "query",
      where: `${main(c)} & (first_release_date > ${c.now} | first_release_date = null) & hypes > 0`,
      sort: "hypes desc",
    }),
  }),
  base({
    id: "this-month",
    title: "Bu ay çıkacaklar",
    description: "Bu haftadan sonra, ay bitmeden çıkacak oyunlar.",
    family: "live",
    variant: "rail",
    tier: 2,
    ttl: 4 * hour,
    fields: "release",
    minimum: 4,
    dated: true,
    plan: (c) => {
      const from = startOfDay(c.now) + 8 * day,
        to = endOfMonth(c.now);
      return to > from
        ? {
            kind: "query",
            where: `${main(c)} & ${between(from, to)}`,
            sort: "hypes desc",
          }
        : null;
    },
  }),
  base({
    id: "coming-months",
    title: "Önümüzdeki aylarda",
    description: "Gelecek altı ay içinde çıkışı planlanan oyunlar.",
    family: "live",
    variant: "rail",
    tier: 2,
    ttl: 6 * hour,
    fields: "release",
    dated: true,
    plan: (c) => ({
      kind: "query",
      where: `${main(c)} & ${between(endOfMonth(c.now) + 1, c.now + 183 * day)} & hypes > 0`,
      sort: "hypes desc",
    }),
  }),
  base({
    id: "next-year",
    title: "Gelecek yılın oyunları",
    description: "Çıkışı gelecek takvim yılına planlanan oyunlar.",
    family: "live",
    variant: "rail",
    tier: 3,
    ttl: 6 * hour,
    fields: "release",
    dated: true,
    plan: (c) => {
      const y = yearOf(c.now) + 1;
      return {
        kind: "query",
        where: `${main(c)} & ${between(utc(y), utc(y + 1) - 1)}`,
        sort: "hypes desc",
      };
    },
  }),
  base({
    id: "undated",
    title: "Tarihi belli olmayanlar",
    description: "Duyurulmuş ama çıkış tarihi açıklanmamış oyunlar.",
    family: "live",
    variant: "rail",
    tier: 3,
    ttl: 6 * hour,
    fields: "release",
    needs: "IGDB oyun durumu listesi",
    plan: (c) => {
      const cancelled = termIds(c.t, "statuses", ["cancelled"]);
      return c.t
        ? {
            kind: "query",
            where: `${main(c)} & first_release_date = null & hypes > 2${cancelled.length ? ` & game_status != (${cancelled.join(",")})` : ""}`,
            sort: "hypes desc",
          }
        : null;
    },
  }),
  base({
    id: "critics",
    title: "Eleştirmenlerin seçimi",
    description:
      "Son iki yılda çıkan, eleştirmen puanı en güvenilir biçimde yüksek olan oyunlar. Az sayıda incelemeye dayanan puanlar geri çekilir.",
    family: "live",
    variant: "ranked",
    tier: 2,
    ttl: 12 * hour,
    plan: (c) =>
      best(
        c,
        `${between(c.now - 730 * day, c.now)} & aggregated_rating_count >= 4`,
        "critics",
        8,
      ),
  }),
  base({
    id: "players",
    title: "Oyuncuların favorileri",
    description:
      "Son üç yılda çıkan, oyuncu puanı yüksek ve çok sayıda oyuncunun değerlendirdiği oyunlar.",
    family: "live",
    variant: "rail",
    tier: 2,
    ttl: 12 * hour,
    plan: (c) =>
      best(
        c,
        `${between(c.now - 1095 * day, c.now)} & rating_count >= 30`,
        "players",
        80,
      ),
  }),
  base({
    id: "best-year",
    title: "Bu yılın en iyileri",
    description: "Bu yıl çıkan, güvenilir puanı en yüksek oyunlar.",
    family: "live",
    variant: "ranked",
    tier: 2,
    ttl: 12 * hour,
    plan: (c) =>
      best(
        c,
        `first_release_date >= ${utc(yearOf(c.now))} & total_rating_count >= 5`,
        "total",
        20,
      ),
  }),
  base({
    id: "recent-indie",
    title: "Son dönemin bağımsız oyunları",
    description: "Son dört ayda çıkan bağımsız yapımlar.",
    family: "live",
    variant: "rail",
    tier: 2,
    ttl: 6 * hour,
    dated: true,
    needs: "Bağımsız türü",
    plan: (c) => {
      const id = termId(c.t, "genres", "indie");
      return id
        ? {
            kind: "query",
            where: `${main(c)} & genres = (${id}) & ${between(c.now - 120 * day, c.now)}`,
            sort: "hypes desc",
          }
        : null;
    },
  }),
  base({
    id: "resurging",
    title: "Yeniden gündemde",
    description:
      "Popülerliği yeniden yükselen oyunlar. Geçmiş popülerlik kaydı tutulmadığı için şu an gösterilmez.",
    family: "live",
    variant: "rail",
    tier: 3,
    needs: "Tarihsel popülerlik kaydı",
    plan: () => null,
  }),
  // Editorial: data-backed themes. Automatic, and labelled as such.
  base({
    id: "hidden-gems",
    title: "Gizli cevherler",
    description:
      "Yeterli sayıda oyuncunun yüksek puan verdiği ama çok bilinmeyen oyunlar. Puan, değerlendirme sayısıyla ağırlıklandırılır.",
    family: "editorial",
    variant: "ranked",
    tier: 2,
    ttl: 24 * hour,
    unowned: true,
    plan: (c) => ({
      ...(best(
        c,
        "total_rating >= 78 & total_rating_count >= 15 & total_rating_count <= 150",
        "total",
        25,
        300,
      ) as Extract<ShelfPlan, { kind: "query" }>),
      sort: "total_rating desc",
    }),
  }),
  base({
    id: "worlds",
    title: "Kaybolmaya değer dünyalar",
    description:
      "Açık dünya temalı, çok oyuncunun yüksek puan verdiği oyunlar.",
    family: "editorial",
    variant: "feature",
    tier: 2,
    ttl: 24 * hour,
    needs: "Açık dünya teması",
    plan: (c) => theme(c, ["open-world"], "total_rating_count >= 40"),
  }),
  base({
    id: "weekend",
    title: "Bir hafta sonu yeter",
    description:
      "IGDB'nin ana hikâye süresine göre 5 ile 12 saat arasında bitirilen, iyi puanlı oyunlar.",
    family: "editorial",
    variant: "feature",
    tier: 2,
    ttl: 24 * hour,
    plan: (c) => ttb(c, 5, 12),
  }),
  base({
    id: "short",
    title: "5 saatten kısa",
    description:
      "Ana hikâyesi beş saatten kısa sürede biten oyunlar (IGDB oyuncu süreleri).",
    family: "editorial",
    variant: "rail",
    tier: 3,
    ttl: 24 * hour,
    plan: (c) => ttb(c, 1, 5),
  }),
  base({
    id: "long",
    title: "Uzun soluklu",
    description:
      "Ana hikâyesi 50 saatten uzun süren oyunlar (IGDB oyuncu süreleri).",
    family: "editorial",
    variant: "rail",
    tier: 3,
    ttl: 24 * hour,
    plan: (c) => ttb(c, 50, 1000, 40),
  }),
  base({
    id: "coop",
    title: "Birlikte oyna",
    description: "Co-op oyun modu olan, yüksek puanlı oyunlar.",
    family: "editorial",
    variant: "feature",
    tier: 2,
    ttl: 24 * hour,
    needs: "Co-op oyun modu",
    plan: (c) => {
      const id = termId(c.t, "modes", "co-operative");
      return id
        ? best(
            c,
            `game_modes = (${id}) & total_rating_count >= 40`,
            "total",
            60,
          )
        : null;
    },
  }),
  base({
    id: "reborn",
    title: "Yeniden hayat bulanlar",
    description: "Yeniden yapım ve remaster olarak çıkan oyunlar.",
    family: "editorial",
    variant: "feature",
    tier: 2,
    ttl: 24 * hour,
    needs: "IGDB oyun türleri",
    plan: (c) => {
      const ids = termIds(c.t, "types", ["remake", "remaster"]);
      return ids.length
        ? {
            ...(best(c, "total_rating_count >= 10", "total", 30) as Extract<
              ShelfPlan,
              { kind: "query" }
            >),
            where: `version_parent = null & cover != null & game_type = (${ids.join(",")}) & ${released(c)} & total_rating_count >= 10`,
          }
        : null;
    },
  }),
  base({
    id: "adventures",
    title: "Büyük maceralar",
    description:
      "Macera türünde, çok oyuncuya ulaşmış ve yüksek puanlı oyunlar.",
    family: "editorial",
    variant: "rail",
    tier: 3,
    ttl: 24 * hour,
    plan: (c) => genre(c, ["adventure"], "total_rating_count >= 150", 100),
  }),
  base({
    id: "indie-worlds",
    title: "Bağımsız dünyalar",
    description: "Tüm zamanların en iyi puanlı bağımsız oyunları.",
    family: "editorial",
    variant: "rail",
    tier: 3,
    ttl: 24 * hour,
    plan: (c) => genre(c, ["indie"], "total_rating_count >= 30", 60),
  }),
  base({
    id: "tactics",
    title: "Taktik ve strateji",
    description: "Strateji ve taktik türlerinde yüksek puanlı oyunlar.",
    family: "editorial",
    variant: "rail",
    tier: 3,
    ttl: 24 * hour,
    plan: (c) =>
      genre(
        c,
        [
          "strategy",
          "tactical",
          "turn-based-strategy-tbs",
          "real-time-strategy-rts",
        ],
        "total_rating_count >= 20",
        40,
      ),
  }),
  base({
    id: "racing",
    title: "Yarış tutkunları",
    description: "Yarış türünde yüksek puanlı oyunlar.",
    family: "editorial",
    variant: "rail",
    tier: 3,
    ttl: 24 * hour,
    plan: (c) => genre(c, ["racing"], "total_rating_count >= 15", 30),
  }),
  base({
    id: "horror",
    title: "Karanlıkta oyna",
    description: "Korku temalı, yüksek puanlı oyunlar.",
    family: "editorial",
    variant: "rail",
    tier: 3,
    ttl: 24 * hour,
    plan: (c) => theme(c, ["horror"], "total_rating_count >= 20", 40),
  }),
  base({
    id: "turkish",
    title: "Türkçe oynayabileceğin oyunlar",
    description:
      "IGDB'de Türkçe arayüz ya da altyazı desteği kayıtlı oyunlar. Kayıtlar eksik olabileceği için liste tam değildir.",
    family: "editorial",
    variant: "rail",
    tier: 3,
    ttl: 24 * hour,
    needs: "IGDB Türkçe dil kaydı",
    plan: (c) => {
      const ui = termId(c.t, "supportTypes", "interface"),
        sub = termId(c.t, "supportTypes", "subtitles");
      if (!c.t?.turkish || (!ui && !sub)) return null;
      return {
        ...(best(c, "total_rating_count >= 10", "total", 40, 300) as Extract<
          ShelfPlan,
          { kind: "query" }
        >),
        narrow: {
          endpoint: "language_supports",
          body: `fields game; where language = ${c.t.turkish} & language_support_type = (${[ui, sub].filter(Boolean).join(",")}); limit 500;`,
          field: "game",
        },
      };
    },
  }),
  base({
    id: "missed",
    title: "Zamanında kaçırdıkların",
    description:
      "İki ile altı yıl önce çıkmış, hâlâ yüksek puanlı oyunlar. Arşivindekiler gösterilmez.",
    family: "editorial",
    variant: "rail",
    tier: 3,
    ttl: 24 * hour,
    unowned: true,
    plan: (c) =>
      best(
        c,
        `${between(c.now - 6 * 365 * day, c.now - 2 * 365 * day)} & total_rating_count >= 60`,
        "total",
        80,
      ),
  }),
  // History: real release data, retired platforms included.
  base({
    id: "all-time",
    title: "Tüm zamanların en iyileri",
    description:
      "Çok sayıda oyuncu ve eleştirmenin en yüksek puanı verdiği oyunlar.",
    family: "history",
    variant: "ranked",
    tier: 3,
    ttl: 72 * hour,
    plan: (c) => best(c, "total_rating_count >= 300", "total", 300),
  }),
  decade(
    1980,
    "1980'lerin klasikleri",
    "1980'lerde çıkmış, bugün de yüksek puanlı oyunlar.",
    20,
  ),
  decade(
    1990,
    "1990'ların klasikleri",
    "1990'larda çıkmış, bugün de yüksek puanlı oyunlar.",
    40,
  ),
  decade(
    2000,
    "2000'lerin unutulmazları",
    "2000'lerde çıkmış, yüksek puanlı oyunlar.",
  ),
  decade(
    2010,
    "2010'ların öne çıkanları",
    "2010'larda çıkmış, yüksek puanlı oyunlar.",
    120,
  ),
  decade(
    2020,
    "2020'lerin başarılı oyunları",
    "2020'den bu yana çıkmış, yüksek puanlı oyunlar.",
    120,
  ),
  classics("xbox-classics", "Orijinal Xbox klasikleri", [11]),
  classics("x360-classics", "Xbox 360 klasikleri", [12]),
  classics("ps2-classics", "PlayStation 2 klasikleri", [8]),
  classics(
    "nintendo-classics",
    "Nintendo klasikleri",
    [18, 19, 4, 21, 33, 22, 24, 20, 5],
  ),
  classics("pc-history", "PC oyun tarihinden", [6], 2010),
  // Events from IGDB: dates, games shown and official links only.
  base({
    id: "events",
    title: "Etkinlikler",
    description:
      "IGDB'de kayıtlı yakın tarihli ve yaklaşan oyun etkinlikleri ile ilişkili oyunlar.",
    family: "event",
    variant: "event",
    tier: 3,
    ttl: 6 * hour,
    plan: () => ({ kind: "events" }),
  }),
];
export const shelfById = new Map(shelves.map((s) => [s.id, s]));
