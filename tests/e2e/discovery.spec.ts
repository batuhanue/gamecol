import { expect, test } from "@playwright/test";
import { catalog, demoLibrary } from "../../src/lib/catalog";
import { mockFeed } from "./feed";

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
  await mockFeed(page, {
    trending,
    recent: catalog.slice(7, 10),
    anticipated: catalog.slice(9),
  });
  await page.route("**/api/artwork?*", (r) =>
    r.fulfill({ status: 503, json: {} }),
  );
  await page.goto("/");
  await expect(page.locator(".live-rail h2")).toHaveText([
    "Gündemde",
    "Yeni çıkanlar",
    "En çok beklenenler",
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
test("a shelf continues on its own page and the catalogue browses without typing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const at = (i: number) => ({
    ...catalog[i % catalog.length],
    id: "igdb-" + (1000 + i),
    igdbId: 1000 + i,
    title: "Oyun " + i,
  });
  const many = Array.from({ length: 40 }, (_, i) => at(i));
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
        games: many.slice(0, 7),
        trending: many.slice(0, 7),
        recent: many.slice(7, 12),
        upcoming: many.slice(12, 16),
        source: "igdb",
      },
    }),
  );
  await mockFeed(page, {
    trending: many.slice(0, 7),
    recent: many.slice(7, 12),
    anticipated: many.slice(12, 16),
  });
  const shelfPages: number[] = [];
  await page.route("**/api/discover?*", (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.has("shelves")) return r.fallback();
    const p = Number(u.searchParams.get("page"));
    shelfPages.push(p);
    r.fulfill({
      json: {
        version: 2,
        shelf: {
          id: "recent",
          title: "Yeni çıkanlar",
          description: "Son 60 günde ilk kez çıkan ana oyunlar.",
          family: "live",
          variant: "rail",
          state: "fresh",
          games: many.slice(p * 20, p * 20 + 20),
          page: p,
          hasMore: p === 0,
        },
      },
    });
  });
  const catalogQueries: string[] = [];
  await page.route("**/api/catalog?*", (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get("taxonomy") === "1")
      return r.fulfill({
        json: {
          version: 2,
          taxonomy: {
            genres: [
              { id: 31, slug: "adventure", name: "Adventure", label: "Macera" },
            ],
            themes: [],
            modes: [],
            perspectives: [],
            types: [],
            statuses: [],
            supportTypes: [],
            popularity: [],
            asOf: "2026-12-15",
          },
        },
      });
    catalogQueries.push(u.search);
    r.fulfill({
      json: {
        version: 2,
        games: many.slice(0, 24),
        page: 0,
        hasMore: false,
        asOf: "2026-12-15",
        ...(u.searchParams.get("length")
          ? {
              scope:
                "Süre filtresi IGDB'de oyuncu süresi kaydı olan ilk 500 oyuna uygulanır.",
            }
          : {}),
      },
    });
  });
  await page.goto("/");
  const more = page
    .getByRole("region", { name: "En çok beklenenler" })
    .getByRole("button", { name: "Tümünü gör" });
  await page.evaluate(() => window.scrollTo(0, 99999));
  await more.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(0);
  await more.click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Yeni çıkanlar" }),
  ).toBeVisible();
  await expect(page.locator(".discover-grid .game-card")).toHaveCount(20);
  await page.getByRole("button", { name: "Daha fazla göster" }).click();
  await expect(page.locator(".discover-grid .game-card")).toHaveCount(40);
  await expect(
    page.getByRole("button", { name: "Daha fazla göster" }),
  ).toHaveCount(0);
  expect(shelfPages).toEqual([0, 1]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.goBack();
  await expect(page.locator(".live-rail h2").first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(before);

  await page.getByRole("button", { name: "5 saatten kısa" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "5 saatten kısa oyunlar" }),
  ).toBeVisible();
  await expect(page.getByRole("note")).toContainText("ilk 500 oyuna");
  await page.getByRole("button", { name: "Macera" }).click();
  await expect.poll(() => catalogQueries.at(-1)).toContain("genres=31");
  const toggle = page.getByRole("button", { name: /Filtreler/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await page.getByLabel("Dönem").selectOption("1990");
  await expect.poll(() => catalogQueries.at(-1)).toContain("from=1990");
  await expect(toggle).toContainText("2");
  await page.getByLabel("Sıralama").selectOption("critics");
  await expect.poll(() => catalogQueries.at(-1)).toContain("sort=critics");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.getByRole("button", { name: "Keşfet'e dön" }).click();
  await expect(
    page.getByRole("heading", { name: "Kataloğu keşfet" }),
  ).toBeVisible();
});
test("personal shelves come from the archive in the browser and explain themselves", async ({
  page,
}) => {
  const { newEntry, emptyLibrary } = await import("../../src/lib/model");
  await page.setViewportSize({ width: 1280, height: 900 });
  const liked = catalog.slice(0, 4).map((g) => ({
    ...newEntry(g, "completed"),
    rating: 9,
    review: "Bu metin hiçbir yere gitmemeli",
  }));
  const candidates = catalog.slice(4).map((g, i) => ({
    ...g,
    id: "igdb-" + (5000 + i),
    igdbId: 5000 + i,
    title: "Aday " + i,
    genres: catalog[0].genres,
  }));
  await page.route("**/api/auth", (r) =>
    r.fulfill({ json: { authenticated: true, identity: "owner", igdb: true } }),
  );
  await page.route("**/api/library", (r) =>
    r.fulfill({
      json: { version: 1, data: { ...emptyLibrary(), entries: liked } },
    }),
  );
  await mockFeed(page, { trending: catalog.slice(4, 10) });
  const bodies: string[] = [];
  await page.route("**/api/discover/personal", (r) => {
    bodies.push(r.request().postData() ?? "");
    r.fulfill({
      json: {
        version: 2,
        pools: {
          forYou: candidates,
          series: [],
          platforms: [],
          unexplored: [],
          fit: [],
        },
      },
    });
  });
  await page.route("**/api/artwork?*", (r) => r.fulfill({ json: { art: {} } }));
  await page.goto("/");
  const rail = page.getByRole("region", { name: "Sana özel" });
  await expect(rail).toBeVisible();
  await expect(rail.locator(".card-caption p").first()).toHaveText(
    / gibi$|türden|puanlı/,
  );
  expect(bodies.length).toBeGreaterThan(0);
  expect(bodies.join("")).not.toContain("Bu metin");
  expect(Object.keys(JSON.parse(bodies[0])).sort()).toEqual([
    "genres",
    "liked",
    "physical",
    "platforms",
    "similar",
    "themes",
  ]);
  await rail.getByRole("button", { name: "Tümünü gör" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Sana özel" }),
  ).toBeVisible();
  await expect(page.getByText("İnceleme metinlerin kullanılmaz")).toBeVisible();
});
test("events show IGDB dates and official links, and every shelf is one tap away", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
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
  const shown = catalog.slice(0, 5);
  await mockFeed(
    page,
    { trending: catalog.slice(5, 11), events: shown },
    {
      events: {
        events: [
          {
            id: 7,
            name: "Örnek Vitrin",
            start: "2026-12-11T00:00:00.000Z",
            links: ["https://example.org/vitrin"],
            games: shown,
          },
        ],
      },
    },
  );
  await page.route("**/api/artwork?*", (r) => r.fulfill({ json: { art: {} } }));
  await page.goto("/");
  const ev = page.getByRole("article", { name: "Örnek Vitrin" });
  await expect(ev).toContainText("11 Aralık 2026");
  await expect(ev.getByRole("link", { name: "example.org" })).toHaveAttribute(
    "href",
    "https://example.org/vitrin",
  );
  await expect(ev).not.toContainText(/ödül|aday|sponsor/i);
  await expect(ev.locator(".game-card")).toHaveCount(5);
  await page.getByRole("button", { name: "Tüm raflar" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Tüm raflar" }),
  ).toBeVisible();
  const count = await page.locator(".shelf-library li").count();
  expect(count).toBeGreaterThanOrEqual(30);
  expect(count).toBeLessThanOrEqual(50);
  await page.route("**/api/discover?shelf=*", (r) =>
    r.fulfill({
      json: {
        version: 2,
        shelf: {
          id: "decade-1990",
          title: "1990'ların klasikleri",
          description: "1990'larda çıkmış, bugün de yüksek puanlı oyunlar.",
          family: "history",
          variant: "ranked",
          state: "fresh",
          games: catalog,
          page: 0,
          hasMore: false,
        },
      },
    }),
  );
  await page.getByRole("button", { name: /1990'ların klasikleri/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "1990'ların klasikleri" }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { level: 1, name: "Tüm raflar" }),
  ).toBeVisible();
});
