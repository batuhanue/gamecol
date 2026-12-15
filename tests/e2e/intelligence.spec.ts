import { mockFeed } from "./feed";
import { test, expect } from "@playwright/test";
import { fixtures } from "../catalog-fixtures";
import { mapGame } from "../../src/lib/igdb-client";
import {
  newEntry,
  emptyLibrary,
  withCopies,
  copySchema,
} from "../../src/lib/model";
test("18 normalized records display their own release platforms and no implied ownership", async ({
  page,
}) => {
  const lib = emptyLibrary();
  lib.entries = fixtures.map((g) => newEntry(mapGame(g)));
  lib.ranking = lib.entries.map((e) => e.game.id);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(
    (d) => localStorage.setItem("gamecol.library.v1", JSON.stringify(d)),
    lib,
  );
  await page.goto("/?view=collection");
  await expect(page.locator(".vault-game")).toHaveCount(18);
  for (const e of lib.entries) {
    await page
      .getByRole("button", { name: e.game.title + " ayrıntıları", exact: true })
      .click();
    const modal = page.locator(".detail-sheet");
    // Release platforms are the record's own, as a grid grouped by family.
    const cells = modal.locator(".catalog-facts .platform-grid li");
    if (e.game.platformInfo?.length) {
      await expect(cells).toHaveCount(new Set(e.game.platforms).size);
      expect((await cells.allTextContents()).sort()).toEqual(
        [...new Set(e.game.platforms)].sort(),
      );
    } else {
      await expect(cells).toHaveCount(0);
      await expect(modal.locator(".catalog-facts dd").first()).toHaveText(
        e.game.platforms.join(" · ") || "Belirtilmedi",
      );
    }
    // No ownership is implied by a release platform.
    await expect(
      modal
        .locator(".catalog-facts dl > div", { hasText: "Sahip olduklarım" })
        .locator("dd"),
    ).toHaveText("Kayıt yok");
    await page.keyboard.press("Escape");
  }
});
test("edition is bound to one release, removal preserves review and rating", async ({
  page,
}) => {
  const lib = emptyLibrary(),
    game = mapGame(fixtures[0]);
  game.editions = [{ id: 90, title: "Collector", platforms: [6] }];
  const e = { ...newEntry(game), rating: 0, review: "Archived review" };
  lib.entries = [e];
  lib.ranking = [game.id];
  await page.addInitScript((d) => {
    if (!localStorage.getItem("gamecol.library.v1"))
      localStorage.setItem("gamecol.library.v1", JSON.stringify(d));
  }, lib);
  await page.goto("/?view=collection");
  await page.locator(".vault-copy").click();
  await page.getByRole("button", { name: "Kopya ekle", exact: true }).click();
  const sheet = page.locator(".micro-sheet");
  await sheet.getByLabel("Sahiplik türü").selectOption("digital");
  await expect(sheet.getByText("Kutu içeriği ve kondisyon")).toHaveCount(0);
  const trigger = sheet.getByRole("button", { name: "Çıkış platformu" });
  await trigger.click();
  await sheet.getByRole("option", { name: "PC", exact: true }).click();
  await sheet
    .getByRole("combobox", { name: "Baskı", exact: true })
    .selectOption("90");
  await trigger.click();
  await expect(
    sheet.getByRole("option", { name: "PC", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await sheet.getByRole("option", { name: "Xbox One" }).click();
  await expect(sheet.getByText("Collector")).toHaveCount(0);
  await sheet.getByRole("button", { name: "Kopyayı kaydet" }).click();
  await page.locator(".inventory-row").click();
  await sheet.getByText("Bu kopyayı kaldır").click();
  await sheet.getByText("Kaldırmayı onayla").click();
  await expect(page.locator(".inventory-row")).toHaveCount(0);
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("gamecol.library.v1")!).entries[0],
  );
  expect(saved).toMatchObject({
    copies: [],
    format: null,
    platform: "",
    rating: 0,
    review: "Archived review",
  });
});
test("the platform picker chooses by catalog ID, not by spelling, and Escape closes only the picker", async ({
  page,
}) => {
  const lib = emptyLibrary(),
    game = mapGame(fixtures[0]);
  // Saved under the provider's long name; the catalog now calls it "PC".
  const e = withCopies(newEntry(game), [
    copySchema.parse({
      id: "c1",
      platform: "PC (Microsoft Windows)",
      platformId: 6,
      ownership: "digital",
    }),
  ]);
  lib.entries = [e];
  lib.ranking = [game.id];
  await page.addInitScript((d) => {
    if (!localStorage.getItem("gamecol.library.v1"))
      localStorage.setItem("gamecol.library.v1", JSON.stringify(d));
  }, lib);
  await page.goto("/?view=collection");
  await page.locator(".vault-copy").click();
  await page.locator(".inventory-row").click();
  const sheet = page.locator(".micro-sheet");
  const trigger = sheet.getByRole("button", { name: "Çıkış platformu" });
  await expect(trigger).toHaveAccessibleName("Çıkış platformu PC");
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const list = sheet.getByRole("listbox", { name: "Çıkış platformu" });
  await expect(list.getByRole("option", { selected: true })).toHaveText(/^PC/);
  await sheet.getByLabel("Platform ara").fill("zz");
  await expect(sheet.getByRole("status")).toHaveText(
    "Eşleşen çıkış platformu yok.",
  );
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(sheet).toBeVisible();
});
test("account refresh previews changes without saving, keeps personal fields on apply", async ({
  page,
}) => {
  const lib = emptyLibrary(),
    game = mapGame(fixtures[0]);
  lib.entries = [
    {
      ...newEntry({ ...game, profile: "summary", title: "Old" }),
      review: "Personal",
      rating: 0,
    },
  ];
  lib.ranking = [game.id];
  const writes: unknown[] = [];
  await page.route("**/api/auth", (r) =>
    r.fulfill({ json: { configured: true, authenticated: true, igdb: true } }),
  );
  await page.route("**/api/library", (r) => {
    if (r.request().method() === "GET")
      return r.fulfill({ json: { data: lib, version: 3 } });
    writes.push(r.request().postDataJSON());
    return r.fulfill({ json: { version: 4 } });
  });
  await page.route("**/api/games?*", (r) =>
    r.fulfill({
      json: {
        games: [game],
        source: "igdb",
        trending: [game],
        recent: [],
        upcoming: [],
      },
    }),
  );
  await mockFeed(page, { trending: [game] });
  await page.route("**/api/artwork?*", (r) => r.fulfill({ json: { art: {} } }));
  await page.goto("/");
  await page.getByLabel("Hesap ve ayarlar").click();
  await page.getByRole("tab", { name: "Koleksiyon", exact: true }).click();
  await page.getByText("Künyeleri karşılaştır").click();
  await expect(page.getByText(/1 değişiklik · 0/)).toBeVisible();
  expect(writes).toHaveLength(0);
  await page.getByText("Yedekle ve künyeleri güncelle").click();
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0]).toMatchObject({
    entry: {
      rating: 0,
      review: "Personal",
      game: { id: game.id, title: game.title },
    },
  });
});
