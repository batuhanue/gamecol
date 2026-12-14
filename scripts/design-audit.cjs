const { demoLibrary } = require("../src/lib/catalog.ts");
const fs = require("node:fs");
const [dir, engine, ...widths] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const sizes = {
  320: 700,
  390: 844,
  430: 932,
  768: 1024,
  1024: 768,
  1280: 800,
  1440: 900,
  1920: 1080,
};
(async () => {
  const b = await require("playwright")[engine].launch();
  const audit = async (width) => {
    const p = await b.newPage({
      viewport: { width, height: sizes[width] },
      hasTouch: width < 900,
    });
    p.setDefaultTimeout(20000);
    p.on("pageerror", (e) => console.error(width, e.message.slice(0, 140)));
    await p.route("**/api/**", (r) =>
      r.fulfill({
        json:
          new URL(r.request().url()).pathname === "/api/auth"
            ? { authenticated: false, google: true }
            : [],
      }),
    );
    await p.route("https://**", (r) => r.abort());
    const go = async (view) => {
      await p.goto("http://127.0.0.1:3210/?view=" + view);
      await p.waitForSelector("main");
      await p.waitForTimeout(320);
    };
    const shot = async (name) => {
      await p.waitForTimeout(360);
      const values = await p.evaluate(() => {
        const rect = (s) => {
          const el = [...document.querySelectorAll(s)].find(
            (e) => e.clientHeight,
          );
          if (!el) return null;
          const b = el.getBoundingClientRect();
          return [b.x, b.y, b.width, b.height].map(Math.round);
        };
        return {
          overflow: Math.max(
            0,
            ...[
              document.documentElement,
              ...document.querySelectorAll("dialog[open],nav"),
            ].map((e) => e.scrollWidth - e.clientWidth),
          ),
          nav: rect(".main-nav,.bottom-nav"),
          first: rect(
            ".vault-game,.continue-card,.category-tile,.journal-card",
          ),
          hero: rect(".hero,.ceremony-hero"),
          logo: rect(".brand"),
        };
      });
      console.log(JSON.stringify({ width, name, ...values }));
      await p.screenshot({
        path: dir + "/" + width + "-" + name + ".png",
        animations: "disabled",
      });
    };
    const tab = (name) => p.getByRole("tab", { name, exact: true }).click();
    const full = [390, 1440].includes(width) && engine === "chromium";
    try {
      await go("discover");
      await shot("01-home");
      if (full) {
        await p
          .locator(".continue-card")
          .first()
          .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
        await shot("02-shelf");
      }
      await go("collection");
      await p.waitForSelector(".vault-game");
      await shot("03-grid");
      await p.getByLabel("Liste görünümü").click();
      await shot("04-list");
      await go("collection&game=demo-rdr2");
      await p.waitForSelector("dialog.detail-sheet");
      await shot("05-detail");
      if (full) {
        await p
          .locator("dialog.detail-sheet")
          .evaluate((el) => (el.scrollTop = 420));
        await shot("06-scrolled");
      }
      await go("journal");
      await shot("07-review");
      await go("podium");
      await p.waitForSelector(".ceremony-start");
      await shot("08-podium");
      if (full) {
        await p.locator(".ceremony-start").click();
        for (const id of ["demo-ori", "demo-rdr2", "demo-elden"]) {
          await p.getByLabel("Aday oyun").selectOption(id);
          await p
            .getByRole("button", { name: "Aday ekle", exact: true })
            .click();
        }
        await shot("09-nominees");
        await tab("Değerlendir");
        await shot("10-eval");
        await tab("Karar");
        await p.getByLabel("Kazanan oyun").selectOption("demo-ori");
        await p
          .getByRole("button", { name: "Kararı mühürle ve açıkla" })
          .click();
        await p.waitForTimeout(1100);
        await shot("11-winner");
        const lib = demoLibrary();
        const use = async (d) =>
          p.evaluate(
            (d) =>
              localStorage.setItem("gamecol.library.v1", JSON.stringify(d)),
            d,
          );
        lib.bestHistory = [
          {
            id: "best",
            gameId: "demo-ori",
            reason: "Ormanı yeniden görmek için geri döndüğüm oyun.",
            selectedAt: "2026-10-12T10:00:00.000Z",
            endedAt: null,
          },
        ];
        await use(lib);
        await go("podium");
        await p
          .locator(".best-card")
          .evaluate((el) =>
            el.scrollIntoView({ block: "center", behavior: "instant" }),
          );
        await shot("12-best");
        await use({
          ...lib,
          entries: [],
          ranking: [],
          awards: [],
          bestHistory: [],
        });
        await go("collection");
        await shot("13-empty");
        await go("journal");
        await shot("14-empty-review");
      }
    } catch (e) {
      console.error(width, e.message.slice(0, 420));
      process.exitCode = 1;
    } finally {
      await p.close();
    }
  };
  try {
    while (widths.length)
      await Promise.all(widths.splice(0, 2).map((n) => audit(+n)));
  } finally {
    await b.close();
  }
})();
