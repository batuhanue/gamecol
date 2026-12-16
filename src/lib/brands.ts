// Brand Asset Registry: the one place a platform, store or company gets
// its identity. Components never hold logo URLs; they ask the registry.
// Rules and sources: docs/design/BRAND.md.
import { Mark, platformMarks, storeMarks } from "./brand-marks";
import { markOptics } from "./brand-optics";

export type BrandCategory = "platform" | "store" | "company";
// api: served by an authorised API (IGDB) and shown with attribution.
// verified: the owner's terms were checked and allow this use.
// unverified: known, but not shown as a logo until someone verifies it.
export type Permission = "api" | "verified" | "unverified";
export type Family =
  | "xbox"
  | "playstation"
  | "nintendo"
  | "pc"
  | "sega"
  | "mobile"
  | "other";
export type LogoAsset = {
  imageId: string;
  width: number;
  height: number;
  alpha: boolean;
};
export type Brand = {
  id: string;
  name: string;
  // Fallback monogram: a model is told apart even without its logo.
  short: string;
  category: BrandCategory;
  family?: Family;
  generation?: string;
  providerId?: number;
  aliases: string[];
  source: "igdb" | "registry";
  sourceUrl: string;
  restrictions: string;
  permission: Permission;
  verifiedAt?: string;
  hosts?: string[];
  logo?: LogoAsset;
  // Mono variant: a single-colour path with its own bounds.
  mark?: Mark;
};

const igdbTerms = "https://api-docs.igdb.com/";
const platformTerms =
  "Logo IGDB üzerinden ya da yalnız o modeli adlandıran CC0 işaretiyle sunulur; marka hakkı sahibindedir. Yeniden barındırma, renk değişikliği ve ortaklık ifadesi yok.";
function platform(
  providerId: number | undefined,
  name: string,
  short: string,
  family: Family,
  aliases: string[] = [],
  generation?: string,
): Brand {
  return {
    id: providerId ? `platform:${providerId}` : `platform:${slug(name)}`,
    name,
    short,
    category: "platform",
    family,
    generation,
    providerId,
    aliases,
    source: "igdb",
    sourceUrl: igdbTerms,
    restrictions: platformTerms,
    permission: "api",
    mark: platformMarks[platformGlyph[providerId ?? slug(name)] ?? ""],
  };
}
// Only marks that name the exact model: a shared family emblem would make
// Xbox One and Series X|S look alike, so those use IGDB's per-model logo.
const platformGlyph: Record<string | number, string> = {
  7: "playstation",
  8: "playstation2",
  9: "playstation3",
  48: "playstation4",
  167: "playstation5",
  38: "playstationportable",
  46: "playstationvita",
  130: "nintendoswitch",
  37: "nintendo3ds",
  21: "nintendogamecube",
  5: "wii",
  41: "wiiu",
  6: "windows",
  14: "apple",
  39: "ios",
  3: "linux",
  34: "android",
  "steam-deck": "steamdeck",
};
// IGDB platform IDs are stable catalogue keys; names are only a fallback
// for records saved without an ID (demo data, older copies).
export const platforms: Brand[] = [
  platform(11, "Xbox", "Xbox", "xbox", ["Original Xbox"], "6"),
  platform(12, "Xbox 360", "X360", "xbox", [], "7"),
  platform(49, "Xbox One", "XB1", "xbox", ["XONE"], "8"),
  platform(
    169,
    "Xbox Series X|S",
    "XSX|S",
    "xbox",
    ["Xbox Series X", "Xbox Series S", "Series X|S"],
    "9",
  ),
  platform(7, "PlayStation", "PS1", "playstation", ["PS1", "PSX"], "5"),
  platform(8, "PlayStation 2", "PS2", "playstation", ["PS2"], "6"),
  platform(9, "PlayStation 3", "PS3", "playstation", ["PS3"], "7"),
  platform(48, "PlayStation 4", "PS4", "playstation", ["PS4"], "8"),
  platform(167, "PlayStation 5", "PS5", "playstation", ["PS5"], "9"),
  platform(38, "PSP", "PSP", "playstation", ["PlayStation Portable"], "7"),
  platform(46, "PlayStation Vita", "Vita", "playstation", ["PS Vita"], "8"),
  platform(18, "NES", "NES", "nintendo", [
    "Nintendo Entertainment System",
    "Famicom",
  ]),
  platform(19, "SNES", "SNES", "nintendo", [
    "Super Nintendo Entertainment System",
    "Super Famicom",
  ]),
  platform(4, "Nintendo 64", "N64", "nintendo", ["N64"]),
  platform(21, "GameCube", "GC", "nintendo", ["Nintendo GameCube", "NGC"]),
  platform(5, "Wii", "Wii", "nintendo"),
  platform(41, "Wii U", "Wii U", "nintendo", ["WiiU"]),
  platform(33, "Game Boy", "GB", "nintendo"),
  platform(20, "Nintendo DS", "DS", "nintendo", ["NDS"]),
  platform(37, "Nintendo 3DS", "3DS", "nintendo", ["3DS"]),
  platform(130, "Nintendo Switch", "Switch", "nintendo", ["Switch"]),
  platform(undefined, "Nintendo Switch 2", "Switch 2", "nintendo", [
    "Switch 2",
  ]),
  platform(6, "PC", "PC", "pc", ["PC (Microsoft Windows)", "Windows"]),
  platform(14, "macOS", "Mac", "pc", ["Mac"]),
  platform(3, "Linux", "Linux", "pc"),
  platform(undefined, "Steam Deck", "Deck", "pc"),
  platform(34, "Android", "Android", "mobile"),
  platform(39, "iOS", "iOS", "mobile"),
  platform(29, "Sega Mega Drive", "MD", "sega", [
    "Sega Mega Drive/Genesis",
    "Sega Genesis",
    "Genesis",
  ]),
  platform(32, "Sega Saturn", "Saturn", "sega", ["Saturn"]),
  platform(23, "Dreamcast", "DC", "sega", ["Sega Dreamcast"]),
  platform(64, "Sega Master System", "SMS", "sega", [
    "Sega Master System/Mark III",
    "Master System",
  ]),
  platform(35, "Sega Game Gear", "GG", "sega", ["Game Gear"]),
];

function store(
  name: string,
  short: string,
  hosts: string[],
  sourceUrl: string,
): Brand {
  const id = slug(name),
    mark = storeMarks[id];
  return {
    id: `store:${id}`,
    name,
    short,
    category: "store",
    aliases: [],
    hosts,
    source: "registry",
    sourceUrl,
    restrictions: mark
      ? `İşaret (${mark.source}, CC0) markanın kendi renginde, yalnız oyunun mağaza bağlantısında; ortaklık, fiyat ya da bölge ifadesi yok.`
      : "Onaylı işaret yok; mağaza adı ve bağlantı simgesi kullanılır.",
    // The owner's terms were checked by the product owner on this date.
    permission: "verified",
    verifiedAt: "2026-12-15",
    mark,
  };
}
// Stores are recognised only from a link the catalogue holds for the game,
// never inferred from a platform.
export const stores: Brand[] = [
  store(
    "Steam",
    "Steam",
    ["store.steampowered.com", "steamcommunity.com"],
    "https://partner.steamgames.com/doc/marketing/branding",
  ),
  store(
    "Xbox Store",
    "Xbox",
    ["xbox.com", "www.xbox.com", "microsoft.com", "www.microsoft.com"],
    "https://www.xbox.com/en-US/legal/fansiteguidelines/",
  ),
  store(
    "PlayStation Store",
    "PS Store",
    ["store.playstation.com"],
    "https://www.playstation.com/",
  ),
  store(
    "Nintendo eShop",
    "eShop",
    ["nintendo.com", "www.nintendo.com", "ec.nintendo.com"],
    "https://www.nintendo.com/",
  ),
  store(
    "Epic Games Store",
    "Epic",
    ["store.epicgames.com", "epicgames.com", "www.epicgames.com"],
    "https://store.epicgames.com/",
  ),
  store("GOG", "GOG", ["gog.com", "www.gog.com"], "https://www.gog.com/"),
  store("EA", "EA", ["ea.com", "www.ea.com"], "https://www.ea.com/"),
  store(
    "Ubisoft Connect",
    "Ubisoft",
    ["store.ubisoft.com", "ubisoft.com", "www.ubisoft.com"],
    "https://www.ubisoft.com/",
  ),
  store(
    "Humble Bundle",
    "Humble",
    ["humblebundle.com", "www.humblebundle.com"],
    "https://www.humblebundle.com/",
  ),
  store(
    "Amazon",
    "Amazon",
    ["amazon.com", "www.amazon.com"],
    "https://www.amazon.com/",
  ),
];

function slug(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const byId = new Map(platforms.map((b) => [b.providerId, b]));
const byName = new Map<string, Brand>();
for (const b of platforms)
  for (const n of [b.name, b.short, ...b.aliases]) byName.set(norm(n), b);

// A platform's identity: catalogue ID first, a known name second. An
// unknown platform has none and renders as its name with a monogram.
export function platformBrand(p: { id?: number; name?: string }) {
  if (p.id != null) {
    const hit = byId.get(p.id);
    if (hit) return hit;
  }
  return p.name ? byName.get(norm(p.name)) : undefined;
}

// A store link the catalogue holds for this game, or nothing.
export function storeOf(url: string) {
  let host: string;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return undefined;
    host = u.hostname.toLowerCase();
  } catch {
    return undefined;
  }
  const hit = stores.find((s) =>
    s.hosts!.some((h) => host === h || host.endsWith("." + h)),
  );
  if (!hit) return undefined;
  // Brand sites that are not shop fronts are not store links.
  if (hit.id === "store:xbox-store" && !/\/(games|store|p)\//.test(url))
    return undefined;
  if (hit.id === "store:nintendo-eshop" && !/\/store\/|ec\.nintendo/.test(url))
    return undefined;
  if (hit.id === "store:ea" && !/\/games\//.test(url)) return undefined;
  if (hit.id === "store:amazon" && !/\/(dp|gp\/product)\//.test(url))
    return undefined;
  return hit;
}

export function companyBrand(c: {
  id?: number;
  name: string;
  logo?: LogoAsset;
}): Brand {
  return {
    id: c.id ? `company:${c.id}` : `company:${slug(c.name)}`,
    name: c.name,
    short: c.name,
    category: "company",
    providerId: c.id,
    aliases: [],
    source: "igdb",
    sourceUrl: igdbTerms,
    restrictions:
      "Logo IGDB üzerinden sunulur; künye bağlamında, kapak üzerinde değil.",
    permission: "api",
    logo: c.logo,
  };
}

// Only these permissions may show a logo; the rest show the fallback.
export const showsLogo = (b?: Brand) =>
  !!(b?.logo || b?.mark) &&
  (b.permission === "api" || b.permission === "verified");

export function validLogo(l: unknown): l is LogoAsset {
  const o = l as LogoAsset;
  return (
    !!o &&
    typeof o.imageId === "string" &&
    /^[a-zA-Z0-9_]{1,64}$/.test(o.imageId) &&
    Number.isFinite(o.width) &&
    Number.isFinite(o.height) &&
    o.width > 0 &&
    o.height > 0
  );
}
// The PNG keeps transparency; the medium logo size is enough at 2x for
// every level and is cached once by the browser.
export const logoUrl = (l: LogoAsset) =>
  `https://images.igdb.com/igdb/image/upload/t_logo_med/${l.imageId}.png`;

// Families in a fixed order, newest generation first, so a long platform
// list reads as groups rather than in catalogue order.
const familyOrder: Family[] = [
  "playstation",
  "xbox",
  "nintendo",
  "pc",
  "mobile",
  "sega",
  "other",
];
export function byFamily(a?: Brand, b?: Brand) {
  const f = (x?: Brand) =>
    x?.family ? familyOrder.indexOf(x.family) : familyOrder.length;
  return f(a) - f(b) || Number(b?.generation ?? 0) - Number(a?.generation ?? 0);
}

// Logo Engine (docs/design/ENGINE.md). Every level has one slot: a fixed
// box the mark is centred in, so a count or label beside it always starts
// at the same place. Inside the slot a mark gets the same optical weight,
// not the same width: weight is the area its ink covers, softened by how
// dense that ink is (a thin wordmark looks lighter than a filled emblem of
// the same box). Sizes are known before anything loads, so nothing shifts.
// `square` is the edge of a half-dense square mark at that level.
export const logoLevels = {
  1: { slot: [48, 20], square: 18 },
  2: { slot: [72, 26], square: 22 },
  3: { slot: [128, 40], square: 32 },
  // One cell of a platform grid.
  cell: { slot: [56, 24], square: 20 },
} as const;
export type LogoLevel = keyof typeof logoLevels;
export function fitLogo(
  ink: { width: number; height: number },
  level: LogoLevel,
  density = 0.5,
) {
  const {
      slot: [W, H],
      square,
    } = logoLevels[level],
    ratio = ink.width / ink.height,
    d = Math.min(1, Math.max(0.1, density));
  // Equal weight: w·h·√d is the same for every mark at a level.
  const weight = square * square * Math.SQRT1_2;
  let h = Math.sqrt(weight / (ratio * Math.sqrt(d))),
    w = h * ratio;
  const k = Math.min(1, W / w, H / h);
  h *= k;
  w *= k;
  return { width: Math.round(w * 10) / 10, height: Math.round(h * 10) / 10 };
}
// Older callers: a box without density is weighed as a half-dense mark.
export const logoSize = (
  l: { width: number; height: number },
  level: LogoLevel,
) => fitLogo(l, level);
const markKeys = new Map<Mark, string>(
  Object.entries({ ...platformMarks, ...storeMarks }).map(([k, m]) => [m, k]),
);
// The measured ink of a registered mark: its drawn bounds and density.
export function markInk(m: Mark) {
  const o = markOptics[markKeys.get(m) ?? ""];
  if (!o) return { box: m.box, density: 0.5 };
  return { box: o.ink, density: o.density };
}
