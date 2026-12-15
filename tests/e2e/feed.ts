import type { Page } from "@playwright/test";

const titles: Record<string, string> = {
  trending: "Gündemde",
  recent: "Yeni çıkanlar",
  "this-week": "Bu hafta çıkacaklar",
  anticipated: "En çok beklenenler",
  critics: "Eleştirmenlerin seçimi",
  "hidden-gems": "Gizli cevherler",
  players: "Oyuncuların favorileri",
  events: "Etkinlikler",
};
// Answers the v2 home feed: each requested shelf gets the games given for
// it, or an empty shelf.
export async function mockFeed(
  page: Page,
  games: Record<string, unknown[]>,
  extra: Record<string, Record<string, unknown>> = {},
) {
  await page.route("**/api/discover?*", (r) => {
    const ids = (new URL(r.request().url()).searchParams.get("shelves") ?? "")
      .split(",")
      .filter(Boolean);
    r.fulfill({
      json: {
        version: 2,
        generatedAt: "2026-12-15T00:00:00.000Z",
        tier: 1,
        partial: false,
        shelves: ids.map((id) => ({
          id,
          title: titles[id] ?? id,
          description: "Açıklama",
          family: "live",
          variant:
            id === "critics" ? "ranked" : id === "events" ? "event" : "rail",
          dated: id === "recent" || id === "anticipated" || undefined,
          state: games[id]?.length ? "fresh" : "empty",
          games: games[id] ?? [],
          page: 0,
          hasMore: false,
          ...extra[id],
        })),
      },
    });
  });
}
