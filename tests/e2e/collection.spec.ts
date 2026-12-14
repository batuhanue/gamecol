import { test, expect } from "@playwright/test";
import { demoLibrary } from "../../src/lib/catalog";
import { copySchema } from "../../src/lib/model";

test("Keşfet stays home and collection replaces rankings in mobile navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const data = demoLibrary();
  data.entries[1].copies = ["Xbox One", "PC"].map((platform, i) =>
    copySchema.parse({
      id: String(i),
      platform,
      ownership: i ? "digital" : "physical",
    }),
  );
  await page.addInitScript(
    (d) => localStorage.setItem("gamecol.library.v1", JSON.stringify(d)),
    data,
  );
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Mobil gezinme" });
  await expect(nav.getByLabel("Keşfet")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(nav.getByLabel("Sıralamam")).toHaveCount(0);
  await expect(nav.locator("button").nth(1)).toHaveAccessibleName(
    "Koleksiyonum",
  );
  await nav.getByLabel("Koleksiyon").click();
  await page
    .locator(".vault-metrics")
    .getByRole("button", { name: /Fiziksel/ })
    .click();
  await expect(page.locator(".vault-game")).toHaveCount(1);
  await page
    .locator(".vault-platforms")
    .getByRole("button", { name: /^PC/ })
    .click();
  await expect(page.getByText("Bu rafta eşleşme yok.")).toBeVisible();
  await page.getByText("Filtreleri temizle").click();
  await page
    .getByRole("button", { name: /Red Dead Redemption 2 kopyalarını yönet/ })
    .click();
  await expect(page.getByRole("tab", { name: "Kopyam" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.locator(".copy-tabs button")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: /Red Dead Redemption 2 puanım/ })
    .click();
  await expect(page.locator("#rating")).toBeInViewport();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Sıralamam", exact: true }).click();
  await expect(nav.getByLabel("Koleksiyon")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.locator(".rank-game").first()).toBeVisible();
});
test("a large collection loads in batches and searches all rows", async ({
  page,
}) => {
  const data = demoLibrary();
  data.entries = Array.from({ length: 120 }, (_, i) => ({
    ...data.entries[i % 9],
    game: {
      ...data.entries[i % 9].game,
      id: "demo-page" + i,
      title: "Arşiv " + i,
    },
  }));
  data.awards = [];
  data.ranking = data.entries.map((e) => e.game.id);
  await page.addInitScript(
    (d) => localStorage.setItem("gamecol.library.v1", JSON.stringify(d)),
    data,
  );
  await page.goto("/?view=collection");
  const items = page.locator(".vault-game");
  await expect(items.first()).toBeVisible();
  expect(await items.count()).toBeLessThan(120);
  await page.locator(".vault-more").scrollIntoViewIfNeeded();
  await expect.poll(() => items.count()).toBeGreaterThan(18);
  await page.getByLabel("Koleksiyonunda ara").fill("Arşiv 119");
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText("Arşiv 119");
});
