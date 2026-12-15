import { test, expect, Page } from "@playwright/test";

// A 3:1 transparent PNG stands in for an IGDB platform logo.
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAMAAAABCAYAAAAb4BS0AAAAD0lEQVR4nGP4//9/AwwDAEZOCniyIK52AAAAAElFTkSuQmCC",
  "base64",
);
async function brands(page: Page, images: "ok" | "fail") {
  await page.route("**/api/brands", (r) =>
    r.fulfill({
      json: {
        source: "igdb",
        platforms: {
          6: { imageId: "plpc", width: 300, height: 100, alpha: true },
        },
      },
    }),
  );
  await page.route("https://images.igdb.com/**", (r) =>
    images === "ok"
      ? r.fulfill({ body: png, contentType: "image/png" })
      : r.fulfill({ status: 404, body: "" }),
  );
}
async function openPicker(page: Page) {
  await page.goto("/");
  await page.getByLabel("Stray ekle", { exact: true }).first().click();
  const qa = page.getByRole("dialog", { name: "Hızlı ekle" });
  await qa.getByText("Kopya ekle").click();
  await qa.getByLabel("Sahiplik türü").selectOption("physical");
  await qa.locator(".picker-trigger").click();
  return qa;
}
const box = (page: Page, name: string) =>
  page.getByRole("option", { name }).locator(".brand-icon");
// Layout size, not the painted one: the popover scales in as it opens.
const size = (l: ReturnType<typeof box>) =>
  l.evaluate((e) => {
    const img = e.querySelector("img");
    return {
      w: (e as HTMLElement).offsetWidth,
      h: (e as HTMLElement).offsetHeight,
      iw: img?.offsetWidth ?? 0,
      ih: img?.offsetHeight ?? 0,
    };
  });

test("platform rows carry their own identity in one optical box", async ({
  page,
}) => {
  await brands(page, "ok");
  await openPicker(page);
  const pc = box(page, "PC");
  await expect(pc).toHaveAttribute("data-kind", "logo");
  const img = pc.locator("img");
  await expect(img).toHaveAttribute("src", /\/t_logo_med\/plpc\.png$/);
  const s = await size(pc);
  expect([s.w, s.h]).toEqual([44, 26]);
  expect(s.iw).toBeLessThanOrEqual(s.w);
  expect(s.ih).toBeLessThanOrEqual(s.h);
  expect(Math.abs(s.iw / s.ih - 3)).toBeLessThan(0.15);
  // A row without a logo keeps the column but adds nothing: its name speaks.
  const series = box(page, "Xbox Series X|S");
  await expect(series).toHaveAttribute("data-kind", "space");
  await expect(series).toHaveText("");
  // The name stays the accessible label; the identity is decoration.
  await expect(pc).toHaveAttribute("aria-hidden", "true");
});

test("a logo that fails to load leaves the same box, empty", async ({
  page,
}) => {
  await brands(page, "fail");
  await openPicker(page);
  const pc = box(page, "PC");
  await expect(pc).toHaveAttribute("data-kind", "space");
  await expect(pc).toHaveText("");
  const s = await size(pc);
  expect([s.w, s.h]).toEqual([44, 26]);
});

test("the registry is asked once, not per game", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/brands", (r) => {
    calls++;
    return r.fulfill({ json: { source: "none", platforms: {} } });
  });
  await page.goto("/?view=collection");
  await page.locator(".vault-game").first().click();
  await page.keyboard.press("Escape");
  await page.locator(".vault-game").nth(1).click();
  await page.waitForTimeout(300);
  expect(calls).toBeLessThanOrEqual(1);
});

test("without logos the picker and collection add no repeated marks", async ({
  page,
}) => {
  await page.route("**/api/brands", (r) =>
    r.fulfill({ json: { source: "none", platforms: {} } }),
  );
  await openPicker(page);
  await expect(page.locator(".picker-option").first()).toBeVisible();
  await expect(page.locator(".picker-option .brand-icon")).toHaveCount(0);
});
