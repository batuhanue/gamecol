import { expect, test } from "@playwright/test";

test("mobile reference detail has working media, statistics and journal views", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?view=collection&game=demo-rdr2");
  const detail = page.getByRole("dialog", { name: "Red Dead Redemption 2" });
  await expect(detail).toBeVisible();
  await expect
    .poll(async () => Math.round((await detail.boundingBox())!.width))
    .toBe(390);
  await expect(
    detail.getByRole("navigation", { name: "Oyun ayrıntısı gezinme" }),
  ).toBeVisible();
  await detail.getByRole("tab", { name: "İçerikler" }).click();
  await expect(
    detail.getByRole("heading", { name: "Medya", exact: true }),
  ).toBeVisible();
  await expect(detail.locator(".detail-media .screenshot-row img")).toHaveCount(
    3,
  );
  await detail.getByRole("tab", { name: "İstatistikler" }).click();
  await expect(
    detail.getByRole("heading", { name: "Oyun İstatistiklerim" }),
  ).toBeVisible();
  await expect(
    detail.getByText("Unutulmaz hikâye", { exact: true }),
  ).toBeVisible();
  await detail.getByRole("tab", { name: "Deneyimim" }).click();
  await expect(
    detail.getByRole("heading", { name: "Oynama geçmişim" }),
  ).toBeVisible();
});

test("ceremony restores its active category and decision step after reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?view=podium");
  await page
    .getByRole("button", { name: "Töreni başlat", exact: true })
    .click();
  await page.getByLabel("Aday oyun").selectOption("demo-ori");
  await page.getByRole("button", { name: "Aday ekle", exact: true }).click();
  await page.getByRole("tab", { name: "Karar", exact: true }).click();
  await page.reload();
  await page
    .getByRole("button", { name: "Törene devam et", exact: true })
    .click();
  await expect(
    page.getByRole("tab", { name: "Karar", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(page.getByLabel("Kazanan oyun")).toContainText(
    "Ori and the Will of the Wisps",
  );
});
