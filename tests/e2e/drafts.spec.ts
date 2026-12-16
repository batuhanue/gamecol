import { test, expect } from "@playwright/test";
import { demoLibrary } from "../../src/lib/catalog";
import { makeDraft, draftKey } from "../../src/lib/drafts";
test("stale draft survives reload and does not write cloud", async ({
  page,
}) => {
  let writes = 0;
  const cloud = demoLibrary(),
    draft = demoLibrary();
  draft.entries[0].review = "Unsent local journal";
  await page.addInitScript(({ key, data }) => localStorage.setItem(key, data), {
    key: draftKey,
    data: JSON.stringify(makeDraft(draft, 1)),
  });
  await page.route("**/api/auth", (r) =>
    r.fulfill({ json: { configured: true, authenticated: true, igdb: true } }),
  );
  await page.route("**/api/library", (r) => {
    if (["PUT", "PATCH"].includes(r.request().method())) {
      writes++;
      return r.fulfill({ status: 409, json: { error: "conflict" } });
    }
    return r.fulfill({ json: { data: cloud, version: 2 } });
  });
  await page.goto("/");
  await expect(
    page.getByText("Başka cihazda değişiklik var.", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Ana gezinme" })
    .getByRole("button", { name: "Topluluk" })
    .click();
  await page.getByRole("button", { name: "Profilim", exact: true }).click();
  await expect(page.getByText("Unsent local journal")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Unsent local journal")).toBeVisible();
  expect(writes).toBe(0);
});
test("failed save retains pending draft and same-version refresh recovers it", async ({
  page,
}) => {
  const cloud = demoLibrary(),
    draft = demoLibrary();
  draft.entries[0].review = "Pending review";
  let writes = 0;
  await page.addInitScript(
    ({ key, data }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, data);
    },
    { key: draftKey, data: JSON.stringify(makeDraft(draft, 2)) },
  );
  await page.route("**/api/auth", (r) =>
    r.fulfill({ json: { configured: true, authenticated: true, igdb: true } }),
  );
  await page.route("**/api/library", (r) => {
    if (["PUT", "PATCH"].includes(r.request().method())) {
      writes++;
      return r.fulfill({
        status: 503,
        json: { error: "Test network failure" },
      });
    }
    return r.fulfill({ json: { data: cloud, version: 2 } });
  });
  await page.goto("/");
  await expect(
    page.getByText("Test network failure Yerel taslak korunuyor."),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("navigation", { name: "Ana gezinme" })
    .getByRole("button", { name: "Topluluk" })
    .click();
  await page.getByRole("button", { name: "Profilim", exact: true }).click();
  await expect(page.getByText("Pending review")).toBeVisible();
  expect(writes).toBeGreaterThan(0);
});
test("cloud discovery failure does not display demo hero or silently substitute demo results", async ({
  page,
}) => {
  const { emptyLibrary } = await import("../../src/lib/model");
  await page.route("**/api/auth", (r) =>
    r.fulfill({ json: { configured: true, authenticated: true, igdb: true } }),
  );
  await page.route("**/api/library", (r) =>
    r.fulfill({ json: { data: emptyLibrary(), version: 0 } }),
  );
  await page.route("**/api/games?**", (r) =>
    r.fulfill({ status: 503, json: { error: "Katalog servis testi" } }),
  );
  await page.route("**/api/discover?**", (r) =>
    r.fulfill({ status: 503, json: { error: "Katalog servis testi" } }),
  );
  await page.goto("/");
  await expect(page.locator(".empty-live")).toContainText(
    "Katalog servis testi",
  );
  await expect(page.locator(".game-shelf .game-card")).toHaveCount(0);
  await expect(page.locator(".editorial-card")).toHaveCount(0);
});
