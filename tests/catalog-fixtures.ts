import type { RawGame } from "../src/lib/igdb-client";
// Synthetic provider responses. Numeric ids and attributes below are not public catalog claims.
const pc = { name: "PC (Microsoft Windows)", id: 6 },
  xbox = { name: "Xbox One", id: 49 };
export const fixtures: RawGame[] = [
  {
    name: "Red Dead Redemption 2",
    platforms: [xbox, pc],
    release_dates: [
      { platform: { name: "Stadia", id: 170 }, date: 1574121600, category: 0 },
    ],
  },
  {
    name: "Grand Theft Auto V",
    platforms: [xbox, { name: "Xbox Series X/S", id: 169 }],
  },
  { name: "Halo Combat Evolved", platforms: [{ name: "Xbox", id: 11 }] },
  {
    name: "Ori and the Will of the Wisps",
    platforms: [pc, xbox],
    language_supports: [
      {
        language: { name: "Turkish" },
        language_support_type: { name: "Interface" },
      },
    ],
  },
  {
    name: "Cyberpunk 2077",
    platforms: [pc, xbox],
    aggregated_rating: 89,
    rating: 0,
    aggregated_rating_count: 10,
  },
  {
    name: "Final Fantasy VII",
    remakes: [{ id: 90007, name: "Final Fantasy VII Remake" }],
  },
  { name: "Final Fantasy VII Remake", game_type: { type: "Remake" } },
  { name: "The Last of Us Remastered", game_type: { type: "Remaster" } },
  {
    name: "Phantom Liberty",
    parent_game: { id: 90005, name: "Cyberpunk 2077" },
    game_type: { type: "Expansion" },
  },
  {
    name: "Mario Kart 8 Deluxe",
    platforms: [{ id: 130, name: "Nintendo Switch" }],
  },
  {
    name: "The Witcher 3",
    platforms: [pc],
    dlcs: [{ name: "Blood and Wine", id: 90012 }],
  },
  { name: "Blood and Wine", game_type: { type: "DLC" } },
  { name: "Legacy Store", platforms: [{ name: "OnLive", id: 80 }] },
  {
    name: "Next Season",
    release_dates: [{ platform: pc, category: 4, y: 2035, date: 2051222400 }],
    first_release_date: 2051222400,
  },
  { name: "Minimal" },
  {
    name: "Hades",
    platforms: [pc],
    genres: ["Action", "Adventure", "Roguelike"].map((name) => ({ name })),
  },
  {
    name: "Outer Wilds",
    platforms: [pc],
    version_title: "Explorer",
    version_parent: { id: 90100, name: "Outer Wilds" },
  },
  {
    name: "Portal 2",
    platforms: [pc],
    websites: [{ url: "javascript:bad" }, { url: "https://example.org" }],
  },
].map((g, i) => ({
  ...g,
  id: 90001 + i,
  checksum: "fixture-" + i,
  updated_at: 1000 + i,
}));
