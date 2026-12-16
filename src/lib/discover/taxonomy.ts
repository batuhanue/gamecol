// Catalogue taxonomy, read from IGDB rather than assumed: IDs come from the
// live endpoints, Ludex only adds Turkish labels keyed by IGDB's stable
// slug or type name. An entry IGDB does not return is simply not offered.
import { z } from "zod";

export type TaxKind =
  | "genres"
  | "themes"
  | "modes"
  | "perspectives"
  | "types"
  | "statuses"
  | "supportTypes"
  | "popularity";
export type Term = { id: number; slug: string; name: string; label: string };
export type Taxonomy = Record<TaxKind, Term[]> & {
  turkish?: number;
  // Theme ids kept out of browsing and shelves (explicit sexual content).
  hidden?: number[];
  asOf: string;
};

const labels: Record<string, string> = {
  // Genres
  "point-and-click": "Tıkla ve keşfet",
  fighting: "Dövüş",
  shooter: "Nişancı",
  music: "Müzik",
  platform: "Platform",
  puzzle: "Bulmaca",
  racing: "Yarış",
  "real-time-strategy-rts": "Gerçek zamanlı strateji",
  "role-playing-rpg": "Rol yapma",
  simulator: "Simülasyon",
  sport: "Spor",
  strategy: "Strateji",
  "turn-based-strategy-tbs": "Sıra tabanlı strateji",
  tactical: "Taktik",
  "hack-and-slash-beat-em-up": "Hack and slash",
  "quiz-trivia": "Bilgi yarışması",
  pinball: "Pinball",
  adventure: "Macera",
  indie: "Bağımsız",
  arcade: "Arcade",
  "visual-novel": "Görsel roman",
  "card-and-board-game": "Kart ve masa",
  moba: "MOBA",
  // Themes
  action: "Aksiyon",
  fantasy: "Fantastik",
  "science-fiction": "Bilim kurgu",
  horror: "Korku",
  thriller: "Gerilim",
  survival: "Hayatta kalma",
  historical: "Tarihî",
  stealth: "Gizlilik",
  comedy: "Komedi",
  business: "İşletme",
  drama: "Dram",
  "non-fiction": "Kurgu dışı",
  sandbox: "Sandbox",
  educational: "Eğitici",
  kids: "Çocuklar için",
  "open-world": "Açık dünya",
  warfare: "Savaş",
  party: "Parti",
  "4x-explore-expand-exploit-and-exterminate": "4X",
  mystery: "Gizem",
  romance: "Romantik",
  // Game modes
  "single-player": "Tek oyunculu",
  multiplayer: "Çok oyunculu",
  "co-operative": "Birlikte (co-op)",
  "split-screen": "Bölünmüş ekran",
  "massively-multiplayer-online-mmo": "MMO",
  "battle-royale": "Battle royale",
  // Perspectives
  "first-person": "Birinci şahıs",
  "third-person": "Üçüncü şahıs",
  "bird-view-slash-isometric": "Kuşbakışı / izometrik",
  "side-view": "Yandan görünüm",
  text: "Metin",
  auditory: "İşitsel",
  "virtual-reality": "Sanal gerçeklik",
  // Game types (IGDB `type` names, slugged)
  "main-game": "Ana oyun",
  "dlc-addon": "DLC",
  dlc: "DLC",
  expansion: "Genişleme",
  bundle: "Paket",
  "standalone-expansion": "Bağımsız genişleme",
  mod: "Mod",
  episode: "Bölüm",
  season: "Sezon",
  remake: "Yeniden yapım",
  remaster: "Remaster",
  "expanded-game": "Genişletilmiş oyun",
  port: "Port",
  fork: "Çatal",
  pack: "Ek paket",
  update: "Güncelleme",
  // Language support types
  audio: "Seslendirme",
  subtitles: "Altyazı",
  interface: "Arayüz",
};
// Themes kept out of browsing and shelves; a named search still finds them.
export const hiddenThemes = ["erotic"];

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/\//g, " slash ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const row = z.object({
  id: z.number().int().nonnegative(),
  slug: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  status: z.string().optional(),
  locale: z.string().optional(),
});
const groups = z.array(
  z.object({ name: z.string(), result: z.array(z.unknown()) }),
);
const queries: [string, string, string][] = [
  ["genres", "genres", "id,name,slug"],
  ["themes", "themes", "id,name,slug"],
  ["modes", "game_modes", "id,name,slug"],
  ["perspectives", "player_perspectives", "id,name,slug"],
  ["types", "game_types", "id,type"],
  ["statuses", "game_statuses", "id,status"],
  ["supportTypes", "language_support_types", "id,name"],
  ["popularity", "popularity_types", "id,name"],
];
export const taxonomyQuery =
  queries
    .map(
      ([name, endpoint, fields]) =>
        `query ${endpoint} "${name}" { fields ${fields}; limit 100; };`,
    )
    .join("\n") +
  `\nquery languages "turkish" { fields id,locale,name; where locale = "tr-TR"; limit 1; };`;

export function readTaxonomy(raw: unknown, now = new Date()): Taxonomy {
  const map = new Map(groups.parse(raw).map((g) => [g.name, g.result]));
  const out = { asOf: now.toISOString() } as Taxonomy;
  for (const [kind] of queries) {
    const terms: Term[] = [];
    for (const r of map.get(kind) ?? []) {
      const p = row.safeParse(r);
      if (!p.success) continue;
      const name = p.data.name ?? p.data.type ?? p.data.status;
      if (!name) continue;
      const s = p.data.slug ?? slug(name);
      if (kind === "themes" && hiddenThemes.includes(s)) {
        out.hidden = [...(out.hidden ?? []), p.data.id];
        continue;
      }
      terms.push({ id: p.data.id, slug: s, name, label: labels[s] ?? name });
    }
    out[kind as TaxKind] = terms.sort((a, b) =>
      a.label.localeCompare(b.label, "tr"),
    );
  }
  const tr = row.safeParse((map.get("turkish") ?? [])[0]);
  if (tr.success && tr.data.locale === "tr-TR") out.turkish = tr.data.id;
  return out;
}

export function termId(
  t: Taxonomy | undefined,
  kind: TaxKind,
  ...slugs: string[]
) {
  for (const s of slugs) {
    const hit = t?.[kind]?.find((x) => x.slug === s);
    if (hit) return hit.id;
  }
  return undefined;
}
export function termIds(
  t: Taxonomy | undefined,
  kind: TaxKind,
  slugs: string[],
) {
  return slugs.flatMap((s) => termId(t, kind, s) ?? []);
}
// Names a game record carries (e.g. "Role-playing (RPG)") back to IDs.
export function idsByName(
  t: Taxonomy | undefined,
  kind: TaxKind,
  names: string[],
) {
  const want = new Set(names.map((n) => n.toLowerCase()));
  return (t?.[kind] ?? [])
    .filter((x) => want.has(x.name.toLowerCase()))
    .map((x) => x.id);
}
