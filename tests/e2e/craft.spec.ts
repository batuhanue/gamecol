import { test, expect, type Page } from "@playwright/test";
// Fine Craft: local tabs follow the W3C tabs pattern, a workflow is not a
// tab strip, and a sheet has a lifecycle (opening, open, dismissing, closed).

async function arrows(page: Page, list: string, names: string[]) {
  const tablist = page.getByRole("tablist", { name: list });
  const tab = (name: string) => tablist.getByRole("tab", { name, exact: true });
  await tab(names[0]).focus();
  for (const [key, to] of [
    ["ArrowRight", names[1]],
    ["End", names.at(-1)!],
    ["ArrowRight", names[0]],
    ["ArrowLeft", names.at(-1)!],
    ["Home", names[0]],
  ] as const) {
    await page.keyboard.press(key);
    await expect(tab(to)).toBeFocused();
    await expect(tab(to)).toHaveAttribute("aria-selected", "true");
    await expect(tab(to)).toHaveAttribute("tabindex", "0");
    // The panel names the tab that shows it.
    await expect(page.getByRole("tabpanel", { name: to })).toBeVisible();
  }
  await expect(tablist.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);
}

test("detail and settings tabs follow the W3C tabs pattern", async ({
  page,
}) => {
  await page.goto("/?view=collection&game=demo-rdr2");
  await expect(page.getByRole("dialog")).toBeVisible();
  await arrows(page, "Oyun ayrıntıları", [
    "Genel Bakış",
    "İçerikler",
    "İstatistikler",
    "Deneyimim",
    "Kopyam",
    "Görseller",
  ]);
  // Tab leaves the strip for the panel, not for the next tab.
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("tab", { name: "İçerikler", exact: true }),
  ).not.toBeFocused();
  await page.keyboard.press("Escape");
  await page.getByLabel("Hesap ve ayarlar").click();
  await arrows(page, "Ayarlar", ["Görünüm", "Koleksiyon", "Hesap"]);
});

test("ceremony steps are a workflow with a current step, not tabs", async ({
  page,
}) => {
  await page.goto("/?view=podium");
  await page.locator(".category-tile").first().click();
  const steps = page.getByRole("group", { name: "Tören adımları" });
  await expect(steps.getByRole("tab")).toHaveCount(0);
  await expect(
    steps.getByRole("button", { name: "Adaylar", exact: true }),
  ).toHaveAttribute("aria-current", "step");
  await expect(
    steps.getByRole("button", { name: "Ödül", exact: true }),
  ).toBeDisabled();
});

test("a sheet arrives before its backdrop listens, and leaves without a trace", async ({
  page,
}) => {
  await page.goto("/");
  // The tail of the press that opened it lands on the backdrop: ignored.
  const early = await page.evaluate(async () => {
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    document
      .querySelector<HTMLElement>('[aria-label="Hesap ve ayarlar"]')!
      .click();
    await wait(30);
    const d = document.querySelector<HTMLDialogElement>("dialog[open]")!;
    const state = d.dataset.state;
    d.dispatchEvent(
      new MouseEvent("click", { bubbles: true, clientX: 2, clientY: 2 }),
    );
    await wait(30);
    return { state, open: d.isConnected && d.open };
  });
  expect(early).toEqual({ state: "opening", open: true });
  const sheet = page.getByRole("dialog", { name: "Kişiselleştir" });
  await expect(sheet).toHaveAttribute("data-state", "open");
  // Once open, the backdrop closes it.
  await page.mouse.click(2, 2);
  await expect(sheet).toHaveCount(0);
  // The exit is drawn by a layer that nothing can find or reach.
  await page.evaluate(() => {
    const seen: object[] = [];
    (window as unknown as { seen: object[] }).seen = seen;
    new MutationObserver((list) => {
      for (const m of list)
        for (const n of m.addedNodes)
          if (n instanceof HTMLElement && n.classList.contains("sheet-exit"))
            seen.push({
              hidden: n.getAttribute("aria-hidden"),
              shadow: n.shadowRoot,
              text: n.textContent,
              top: n.matches(":popover-open"),
            });
    }).observe(document.body, { subtree: true, childList: true });
  });
  const opener = page.getByLabel("Hesap ve ayarlar");
  await opener.click();
  await expect(sheet).toHaveAttribute("data-state", "open");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(opener).toBeFocused();
  expect(
    await page.evaluate(() => (window as unknown as { seen: object[] }).seen),
  ).toEqual([{ hidden: "true", shadow: null, text: "", top: true }]);
  await expect(page.locator(".sheet-exit")).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => document.body.style.overflow))
    .toBe("");
});

test("without motion a sheet opens and closes at once", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "gamecol.appearance.v1",
      JSON.stringify({ motion: false, opaque: false, background: "dynamic" }),
    ),
  );
  await page.goto("/");
  await page.getByLabel("Hesap ve ayarlar").click();
  const sheet = page.getByRole("dialog", { name: "Kişiselleştir" });
  await expect(sheet).toHaveAttribute("data-state", "open");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(page.locator(".sheet-exit")).toHaveCount(0);
});

test("the lens stretches by width, never by scale, and the nav stays live while it moves", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?view=discover");
  const nav = page.getByRole("navigation", { name: "Ana gezinme" });
  const lens = nav.locator(".fluid-indicator");
  await expect(lens).toHaveCSS("opacity", "1");
  const frames = page.evaluate(
    () =>
      new Promise<{ scale: number; width: number; rest: number }[]>((done) => {
        const el = document.querySelector<HTMLElement>(
            'nav[aria-label="Ana gezinme"] .fluid-indicator',
          )!,
          out: { scale: number; width: number; rest: number }[] = [],
          t0 = performance.now();
        const tick = () => {
          const m = new DOMMatrix(getComputedStyle(el).transform);
          out.push({
            scale: Math.hypot(m.a, m.b),
            width: el.getBoundingClientRect().width,
            rest: Number(el.dataset.rest),
          });
          if (performance.now() - t0 < 700) requestAnimationFrame(tick);
          else done(out);
        };
        requestAnimationFrame(tick);
      }),
  );
  const buttons = nav.locator(":scope > button");
  await buttons.nth(3).click();
  // A second press lands mid-flight on another item and is taken at once.
  await buttons.nth(1).click();
  await expect(buttons.nth(1)).toHaveAttribute("aria-current", "page");
  const seen = await frames;
  expect(seen.every((f) => Math.abs(f.scale - 1) < 1e-6)).toBe(true);
  // It really changed width on the way.
  expect(new Set(seen.map((f) => Math.round(f.width))).size).toBeGreaterThan(3);
  const target = await buttons.nth(1).boundingBox();
  await expect
    .poll(async () =>
      Math.abs((await lens.boundingBox())!.width - target!.width),
    )
    .toBeLessThan(1);
});
