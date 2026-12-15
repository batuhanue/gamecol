import { test, expect, Page } from "@playwright/test";
import { mapGame } from "../../src/lib/igdb-client";
import { emptyLibrary, newEntry } from "../../src/lib/model";

// A 3:1 transparent PNG stands in for an IGDB per-model platform logo.
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAMAAAABCAYAAAAb4BS0AAAAD0lEQVR4nGP4//9/AwwDAEZOCniyIK52AAAAAElFTkSuQmCC",
  "base64",
);
async function brands(page: Page, images: "ok" | "fail") {
  await page.route("**/api/brands", (r) =>
    r.fulfill({
      json: {
        source: "igdb",
        platforms: {
          169: { imageId: "plxs", width: 300, height: 100, alpha: true },
        },
      },
    }),
  );
  await page.route("https://images.igdb.com/**", (r) =>
    images === "ok"
      ? r.fulfill({ body: png, contentType: "image/png" })
      : r.fulfill({ status: 404, body: "" }),
  );
}
async function openPicker(page: Page) {
  await page.goto("/");
  await page.getByLabel("Stray ekle", { exact: true }).first().click();
  const qa = page.getByRole("dialog", { name: "Hızlı ekle" });
  await qa.getByText("Kopya ekle").click();
  await qa.getByLabel("Sahiplik türü").selectOption("physical");
  await qa.locator(".picker-trigger").click();
  return qa;
}
const option = (page: Page, name: string) =>
  page.locator(".picker-option").filter({ hasText: name });
// Layout size, not the painted one: the popover scales in as it opens.
const size = (l: ReturnType<typeof option>) =>
  l.evaluate((e) => [
    (e as HTMLElement).offsetWidth,
    (e as HTMLElement).offsetHeight,
  ]);

test("a shown logo stands in for the platform name", async ({ page }) => {
  await brands(page, "ok");
  await openPicker(page);
  // IGDB's per-model logo, sized from metadata (3:1 at the functional level).
  const series = option(page, "Xbox Series X|S").locator(".brand-icon");
  await expect(series).toHaveAttribute("data-kind", "logo");
  const img = series.locator("img");
  await expect(img).toHaveAttribute("src", /\/t_logo_med\/plxs\.png$/);
  const [w, h] = await size(img as never);
  expect(Math.abs(w / h - 3)).toBeLessThan(0.15);
  expect(h).toBeLessThanOrEqual(28);
  // An exact model mark needs no fetch.
  const pc = option(page, "PC").locator(".brand-icon");
  await expect(pc).toHaveAttribute("data-kind", "glyph");
  await expect(pc.locator("svg path")).toHaveCount(1);
  // The name is not repeated on screen but stays the accessible label.
  await expect(pc.locator(".sr-only")).toHaveText("PC");
  await expect(page.getByRole("option", { name: "PC" })).toHaveCount(1);
  await expect(pc).toHaveAttribute("title", "PC");
});

test("a logo that fails to load gives the name back", async ({ page }) => {
  await brands(page, "fail");
  await openPicker(page);
  const series = option(page, "Xbox Series X|S");
  await expect(series.locator(".brand-icon")).toHaveCount(0);
  await expect(series.getByText("Xbox Series X|S")).toBeVisible();
});

test("the registry is asked once, not per game", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/brands", (r) => {
    calls++;
    return r.fulfill({ json: { source: "none", platforms: {} } });
  });
  await page.goto("/?view=collection");
  await page.locator(".vault-game").first().click();
  await page.keyboard.press("Escape");
  await page.locator(".vault-game").nth(1).click();
  await page.waitForTimeout(300);
  expect(calls).toBeLessThanOrEqual(1);
});

test("without IGDB logos a model with no exact mark keeps its name", async ({
  page,
}) => {
  await page.route("**/api/brands", (r) =>
    r.fulfill({ json: { source: "none", platforms: {} } }),
  );
  await openPicker(page);
  const series = option(page, "Xbox Series X|S");
  await expect(series.locator(".brand-icon")).toHaveCount(0);
  await expect(series.getByText("Xbox Series X|S")).toBeVisible();
});

test("credits, release platforms and store links use catalogue identity", async ({
  page,
}) => {
  await brands(page, "ok");
  const lib = emptyLibrary();
  const game = mapGame({
    id: 4242,
    name: "Brand Fixture",
    platforms: [
      { id: 6, name: "PC (Microsoft Windows)" },
      { id: 169, name: "Xbox Series X|S" },
    ],
    involved_companies: [
      {
        developer: true,
        publisher: true,
        company: {
          id: 77,
          name: "Fixture Studio",
          logo: { image_id: "clfix", width: 200, height: 200 },
        },
      },
    ],
    websites: [
      { url: "https://fixture.example/" },
      { url: "https://store.steampowered.com/app/4242" },
    ],
  } as never);
  lib.entries = [newEntry(game)];
  lib.ranking = [game.id];
  await page.addInitScript(
    (d) => localStorage.setItem("gamecol.library.v1", JSON.stringify(d)),
    lib,
  );
  await page.goto("/?view=collection");
  await page
    .getByRole("button", { name: "Brand Fixture ayrıntıları", exact: true })
    .click();
  const facts = page.locator(".detail-sheet .catalog-facts");
  // Release platforms form one grid of equal cells, grouped by family;
  // each cell keeps the platform's name as its accessible label.
  const cells = facts.locator(".platform-grid li");
  await expect(cells).toHaveText(["Xbox Series X|S", "PC"]);
  await expect(cells.locator(".brand-icon")).toHaveCount(2);
  const heights = await cells.evaluateAll((l) =>
    l.map((e) => (e as HTMLElement).offsetHeight),
  );
  expect(new Set(heights).size).toBe(1);
  // A store is an app-style tile in its own colour; the tile is the link.
  const tile = facts.locator(".store-tile");
  await expect(tile).toHaveCount(1);
  await expect(tile).toHaveAttribute("href", /store\.steampowered\.com/);
  await expect(tile).toHaveAccessibleName("Steam");
  expect(
    await tile.evaluate((e) => [
      (e as HTMLElement).offsetWidth,
      (e as HTMLElement).offsetHeight,
      getComputedStyle(e).backgroundColor,
    ]),
  ).toEqual([56, 56, "rgb(0, 0, 0)"]);
  await facts.locator("summary", { hasText: "Oyun künyesi" }).click();
  const credit = facts.locator(".brand-credit", { hasText: "Fixture Studio" });
  await expect(credit.first().locator("img")).toHaveAttribute(
    "src",
    /\/clfix\.png$/,
  );
  // Other links stay plain, and the shop is not listed twice.
  const links = facts.locator("details a[target=_blank]");
  await expect(links.filter({ hasText: "fixture.example" })).toHaveCount(1);
  await expect(links.filter({ hasText: "Steam" })).toHaveCount(0);
});
