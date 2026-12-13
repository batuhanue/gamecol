// Local only. After npm run build, start Next on 127.0.0.1:3210, then run
// node --import tsx scripts/bench-collection.cjs. Times are rAF deltas in ms.
const { chromium } = require("playwright");
const { demoLibrary } = require("../src/lib/catalog.ts");
(async () => {
  const b = await chromium.launch({
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const lib = demoLibrary();
    lib.entries = Array.from({ length: 180 }, (_, i) => {
      const e = lib.entries[i % lib.entries.length];
      return { ...e, game: { ...e.game, id: "demo-bench" + i } };
    });
    lib.ranking = lib.entries.map((e) => e.game.id);
    lib.awards = [];
    await p.addInitScript((l) => {
      localStorage.setItem("gamecol.library.v1", JSON.stringify(l));
      window.png = 0;
      const f = HTMLCanvasElement.prototype.toDataURL;
      HTMLCanvasElement.prototype.toDataURL = function (...args) {
        window.png++;
        return f.apply(this, args);
      };
    }, lib);
    await p.goto("http://127.0.0.1:3210/");
    await p.waitForSelector(".bottom-nav");
    await p.waitForTimeout(1100);
    for (let i = 0; i < 3; i++) {
      console.log(
        await p.evaluate(async () => {
          const frame = () => new Promise((r) => requestAnimationFrame(r)),
            nav = document.querySelector(".bottom-nav");
          const btn = (part) =>
            [...nav.querySelectorAll("button")].find((b) =>
              b.ariaLabel.includes(part),
            );
          let start = performance.now(),
            png = window.png;
          btn("Koleksiyon").click();
          await frame();
          await frame();
          let first = performance.now() - start;
          await new Promise((r) => setTimeout(r, 800));
          const maps = window.png - png,
            nodes = document.querySelectorAll(
              ".collection-grid .game-card",
            ).length;
          if (!nodes) throw Error("Local collection unavailable");
          let a = [],
            t = await frame();
          for (let j = 0; j < 70; j++) {
            window.scrollBy(0, 28);
            const f = await frame();
            a.push(f - t);
            t = f;
          }
          window.scrollTo(0, 0);
          btn("Keşfet").click();
          a.sort((a, b) => a - b);
          return {
            nodes,
            maps,
            first: Math.round(first),
            median: Math.round(a[35]),
            p95: Math.round(a[66]),
            over25: a.filter((x) => x > 25).length,
          };
        }),
      );
      await p.waitForTimeout(900);
    }
  } finally {
    await b.close();
  }
})();
