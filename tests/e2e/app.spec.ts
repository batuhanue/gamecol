import { test, expect } from "@playwright/test";
test("collection edits persist, ranking moves, awards are custom", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Oyunu keşfet", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Oyunu keşfet", exact: true }).click();
  await page.getByRole("tab", { name: "Deneyimim" }).click();
  await page
    .locator(".notebook summary")
    .filter({ hasText: /İnceleme/ })
    .click();
  await page
    .getByRole("textbox", { name: "Bu oyun sende ne bıraktı?" })
    .fill("Test yolculuğu — kaydedilen kişisel inceleme.");
  await page
    .getByRole("spinbutton", { name: "Oynama sürem (saat)" })
    .fill("15");
  await page.getByRole("tab", { name: "Kopyam" }).click();
  await page.getByRole("button", { name: "Kopya ekle", exact: true }).click();
  await page.getByLabel("Sahiplik türü").selectOption("physical");
  // The trigger is named by its label and its value: "Çıkış platformu Seç".
  await page.getByRole("button", { name: "Çıkış platformu" }).click();
  await page.getByRole("option", { name: "PC", exact: true }).click();
  await page.getByText("Kutu içeriği ve kondisyon").click();
  await page
    .getByRole("combobox", { name: "Orijinal kutu", exact: true })
    .selectOption("present");
  await page.getByRole("button", { name: "Kopyayı kaydet" }).click();
  await expect(page.locator(".inventory-row")).toContainText("PC · Fiziksel");
  // The copy saved the whole draft: the slot reports it instead of offering
  // a second, empty save.
  const slot = page.locator(".detail-collection-button");
  await expect(slot).toHaveAccessibleName("Kaydedildi");
  await expect(slot).toHaveAttribute("aria-disabled", "true");
  await expect(
    page.getByRole("button", { name: "Değişiklikleri kaydet" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Kapat", exact: true }).click();
  await page.reload();
  await page
    .getByRole("navigation", { name: "Ana gezinme" })
    .getByRole("button", { name: "Topluluk", exact: true })
    .click();
  await page.getByRole("button", { name: "Profilim", exact: true }).click();
  await expect(
    page.getByText("Test yolculuğu — kaydedilen kişisel inceleme."),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Ana gezinme" })
    .getByRole("button", { name: "Podyum", exact: true })
    .click();
  await page.getByRole("tab", { name: "Benim sıralamam", exact: true }).click();
  await page
    .getByRole("button", { name: "Red Dead Redemption 2 yukarı" })
    .click();
  await expect(page.locator(".rank-game").first()).toContainText(
    "Red Dead Redemption 2",
  );
  await page.getByRole("tab", { name: "Törenim" }).click();
  await page
    .getByRole("button", { name: "Töreni başlat", exact: true })
    .click();
  await page.getByLabel("Aday oyun").selectOption("demo-ori");
  await page.getByRole("button", { name: "Aday ekle", exact: true }).click();
  await page.getByRole("button", { name: "Karar", exact: true }).click();
  await page.getByLabel("Kazanan oyun").selectOption("demo-ori");
  await page.getByRole("button", { name: "Kararı mühürle ve açıkla" }).click();
  await expect(
    page.getByText("Ödül kaydedildi", { exact: true }),
  ).toBeVisible();
});
test("search, add, filter, and remove operate on real state", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Oyun ara", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Oyun adı", exact: true })
    .fill("Stray");
  await page.getByRole("button", { name: /Stray.*2022/ }).click();
  await page
    .getByRole("button", { name: "Koleksiyonuma ekle", exact: true })
    .click();
  await page.getByRole("button", { name: "Ekle", exact: true }).click();
  await page.getByRole("button", { name: "Kapat", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Ana gezinme" })
    .getByRole("button", { name: "Koleksiyonum", exact: true })
    .click();
  await page
    .getByRole("searchbox", { name: "Koleksiyonunda ara" })
    .fill("Stray");
  await expect(page.locator(".collection-grid .game-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Stray ayrıntıları" }).click();
  await page.getByRole("button", { name: "Koleksiyondan kaldır" }).click();
  await page.getByRole("button", { name: "Evet, kaldır" }).click();
  await expect(page.getByText("Bu rafta eşleşme yok.")).toBeVisible();
});
test("settings, reduced effects and export work", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Görünümü özelleştir" }).click();
  await page.getByRole("button", { name: /Aurora.*Renklerin/ }).click();
  await page.getByRole("switch", { name: "Saydamlığı azalt" }).click();
  await expect(page.locator(".app")).toHaveClass(/theme-aurora.*opaque/);
  await page.getByRole("tab", { name: "Koleksiyon", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Dışa aktar" }).click();
  expect((await download).suggestedFilename()).toMatch(/gamecol.*json/);
  await page.getByRole("button", { name: "Kapat", exact: true }).click();
  await page.reload();
  await expect(page.locator(".app")).toHaveClass(/theme-aurora.*opaque/);
});
for (const size of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 1000 },
])
  test(`responsive ${size.width}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Oyunu keşfet", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
    if (size.width === 390) {
      await expect(
        page.getByRole("navigation", { name: "Mobil gezinme" }),
      ).toBeVisible();
      await page
        .getByRole("navigation", { name: "Mobil gezinme" })
        .getByRole("button", { name: "Koleksiyonum", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "Koleksiyonum", exact: true }),
      ).toBeVisible();
    }
    await page.getByRole("button", { name: "Hesap ve ayarlar" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
test("protected APIs deny anonymous writes and cross-site login", async ({
  request,
}) => {
  expect((await request.get("/api/library")).status()).toBe(401);
  expect(
    (
      await request.put("/api/library", {
        data: { data: {}, version: 0 },
        headers: { Origin: "https://evil.example" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/auth", {
        data: { password: "test" },
        headers: { Origin: "https://evil.example" },
      })
    ).status(),
  ).toBe(403);
  const games = await request.get("/api/games?q=Ori&mode=demo");
  expect(games.ok()).toBeTruthy();
  expect((await games.json()).source).toBe("demo");
});
