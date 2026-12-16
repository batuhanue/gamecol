import { test, expect, type Page } from "@playwright/test";
import { demoLibrary } from "../../src/lib/catalog";
import { copySchema, withCopies } from "../../src/lib/model";

async function load(page: Page, data = demoLibrary()) {
  await page.addInitScript((lib) => {
    if (!localStorage.getItem("gamecol.library.v1"))
      localStorage.setItem("gamecol.library.v1", JSON.stringify(lib));
  }, data);
  await page.goto("/?view=collection");
  await expect(page.locator(".vault-game").first()).toBeVisible();
}

test("toolbar, logo slots and covers keep their geometry at eight widths", async ({
  page,
}) => {
  const lib = demoLibrary();
  lib.entries = lib.entries.map((e, i) =>
    withCopies(e, [
      copySchema.parse({
        id: "slot" + i,
        platform: ["PC", "Nintendo Switch", "PlayStation 4"][i % 3],
        ownership: "physical",
      }),
    ]),
  );
  await load(page, lib);
  for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    const heights = await page
      .locator(".vault-bar > *")
      .evaluateAll((es) => es.map((e) => e.clientHeight + 2));
    expect(heights).toEqual(Array(5).fill(width < 768 ? 44 : 40));
    const slots = await page
      .locator(".vault-platforms .brand-icon")
      .evaluateAll((es) =>
        es.map((e) => {
          const box = e.getBoundingClientRect();
          return [
            box.width,
            box.height,
            Math.round(
              e.nextElementSibling!.getBoundingClientRect().left - box.right,
            ),
          ];
        }),
      );
    expect(slots.length).toBeGreaterThan(1);
    expect(new Set(slots.map((s) => s.join("/"))).size).toBe(1);
    const frame = await page
      .locator(".vault-game .poster-frame")
      .first()
      .boundingBox();
    expect(frame!.width / frame!.height).toBeCloseTo(0.75, 2);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
test("recorded progress, zero rating, notes and session survive a journal save", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 710 });
  await load(page);
  await page
    .getByRole("button", { name: /Red Dead Redemption 2 puanım/ })
    .click();
  await page.getByLabel("Hassas puan").fill("8.7");
  await expect(page.locator("#rating")).toHaveValue("8.7");
  await page.getByText("Puanı kaldır", { exact: true }).click();
  await expect(page.locator("#rating")).toHaveAttribute(
    "aria-valuetext",
    "Puanlanmadı",
  );
  await page.getByLabel("Hassas puan").fill("0");
  await page.getByLabel("İlerleme (%)").fill("71");
  await page.getByLabel("Başlama tarihi").fill("2025-09-13");
  await page.locator(".notebook .writing summary").first().click();
  await page.getByLabel("Kişisel notlar").fill("Göle dönüş");
  await page.getByText("Oturum kaydet", { exact: true }).click();
  await page.getByLabel("Oturum notu").fill("Kamp");
  await page.getByRole("button", { name: "Oturum ekle" }).click();
  await expect(page.locator(".play-row")).toContainText("Kamp");
  expect(
    await page
      .locator(".detail-panel")
      .evaluate((e) => e.scrollWidth - e.clientWidth),
  ).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
  await expect(page.locator(".detail-collection-button")).toHaveText(
    "Kaydedildi",
  );
  await page.goto("/?view=collection&game=demo-rdr2");
  await page.getByRole("tab", { name: "Deneyimim" }).click();
  await expect(page.locator(".notebook blockquote")).toHaveText("Göle dönüş");
  await expect(page.locator(".play-row")).toContainText("Kamp");
  await expect(page.getByLabel("Hassas puan")).toHaveValue("0");
  await expect(page.locator(".journey progress")).toHaveAttribute(
    "value",
    "71",
  );
  await expect(page.getByLabel("Başlama tarihi")).toHaveValue("2025-09-13");
});
test("portfolio handles missing, portrait and landscape artwork with proportional times", async ({
  page,
}) => {
  const lib = demoLibrary();
  const [a, b, c] = lib.entries;
  Object.assign(a.game, {
    hero: "",
    cover: "",
    logo: undefined,
    genre: "",
    developer: "",
    summary: "",
    year: null,
    title: "Orman ".repeat(20).trim(),
  });
  Object.assign(b.game, {
    hero: "",
    logo: undefined,
    playTime: { hastily: 1800, normally: 3600, completely: 7200, count: 0 },
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await load(page, lib);
  for (const [entry, kind] of [
    [a, ".unavailable"],
    [b, ".portrait"],
    [c, ""],
  ] as const) {
    await page
      .getByRole("button", {
        name: entry.game.title + " ayrıntıları",
        exact: true,
      })
      .click();
    const sheet = page.locator("dialog.detail-sheet");
    await expect(sheet.locator(".scene-current" + kind)).toBeAttached();
    if (entry === b) {
      expect(
        await page
          .locator(".duration-track i")
          .evaluateAll((es) => es.map((e) => (e as HTMLElement).style.width)),
      ).toEqual(["25%", "50%", "100%"]);
      await expect(sheet.getByText(/0 gönderim/)).toBeVisible();
    }
    expect(
      await sheet.evaluate((e) => e.scrollWidth - e.clientWidth),
    ).toBeLessThanOrEqual(1);
    await page.keyboard.press("Escape");
  }
});

test("series and similar shelves use known catalogue identities without guessing by name", async ({
  page,
}) => {
  const lib = demoLibrary();
  const [a, b, c] = lib.entries;
  a.game.collections = ["Raf testi"];
  b.game.collections = ["Raf testi"];
  c.game.collections = ["Farklı seri"];
  b.game.igdbId = 90001;
  c.game.igdbId = 90002;
  a.game.relations = [
    { type: "similar", id: 90002, title: c.game.title },
    { type: "similar", id: 90003, title: "Dış kayıt" },
  ];
  await load(page, lib);
  await page
    .getByRole("button", { name: a.game.title + " ayrıntıları", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Aynı seriden" }),
  ).toContainText(b.game.title);
  await expect(
    page.getByRole("region", { name: "Benzer oyunlar" }),
  ).toContainText(c.game.title);
  await page.locator(".other-games summary").click();
  await expect(page.locator(".other-games")).toContainText("Dış kayıt");
});
test("a sparse archive and past releases remain readable when a custom cover fails", async ({
  page,
}) => {
  const lib = demoLibrary();
  const game = lib.entries[0].game;
  game.title = "Grand Theft Auto V";
  game.hero = "";
  const cover = "https://cdn2.steamgriddb.com/grid/missing.webp";
  lib.entries[0].artwork = { steamGridId: 1, cover };
  await page.route(cover, (r) => r.fulfill({ status: 404, body: "" }));
  await load(page, lib);
  const button = page.getByRole("button", {
    name: "Grand Theft Auto V ayrıntıları",
    exact: true,
  });
  await expect(button.locator("img")).toHaveAttribute("src", game.cover);
  await expect(button.locator("img")).toHaveAttribute("data-loaded", "true");
  await expect(button.locator("img")).toHaveCSS("object-fit", "contain");
});
