import { test, expect } from "@playwright/test";
import { mockFeed } from "./feed";
import { catalog, demoLibrary } from "../../src/lib/catalog";

test("catalogue service stays behind player-facing labels and ratings", async ({
  page,
}) => {
  const g = {
    ...catalog[1],
    id: "igdb-1234",
    igdbId: 1234,
    rating: 87,
    ratingCount: 470,
  };
  await page.route("**/api/auth", (r) =>
    r.fulfill({ json: { authenticated: true, identity: "owner", igdb: true } }),
  );
  await page.route("**/api/library", (r) =>
    r.fulfill({ json: { version: 1, data: demoLibrary() } }),
  );
  await page.route("**/api/games?*", (r) =>
    r.fulfill({
      json: {
        games: [g],
        source: "igdb",
        trending: [g],
        recent: [],
        upcoming: [],
      },
    }),
  );
  await mockFeed(page, { trending: [g] });
  await page.route("**/api/artwork?*", (r) =>
    r.fulfill({ json: { art: {}, title: g.title } }),
  );
  await page.route("**/api/health", (r) =>
    r.fulfill({ json: { igdb: "IGDB_AUTH_FAILED" } }),
  );
  const catalogue = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/discover" && r.ok(),
  );
  await page.goto("/");
  await catalogue;
  const check = async () => {
    expect(await page.locator("body").innerText()).not.toMatch(/igdb/i);
    await expect(
      page.locator(
        '[title*="igdb" i],[aria-label*="igdb" i],[placeholder*="igdb" i]',
      ),
    ).toHaveCount(0);
  };
  await expect(page.locator('.hero [title="Oyuncu puanı"]')).toHaveText("87");
  await check();
  await page.getByLabel("Oyunu keşfet").click();
  await expect(page.getByRole("group", { name: "Puanlar" })).toContainText(
    "8,7",
  );
  await check();
  await page.getByRole("tab", { name: "Görseller" }).click();
  await check();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Oyun ara", exact: true }).click();
  await expect(page.locator(".search-results")).toBeVisible();
  await check();
  await page.keyboard.press("Escape");
  await page.getByLabel("Hesap ve ayarlar").click();
  await page.getByRole("tab", { name: "Hesap", exact: true }).click();
  await page.getByRole("button", { name: "Bağlantıları doğrula" }).click();
  await expect(
    page.getByText("Katalog yetkilendirmesi başarısız"),
  ).toBeVisible();
  await check();
});
