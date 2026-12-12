import { expect, test } from "@playwright/test";
import { catalog, demoLibrary } from "../../src/lib/catalog";

test("a new account sees fresh shelves, can swipe and recover from an artwork failure", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const first = {
    ...catalog[0],
    id: "igdb-765",
    igdbId: 765,
    logo: undefined,
    title: "The Longest Adventure Across a Thousand Forgotten Worlds",
    summary: "Uzun bir oyun açıklaması. ".repeat(100),
    hero: "/missing-test-art.png",
  };
  const trending = [first, ...catalog.slice(1, 7)];
  await page.route("**/api/auth", (r) =>
    r.fulfill({ json: { authenticated: true, identity: "owner", igdb: true } }),
  );
  await page.route("**/api/library", (r) =>
    r.fulfill({
      json: {
        version: 1,
        data: { ...demoLibrary(), entries: [], ranking: [], awards: [] },
      },
    }),
  );
  await page.route("**/api/games?*", (r) =>
    r.fulfill({
      json: {
        games: trending,
        trending,
        recent: catalog.slice(7, 9),
        upcoming: catalog.slice(9),
        source: "igdb",
      },
    }),
  );
  await page.route("**/api/artwork?*", (r) =>
    r.fulfill({ status: 503, json: {} }),
  );
  await page.goto("/");
  await expect(page.locator(".live-rail h2")).toHaveText([
    "Gündemde",
    "Yeni çıkanlar",
    "Yakında",
  ]);
  await expect(page.locator(".continue-section")).toHaveCount(0);
  await expect(page.locator(".hero-title h1")).toHaveText(first.title);
  await expect(page.locator(".hero-art.scene-current")).toHaveCSS(
    "background-image",
    /ori-cover/,
  );
  expect(
    await page.locator(".hero-description").evaluate((el) => el.clientHeight),
  ).toBeLessThan(50);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.locator(".hero").evaluate((el) => {
    const swipe = (type: string, x: number) =>
      el.dispatchEvent(
        new TouchEvent(type, {
          bubbles: true,
          [type === "touchstart" ? "touches" : "changedTouches"]: [
            new Touch({ identifier: 0, target: el, clientX: x, clientY: 222 }),
          ],
        }),
      );
    swipe("touchstart", 310);
    swipe("touchend", 60);
  });
  await expect(
    page.locator(".hero-selector [aria-pressed=true]"),
  ).toHaveAccessibleName(trending[1].title + " vitrini");
});
test("tablet media stays inside its dialog, including the facts column", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/?view=collection&game=demo-rdr2");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (const tab of ["Genel Bakış", "İçerikler", "İstatistikler"]) {
    await dialog.getByRole("tab", { name: tab }).click();
    await expect
      .poll(() => dialog.evaluate((el) => el.scrollWidth - el.clientWidth))
      .toBe(0);
  }
});
