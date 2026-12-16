// Home composition: which registry shelves Keşfet shows, in which order,
// and in which loading batch. Stable within a week, no random reshuffle:
// the rotating slots advance with the ISO week number.
import type { Game } from "../model";
import type { ShelfView } from "./engine";
import { limitRepeats } from "./quality";

// Weekly editorial pick ("Haftanın seçkisi") and era pick ("Dönem seçkisi").
export const weeklyPool = [
  "worlds",
  "weekend",
  "coop",
  "reborn",
  "adventures",
  "tactics",
  "horror",
  "indie-worlds",
  "racing",
];
export const eraPool = [
  "decade-2000",
  "x360-classics",
  "decade-1990",
  "ps2-classics",
  "nintendo-classics",
  "decade-2010",
  "xbox-classics",
  "pc-history",
  "decade-1980",
];
export function isoWeek(d: Date) {
  const t = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const start = Date.UTC(t.getUTCFullYear(), 0, 1);
  return (
    Math.ceil(((t.getTime() - start) / 86400000 + 1) / 7) +
    t.getUTCFullYear() * 53
  );
}
export type HomeSlot = {
  id: string;
  // Labels a rotating slot ("Haftanın seçkisi") above the shelf's own title.
  eyebrow?: string;
};
export function homePlan(now = new Date()) {
  const w = isoWeek(now);
  const weekly = weeklyPool[w % weeklyPool.length];
  const era = eraPool[w % eraPool.length];
  // Batch one opens with the page; batch two follows it.
  const first: HomeSlot[] = [
    { id: "trending" },
    { id: "recent" },
    { id: "anticipated" },
  ];
  const second: HomeSlot[] = [
    { id: weekly, eyebrow: "Haftanın seçkisi" },
    { id: "hidden-gems" },
    { id: era, eyebrow: "Dönem seçkisi" },
    { id: "events" },
  ];
  return { first, second };
}
// Order on screen. Personal shelves and the catalogue entry are slotted in
// by the page between these ids.
export const homeOrder = [
  "trending",
  "@personal",
  "@catalog",
  "recent",
  "@weekly",
  "anticipated",
  "hidden-gems",
  // One slot: an active event wins over the era pick.
  "events",
  "@era",
];
export type HomeShelf = ShelfView & {
  eyebrow?: string;
  repeat?: "allow" | "limit";
};
// Hide what cannot be shown, drop owned games where the shelf asks for
// unowned ones, then keep each game to one shelf (trending excepted), in
// display order, never cutting a shelf below six.
export function composeHome(
  views: HomeShelf[],
  owned: (g: Game) => boolean,
): HomeShelf[] {
  const shown = views
    .map((v) =>
      v.unowned ? { ...v, games: v.games.filter((g) => !owned(g)) } : v,
    )
    .filter(
      (v) =>
        (v.state === "fresh" || v.state === "stale") && v.games.length >= 3,
    )
    .map((v) => ({
      ...v,
      repeat: v.id === "trending" ? ("allow" as const) : ("limit" as const),
    }));
  const events = shown.some((v) => v.id === "events");
  return limitRepeats(
    shown.filter((v) => !(events && v.eyebrow === "Dönem seçkisi")),
    1,
    6,
  );
}
