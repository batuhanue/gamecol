import { test, expect } from "@playwright/test";
import { demoLibrary } from "../../src/lib/catalog";

test("large text, reduced effects and keyboard control in a narrow viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() =>
    localStorage.setItem(
      "gamecol.appearance.v1",
      JSON.stringify({ motion: false, opaque: true, background: "dynamic" }),
    ),
  );
  await page.goto("/");
  await expect(page.locator(".app")).toHaveClass(/opaque/);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "150%";
  });
  const dock = page.locator(".bottom-nav");
  await expect(dock.locator(".optical-refract").first()).toHaveCSS(
    "backdrop-filter",
    "none",
  );
  await expect(dock.locator("feImage[href]")).toHaveCount(0);
  for (const label of ["Koleksiyonum", "İncelemeler", "Podyum", "Keşfet"]) {
    const btn = dock.getByLabel(label, { exact: true });
    await btn.focus();
    await page.keyboard.press("Enter");
    await expect(btn).toHaveAttribute("aria-current", "page");
    await expect(btn).toBeFocused();
    expect(
      await page
        .locator("main")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  }
  const search = page.getByRole("button", { name: "Oyun ara", exact: true });
  await search.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Tab");
  expect(
    await dialog.evaluate((el) => el.contains(document.activeElement)),
  ).toBeTruthy();
  await page.keyboard.press("Escape");
  await expect(search).toBeFocused();
});

test("detail keeps one scroll area with back and dock reachable after scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?view=collection&game=demo-rdr2");
  const dialog = page.locator("dialog.detail-sheet");
  await expect(dialog).toBeVisible();
  const dock = dialog.locator(".detail-dock");
  const box = await dock.boundingBox();
  await dialog.evaluate((el) =>
    el.scrollTo({ top: el.scrollHeight, behavior: "instant" }),
  );
  await expect
    .poll(() => dialog.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(100);
  await expect(dialog.getByLabel("Kapat", { exact: true })).toBeInViewport();
  expect(await dock.boundingBox()).toEqual(box);
  expect(box!.y + box!.height).toBeLessThan(844);
  await dialog.getByLabel("Kapat", { exact: true }).click();
  await expect(dialog).toHaveCount(0);
});

test("award choice survives reload and keeps its own poster beside the artwork", async ({
  page,
}) => {
  await page.goto("/?view=podium");
  await expect(page.locator(".best-card .trophy-art")).toBeVisible();
  await page.locator(".best-card .button").click();
  await page
    .getByLabel("Hayatımda yeri ayrı olan oyun")
    .selectOption("demo-ori");
  await page.getByLabel("Neden bu oyun?").fill("Ormana döndüm.");
  await page.getByRole("button", { name: "Seçimimi onayla" }).click();
  await expect(page.locator(".best-card")).toContainText("Ormana döndüm.");
  await page.reload();
  await expect(page.locator(".best-game-art")).toBeVisible();
  await expect(page.locator(".best-card .trophy-art")).toBeVisible();
  await expect(page.locator(".best-card")).toContainText("Ormana döndüm.");
});

test("custom cover and title keep copy controls available", async ({
  page,
}) => {
  const data = demoLibrary();
  const entry = data.entries[0];
  entry.game.title = "Bir Oyunun Çok Uzun İsmi ".repeat(5);
  const cover = "https://cdn2.steamgriddb.com/grid/preview.webp";
  entry.artwork = { steamGridId: 1, cover };
  await page.route(cover, (r) =>
    r.fulfill({ path: "public/art/valhalla-hero.webp" }),
  );
  await page.addInitScript(
    (d) => localStorage.setItem("gamecol.library.v1", JSON.stringify(d)),
    data,
  );
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/?view=collection");
  const tile = page.locator(".vault-game").filter({ hasText: "Çok Uzun" });
  await expect(tile.locator(".cover-button img")).toHaveAttribute("src", cover);
  await tile.locator(".vault-copy").click();
  await expect(page.getByRole("tab", { name: "Kopyam" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("the lens stays aligned under layout zoom and viewport changes", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const [width, zoom] of [
    [1440, 1.25],
    [768, 1.5],
    [390, 1.2],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate((z) => {
      document.documentElement.style.zoom = String(z);
    }, zoom);
    const nav = page.locator(width >= 768 ? ".main-nav" : ".bottom-nav");
    for (const label of ["Koleksiyonum", "İncelemeler", "Podyum", "Keşfet"]) {
      const target = nav.getByLabel(label, { exact: true });
      await target.click();
      await expect(target).toHaveAttribute("aria-current", "page");
      const lens = nav.locator(".fluid-indicator");
      await expect
        .poll(async () => {
          const [a, b] = await Promise.all([
            target.boundingBox(),
            lens.boundingBox(),
          ]);
          if (!a || !b) return Infinity;
          return Math.max(
            Math.abs(a.x - b.x),
            Math.abs(a.width - b.width),
            Math.abs(a.y - b.y),
          );
        })
        .toBeLessThan(2);
      expect(
        await nav.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
    }
  }
});
