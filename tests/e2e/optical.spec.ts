import { test, expect } from "@playwright/test";
import sharp from "sharp";
test("Chromium grid deformation changes only optical strength", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Chromium SVG renderer proof");
  await page.goto("/dev/optical-lab");
  const lens = page.getByTestId("proof-lens");
  await lens.scrollIntoViewIfNeeded();
  await expect(lens.locator(".optical-surface")).toHaveAttribute(
    "data-renderer",
    "svg-backdrop",
  );
  const strength = page.getByRole("slider", { name: "Kırılma testi" });
  async function capture(value: string) {
    await strength.fill(value);
    await expect(lens.locator("feDisplacementMap").first()).toHaveAttribute(
      "scale",
      String(Number(value)),
    );
    await page.waitForTimeout(200);
    return sharp(await lens.screenshot())
      .removeAlpha()
      .raw()
      .toBuffer();
  }
  const a = await capture("0"),
    b = await capture("48");
  let changed = 0;
  for (let i = 0; i < a.length; i += 3)
    if (
      Math.abs(a[i] - b[i]) +
        Math.abs(a[i + 1] - b[i + 1]) +
        Math.abs(a[i + 2] - b[i + 2]) >
      45
    )
      changed++;
  expect(changed).toBeGreaterThan(100);
  await page.getByLabel("CSS fallback'i zorla").check();
  await expect(lens.locator(".optical-surface")).toHaveAttribute(
    "data-renderer",
    "css-fallback",
  );
});
test("fast retargeting, reduced motion and responsive lab", async ({
  page,
}) => {
  await page.goto("/dev/optical-lab");
  const nav = page.getByRole("navigation", { name: "Optik test navigasyonu" });
  await nav.getByRole("button", { name: "Podyum" }).click();
  await nav.getByRole("button", { name: "İncelemeler" }).click();
  await nav.getByRole("button", { name: "Keşfet" }).click();
  const target = nav.getByRole("button", { name: "Koleksiyonum" });
  await target.click();
  await expect(target).toHaveAttribute("aria-current", "page");
  await expect
    .poll(async () =>
      Math.abs(
        (await target.boundingBox())!.x -
          (await nav.locator(".fluid-indicator").boundingBox())!.x,
      ),
    )
    .toBeLessThan(2);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await nav.getByRole("button", { name: "İncelemeler" }).click();
  await expect(nav.getByRole("button", { name: "İncelemeler" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width + 1);
  }
});
test("app dock uses fluid active geometry and dialog returns focus without scroll jump", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Mobil gezinme" });
  const collection = nav.getByRole("button", { name: "Koleksiyonum" });
  await collection.click();
  await expect(collection).toHaveAttribute("aria-current", "page");
  await expect
    .poll(async () =>
      Math.abs(
        (await collection.boundingBox())!.x -
          (await nav.locator(".fluid-indicator").boundingBox())!.x,
      ),
    )
    .toBeLessThan(2);
  const card = page.locator(".collection-grid .cover-button").first();
  await card.scrollIntoViewIfNeeded();
  const scroll = await page.evaluate(() => scrollY);
  await card.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(card).toBeFocused();
  expect(Math.abs((await page.evaluate(() => scrollY)) - scroll)).toBeLessThan(
    30,
  );
});
