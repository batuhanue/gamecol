import { test, expect, Page } from "@playwright/test";
import { demoLibrary } from "../../src/lib/catalog";

type Struck = { f: number; lead: number };
// Count synthesized voices without changing the app: the page's own
// AudioContext is wrapped before any script runs. Each tone records its
// pitch and how far ahead of the audio clock it was scheduled.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __voices: number; __struck: Struck[] };
    w.__voices = 0;
    w.__struck = [];
    const Native = window.AudioContext;
    window.AudioContext = class extends Native {
      createOscillator() {
        w.__voices++;
        const osc = super.createOscillator(),
          start = osc.start.bind(osc);
        osc.start = (when = 0) => {
          w.__struck.push({
            f: osc.frequency.value,
            lead: when - this.currentTime,
          });
          start(when);
        };
        return osc;
      }
    };
  });
});
const voices = (page: Page) =>
  page.evaluate(() => (window as unknown as { __voices: number }).__voices);
const struck = (page: Page, f: number) =>
  page.evaluate(
    (f) =>
      (window as unknown as { __struck: Struck[] }).__struck.filter(
        (s) => Math.abs(s.f - f) < 0.5,
      ),
    f,
  );
// D6 bar of the dock, raised per section; D5 of the confirm bloom.
const dock = (step: number) => 1174.66 * step,
  confirmTone = 587.33;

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

test("the dock rings when the lens lands, at once without motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const nav = page.locator(".main-nav");
  await nav.getByRole("button", { name: "Koleksiyonum" }).click();
  await expect
    .poll(async () => (await struck(page, dock(9 / 8))).length)
    .toBe(1);
  // One strike per section change, timed to the lens, not the press.
  const [moving] = await struck(page, dock(9 / 8));
  expect(moving.lead).toBeGreaterThan(0.1);
  expect(moving.lead).toBeLessThan(0.3);

  await page.getByRole("button", { name: "Görünümü özelleştir" }).click();
  await page.getByRole("switch", { name: "Akışkan hareketler" }).click();
  await page.getByRole("button", { name: "Kapat", exact: true }).click();
  // The sheet's close sound keeps weaker cues back for one micro beat.
  await page.waitForTimeout(250);
  await nav.getByRole("button", { name: "İncelemeler" }).click();
  await expect
    .poll(async () => (await struck(page, dock(4 / 3))).length)
    .toBe(1);
  const [still] = await struck(page, dock(4 / 3));
  expect(still.lead).toBeLessThan(0.05);
});

test("success sounds on this device once storage accepts the save", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Stray ekle", { exact: true }).first().click();
  await page.getByRole("button", { name: "Ekle", exact: true }).click();
  await expect
    .poll(async () => (await struck(page, confirmTone)).length)
    .toBeGreaterThan(0);
});

test("a cloud draft stays silent until the server verifies it", async ({
  page,
}) => {
  const cloud = demoLibrary();
  let release: () => void = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route("**/api/auth", (r) =>
    r.fulfill({ json: { configured: true, authenticated: true, igdb: true } }),
  );
  await page.route("**/api/library", async (r) => {
    if (["PUT", "PATCH"].includes(r.request().method())) {
      await held;
      return r.fulfill({ json: { version: 3 } });
    }
    return r.fulfill({ json: { data: cloud, version: 2 } });
  });
  await page.goto("/?view=collection&game=demo-rdr2");
  const sheet = page.locator("dialog.detail-sheet");
  await sheet.getByRole("button", { name: "Favori" }).click();
  await sheet.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
  const slot = sheet.locator(".detail-collection-button");
  await expect(slot).toHaveAccessibleName("Yerel taslak");
  // The draft is local only: the press answers, the success bloom waits.
  await page.waitForTimeout(1500);
  expect(await struck(page, confirmTone)).toHaveLength(0);
  release();
  await expect(slot).toHaveAccessibleName("Buluta kaydedildi");
  await expect
    .poll(async () => (await struck(page, confirmTone)).length)
    .toBe(1);
});

// A cloud whose writes wait at a gate until the test lets each one through.
async function gatedCloud(page: Page) {
  const gates: (() => void)[] = [];
  await page.route("**/api/auth", (r) =>
    r.fulfill({ json: { configured: true, authenticated: true, igdb: true } }),
  );
  await page.route("**/api/library", async (r) => {
    if (!["PUT", "PATCH"].includes(r.request().method()))
      return r.fulfill({ json: { data: demoLibrary(), version: 2 } });
    const { version } = r.request().postDataJSON() as { version: number };
    await new Promise<void>((open) => gates.push(open));
    return r.fulfill({ json: { version: version + 1 } });
  });
  return gates;
}

test("saves that overlap ring once, when the latest one is verified", async ({
  page,
}) => {
  const gates = await gatedCloud(page);
  await page.goto("/?view=collection&game=demo-rdr2");
  const sheet = page.locator("dialog.detail-sheet"),
    slot = sheet.locator(".detail-collection-button"),
    favorite = sheet.getByRole("button", { name: "Favori" }),
    save = async () => {
      await favorite.click();
      await sheet
        .getByRole("button", { name: "Değişiklikleri kaydet" })
        .click();
    };
  await save();
  await expect.poll(() => gates.length).toBe(1);
  // A second change is saved while the first is still on its way.
  await save();
  gates.shift()!();
  // The server accepted an older version: the newer draft follows it.
  await expect.poll(() => gates.length).toBe(1);
  await expect(slot).toHaveAccessibleName("Yerel taslak");
  expect(await struck(page, confirmTone)).toHaveLength(0);
  gates.shift()!();
  await expect(slot).toHaveAccessibleName("Buluta kaydedildi");
  await expect
    .poll(async () => (await struck(page, confirmTone)).length)
    .toBe(1);
  // A later save is a new result and rings again, once it is verified.
  await save();
  await expect.poll(() => gates.length).toBe(1);
  await page.waitForTimeout(300);
  expect(await struck(page, confirmTone)).toHaveLength(1);
  gates.shift()!();
  await expect
    .poll(async () => (await struck(page, confirmTone)).length)
    .toBe(2);
});

test("a save that waits out a lost connection reports without a late chime", async ({
  page,
  context,
}) => {
  const gates = await gatedCloud(page);
  await page.goto("/?view=collection&game=demo-rdr2");
  const sheet = page.locator("dialog.detail-sheet"),
    slot = sheet.locator(".detail-collection-button");
  await context.setOffline(true);
  await sheet.getByRole("button", { name: "Favori" }).click();
  await sheet.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
  await expect(slot).toHaveAccessibleName("Yerel taslak");
  await page.waitForTimeout(300);
  // The connection returns long after the press; the status line speaks.
  await context.setOffline(false);
  await expect.poll(() => gates.length).toBe(1);
  gates.shift()!();
  await expect(slot).toHaveAccessibleName("Buluta kaydedildi");
  await page.waitForTimeout(300);
  expect(await struck(page, confirmTone)).toHaveLength(0);
});

test("only the person's travel keys tick: focus moved by code is silent", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("body").click({ position: { x: 4, y: 4 } });
  await page.keyboard.press("Tab");
  await expect.poll(() => voices(page)).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  const before = await voices(page);
  // The last key was a travel key, but this focus comes from the page.
  await page.evaluate(() =>
    document.querySelectorAll<HTMLElement>("main button")[2].focus(),
  );
  await page.waitForTimeout(200);
  expect(await voices(page)).toBe(before);
});

test("an arrow key on a tab list answers once, as the selection", async ({
  page,
}) => {
  await page.goto("/?view=collection&game=demo-rdr2");
  const tabs = page.getByRole("tablist", { name: "Oyun ayrıntıları" });
  await tabs.getByRole("tab", { selected: true }).focus();
  await page.waitForTimeout(300);
  const before = await voices(page),
    strikes = (await page.evaluate(
      () => (window as unknown as { __struck: Struck[] }).__struck.length,
    )) as number;
  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab", { selected: true })).toBeFocused();
  await page.waitForTimeout(300);
  // Focus and selection move together: one cue, the stronger one.
  const tones = await page.evaluate(
    (n) =>
      (window as unknown as { __struck: Struck[] }).__struck
        .slice(n)
        .map((s) => Math.round(s.f)),
    strikes,
  );
  expect(await voices(page)).toBeGreaterThan(before);
  // The selection's case body (410 Hz, slightly varied) and no glass skim.
  expect(tones.some((f) => f > 395 && f < 425)).toBe(true);
  expect(tones.filter((f) => f > 2200 && f < 2500)).toHaveLength(0);
});
