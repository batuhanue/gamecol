import { expect, test } from "@playwright/test";
test("search quick add has explicit platform, cancellation and one confirmed copy", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Oyun ara", exact: true }).click();
  await page.getByLabel("Oyun adı", { exact: true }).fill("Stray");
  const add = page
    .locator(".search-results")
    .getByLabel("Stray ekle", { exact: true });
  await add.click();
  const sheet = page.getByRole("dialog", { name: "Hızlı ekle" });
  await sheet.getByText("Kopya ekle").click();
  await sheet.getByLabel("Sahiplik türü").selectOption("physical");
  const confirm = sheet.getByRole("button", { name: "Ekle", exact: true });
  await expect(confirm).toBeDisabled();
  const trigger = sheet.getByRole("button", { name: "Çıkış platformu" });
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(add).toBeVisible();
  await add.click();
  await sheet.getByText("Kopya ekle").click();
  await sheet.getByLabel("Sahiplik türü").selectOption("physical");
  await trigger.click();
  await sheet.getByLabel("Platform ara").fill("pc");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await confirm.click();
  await expect(sheet).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => document.body.style.overflow))
    .toBe("");
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("gamecol.library.v1")!).entries.filter(
      (e: { game: { title: string } }) => e.game.title === "Stray",
    ),
  );
  expect(saved).toHaveLength(1);
  expect(saved[0].copies).toMatchObject([
    { platform: "PC", ownership: "physical" },
  ]);
});
test("discovery card can track a game without ownership", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Stray ekle", { exact: true }).first().click();
  await page.getByRole("button", { name: "Ekle", exact: true }).click();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("gamecol.library.v1")!).entries.at(-1),
  );
  expect(saved.game.title).toBe("Stray");
  expect(saved.copies).toEqual([]);
  expect(saved.platform).toBe("");
  expect(saved.format).toBeNull();
});
