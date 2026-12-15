import { test, expect, Page } from "@playwright/test";

// Count synthesized voices without changing the app: the page's own
// AudioContext is wrapped before any script runs.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __voices: number };
    w.__voices = 0;
    const Native = window.AudioContext;
    window.AudioContext = class extends Native {
      createOscillator() {
        w.__voices++;
        return super.createOscillator();
      }
    };
  });
});
const voices = (page: Page) =>
  page.evaluate(() => (window as unknown as { __voices: number }).__voices);

test("interface sounds follow navigation and stay off when turned off", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const nav = page.locator(".main-nav");
  await nav.getByRole("button", { name: "Koleksiyonum" }).click();
  await expect.poll(() => voices(page)).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Görünümü özelleştir" }).click();
  const toggle = page.getByRole("switch", { name: "Arayüz sesleri" });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  const volume = page.getByRole("slider", { name: "Ses düzeyi" });
  await expect(volume).toHaveValue("0.5");
  await volume.fill("0.8");
  await expect(page.getByText("%80")).toBeVisible();

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(volume).toBeHidden();
  expect(
    JSON.parse(
      (await page.evaluate(() => localStorage.getItem("ludex.sound.v1"))) ||
        "{}",
    ),
  ).toEqual({ enabled: false, volume: 0.8 });
  await page.getByRole("button", { name: "Kapat", exact: true }).click();
  await page.waitForTimeout(200);
  const before = await voices(page);
  await nav.getByRole("button", { name: "İncelemeler" }).click();
  await expect(
    nav.getByRole("button", { name: "İncelemeler" }),
  ).toHaveAttribute("aria-current", "page");
  await page.waitForTimeout(300);
  expect(await voices(page)).toBe(before);

  await page.reload();
  await page.getByRole("button", { name: "Görünümü özelleştir" }).click();
  await expect(
    page.getByRole("switch", { name: "Arayüz sesleri" }),
  ).toHaveAttribute("aria-checked", "false");
});

test("keyboard travel ticks without blocking focus", async ({ page }) => {
  await page.goto("/");
  await page.locator("body").click({ position: { x: 4, y: 4 } });
  const start = await voices(page);
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(80);
  }
  await expect.poll(() => voices(page)).toBeGreaterThan(start);
  await expect(page.locator(":focus")).toHaveCount(1);
});
