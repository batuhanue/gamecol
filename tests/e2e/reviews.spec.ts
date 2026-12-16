import { test, expect } from "@playwright/test";
test("review entry points open the editor with the selected text", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?view=journal&u=me");
  const first = page.locator(".journal-card").first();
  const text = await first.locator(".journal-body p").innerText();
  await first.getByText("İncelemeyi düzenle").click();
  const editor = page.getByLabel("Bu oyun sende ne bıraktı?");
  await expect(editor).toHaveValue(text);
  await expect(editor).toBeInViewport();
  await page.keyboard.press("Escape");
  await page.getByText("İnceleme yaz", { exact: true }).click();
  await page.locator(".review-picker button").first().click();
  await expect(editor).toBeInViewport();
});
