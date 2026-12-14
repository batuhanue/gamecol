import { test, expect } from "@playwright/test";
for (const width of [390, 1440])
  test("one stable navigation at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const selector = width < 768 ? ".bottom-nav" : ".main-nav";
    const shell = page.locator(selector);
    await expect(shell).toBeVisible();
    const node = await shell.elementHandle();
    const bounds = await shell.boundingBox();
    if (width < 768) expect(bounds!.y + bounds!.height).toBe(828);
    const items = shell.locator("button");
    const labels = ["Keşfet", "Koleksiyonum", "İncelemeler", "Podyum"];
    for (const [i, label] of labels.entries()) {
      await expect(items.nth(i)).toHaveAccessibleName(label);
      await items.nth(i).click();
      await expect(items.nth(i)).toHaveAttribute("aria-current", "page");
      expect(await node!.evaluate((n) => n.isConnected)).toBeTruthy();
      expect(await shell.boundingBox()).toEqual(bounds);
    }
  });
