// Design Engine audit: the same rich and sparse archive on every build.
// npx tsx scripts/design-engine-audit.ts <out-dir> <stand-in-dir> [widths…]
// Runs against a local production build on 127.0.0.1:3210. External
// requests are blocked; IGDB cover and logo URLs are answered with local
// stand-ins of real IGDB proportions from <stand-in-dir>
// (igdb-706.jpg 264×374, igdb-750.jpg 264×352, igdb-wide.jpg, igdb-square.jpg).
import { chromium, type Page } from "playwright";
import fs from "node:fs";
import { demoLibrary, catalog } from "../src/lib/catalog";
import { newEntry, type Entry, type Game } from "../src/lib/model";

const [dir, stand, ...rest] = process.argv.slice(2);
const widths = rest.length ? rest.map(Number) : [390, 768, 1440];
const heights: Record<number, number> = {
  320: 700,
  390: 844,
  768: 1024,
  1024: 768,
  1440: 900,
  1920: 1080,
};
const igdb = (name: string) =>
  `https://images.igdb.com/igdb/image/upload/t_cover_big/${name}.jpg`;
const copy = (
  platform: string,
  platformId: number,
  ownership: "physical" | "digital" | "subscription",
  edition = "",
) => ({
  id: `${platformId}-${ownership}`,
  platform,
  platformId,
  ownership,
  edition,
  region: "",
  originalRelease: false,
  steelbook: false,
  condition: "",
  purchasedAt: "",
  price: null,
  currency: "TRY",
  notes: "",
  items: [],
});
export function designLibrary() {
  const lib = demoLibrary();
  const byId = (id: string) => lib.entries.find((e) => e.game.id === id)!;
  const rdr = byId("demo-rdr2");
  Object.assign(rdr, {
    copies: [
      copy("PlayStation 4", 48, "physical", "Ultimate Edition"),
      copy("PC", 6, "digital"),
    ],
    startedAt: "2025-11-02",
    finishedAt: "",
    notes: "Kampta geçen akşamlar en sevdiğim kısım. Epilogu henüz bitirmedim.",
    playSessions: [
      {
        id: "s1",
        date: "2026-01-04",
        minutes: 150,
        platform: "PC",
        note: "Saint Denis",
      },
      {
        id: "s2",
        date: "2026-01-11",
        minutes: 95,
        platform: "PlayStation 4",
        note: "",
      },
    ],
  });
  Object.assign(rdr.game, {
    playTime: {
      hastily: 48 * 3600,
      normally: 89 * 3600,
      completely: 208 * 3600,
      count: 1820,
    },
    criticRating: 96.6,
    criticCount: 119,
    totalRating: 93.2,
    totalCount: 4210,
    rating: 92.4,
    ratingCount: 3011,
    genres: ["Macera", "Nişancı", "Rol yapma"],
    themes: ["Aksiyon", "Açık dünya"],
    modes: ["Tek oyunculu", "Çok oyunculu"],
    perspectives: ["Üçüncü şahıs"],
    engines: ["RAGE"],
    collections: ["Red Dead"],
    platformInfo: [
      { id: 48, name: "PlayStation 4", aliases: [], retired: false },
      { id: 49, name: "Xbox One", aliases: [], retired: false },
      { id: 6, name: "PC (Microsoft Windows)", aliases: [], retired: false },
      { id: 170, name: "Google Stadia", aliases: [], retired: true },
    ],
    websites: [
      "https://store.steampowered.com/app/1174180",
      "https://store.playstation.com/en-us/concept/10000071",
      "https://www.xbox.com/games/store/red-dead-redemption-2/bqtk6jxm9ww6",
    ],
    screenshots: [
      "/art/rdr2-hero.webp",
      "/art/elden-hero.webp",
      "/art/outer-hero.webp",
    ],
  });
  const ori = byId("demo-ori");
  ori.copies = [
    copy("Nintendo Switch", 130, "physical"),
    copy("Xbox One", 49, "digital"),
  ];
  const cp = byId("demo-cyberpunk");
  cp.copies = [
    copy("PlayStation 5", 167, "physical"),
    copy("PC", 6, "digital"),
  ];
  byId("demo-hollow").copies = [copy("Nintendo Switch", 130, "digital")];
  const real = (
    id: string,
    image: string,
    platform: [string, number, "physical" | "digital" | "subscription"],
  ) => {
    const e = byId(id) ?? lib.entries.find((x) => x.game.id === id);
    if (!e) return;
    e.game = { ...e.game, cover: igdb(image) };
    e.copies = [copy(...platform)];
  };
  real("demo-elden", "igdb-706", ["PlayStation 5", 167, "physical"]);
  real("demo-hades", "igdb-square", ["Nintendo Switch", 130, "digital"]);
  real("demo-forza", "igdb-wide", ["Xbox Series X|S", 169, "subscription"]);
  const stray = catalog.find((g) => g.id === "demo-stray")!;
  const sparse: Game = {
    ...catalog[0],
    id: "local-sparse",
    igdbId: undefined,
    title: "Kayıp Kartuş: Uzun Alt Başlıklı Bağımsız Bir Oyun",
    year: null,
    genre: "",
    platforms: [],
    cover: "",
    hero: "",
    logo: undefined,
    summary: "",
    developer: "",
    color: "#45505f",
    screenshots: [],
  };
  const extra: Entry[] = [
    {
      ...newEntry({ ...stray, cover: igdb("igdb-750") }, "completed"),
      copies: [copy("PlayStation 5", 167, "digital")],
      rating: 8.4,
      hours: 6,
    },
    { ...newEntry(sparse, "backlog"), copies: [copy("PC", 6, "physical")] },
  ];
  for (const e of extra) {
    e.updatedAt = "2026-01-01T12:00:00.000Z";
    lib.entries.push(e);
    lib.ranking.push(e.game.id);
  }
  return lib;
}

async function measure(p: Page) {
  return p.evaluate(() => {
    const vis = (e: Element) => {
      const r = e.getBoundingClientRect();
      return (
        r.width > 0 &&
        r.height > 0 &&
        getComputedStyle(e).visibility !== "hidden"
      );
    };
    const group = (sel: string) =>
      [...document.querySelectorAll(sel)]
        .filter(vis)
        .map((e) => Math.round(e.getBoundingClientRect().height));
    const uniq = (a: number[]) => [...new Set(a)].sort((x, y) => x - y);
    const groups: Record<string, number[]> = {
      "collection toolbar": uniq(
        group(".vault-bar > *, .vault-heading button"),
      ),
      "platform chips": uniq(group(".vault-platforms > button")),
      "summary chips": uniq(group(".vault-metrics > button")),
      "detail actions": uniq(
        group(".detail-actions > *, .detail-toolstrip > button"),
      ),
      "detail tabs": uniq(group(".detail-sheet [role=tab]")),
      "form controls": uniq(
        group(
          "dialog[open] :is(select, input:not([type=checkbox], [type=range]), textarea)",
        ),
      ),
    };
    // Logo slot: icon box and the distance from icon to its count.
    const chips = [...document.querySelectorAll(".vault-platforms > button")]
      .filter(vis)
      .map((b) => {
        const icon = b.querySelector(".brand-icon, .brand-mark");
        const n = b.querySelector("small");
        if (!icon || !n) return null;
        const i = icon.getBoundingClientRect(),
          c = n.getBoundingClientRect();
        return {
          w: Math.round(i.width),
          h: Math.round(i.height),
          gap: Math.round(c.left - i.right),
        };
      })
      .filter(Boolean) as { w: number; h: number; gap: number }[];
    // Cover gaps: the drawn image inside its frame under object-fit.
    const covers = [
      ...document.querySelectorAll(
        ".vault-game .cover-button img, .game-card .cover-button img",
      ),
    ]
      .filter(vis)
      .map((el) => {
        const img = el as HTMLImageElement;
        const f = img.parentElement!.getBoundingClientRect();
        if (!img.naturalWidth) return null;
        const fit = getComputedStyle(img).objectFit;
        const r = img.naturalWidth / img.naturalHeight,
          fr = f.width / f.height;
        let gapY = 0,
          gapX = 0;
        if (fit === "contain")
          if (r > fr) gapY = f.height - f.width / r;
          else gapX = f.width - f.height * r;
        const ir = img.getBoundingClientRect();
        gapY = Math.max(gapY, f.height - ir.height);
        gapX = Math.max(gapX, f.width - ir.width);
        return Math.round(Math.max(gapX, gapY));
      })
      .filter((v) => v !== null) as number[];
    return {
      overflow: Math.max(
        0,
        ...[
          document.documentElement,
          ...document.querySelectorAll("dialog[open]"),
        ].map((e) => e.scrollWidth - e.clientWidth),
      ),
      groups,
      chips,
      coverGaps: {
        covers: covers.length,
        withGap: covers.filter((g) => g > 1).length,
        max: Math.max(0, ...covers),
      },
    };
  });
}

(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const lib = designLibrary();
  const b = await chromium.launch();
  for (const width of widths) {
    const p = await b.newPage({
      viewport: { width, height: heights[width] ?? 900 },
      hasTouch: width < 900,
    });
    p.setDefaultTimeout(15000);
    // tsx keeps function names with a helper the page does not have.
    await p.addInitScript("globalThis.__name = (f) => f");
    p.on("pageerror", (e) => console.error(width, e.message.slice(0, 160)));
    await p.route("**/api/**", (r) =>
      r.fulfill({
        json:
          new URL(r.request().url()).pathname === "/api/auth"
            ? { authenticated: false, google: true }
            : [],
      }),
    );
    // A glob does not catch cross-origin images here; a pattern does.
    await p.route(/^https:/, (r) => {
      const u = new URL(r.request().url());
      const name = u.pathname.split("/").pop()!;
      if (u.hostname === "images.igdb.com" && fs.existsSync(`${stand}/${name}`))
        return r.fulfill({ path: `${stand}/${name}` });
      return r.abort();
    });
    await p.addInitScript((d) => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem("gamecol.library.v1", JSON.stringify(d));
        sessionStorage.setItem("seeded", "1");
      }
    }, lib);
    const shot = async (name: string, full = false) => {
      await p.waitForTimeout(450);
      const m = await measure(p);
      console.log(JSON.stringify({ width, name, ...m }));
      await p.screenshot({
        path: `${dir}/${width}-${name}.png`,
        fullPage: full,
        animations: "disabled",
      });
    };
    const go = async (q: string) => {
      await p.goto("http://127.0.0.1:3210/?" + q);
      await p.waitForSelector("main");
    };
    // Open from the shelf: the address only resolves catalogue games.
    const detail = async (title: string) => {
      await go("view=collection");
      await p
        .getByRole("button", {
          name: new RegExp("^" + title + ".* ayrıntıları$"),
        })
        .first()
        .click();
      await p.waitForSelector("dialog.detail-sheet");
    };
    const tab = async (name: string) => {
      await p.getByRole("tab", { name, exact: true }).click();
      await p.waitForTimeout(200);
    };
    const sheetFull = async (name: string) => {
      // The sheet scrolls on its own; capture its whole height in one image.
      const h = await p
        .locator("dialog.detail-sheet")
        .evaluate((d) => d.scrollHeight);
      await p.setViewportSize({ width, height: Math.min(h + 40, 6000) });
      await shot(name);
      await p.setViewportSize({ width, height: heights[width] ?? 900 });
    };
    try {
      await go("view=collection");
      await p.waitForSelector(".vault-game img");
      await shot("01-collection");
      await shot("01-collection-full", true);
      await p.getByLabel("Liste görünümü").click();
      await shot("02-list");
      await detail("Red Dead Redemption 2");
      await sheetFull("03-detail-rich");
      await tab("Deneyimim");
      await sheetFull("04-experience");
      await tab("Kopyam");
      await sheetFull("05-copies");
      await tab("İstatistikler");
      await sheetFull("06-stats");
      await detail("Kayıp Kartuş");
      await sheetFull("07-detail-sparse");
      await tab("Deneyimim");
      await sheetFull("08-experience-empty");
      await go("view=discover");
      await shot("09-discover");
      await go("view=journal");
      await shot("10-journal");
      await go("view=podium");
      await shot("11-podium");
    } catch (e) {
      console.error(width, (e as Error).message.slice(0, 400));
      process.exitCode = 1;
    } finally {
      await p.close();
    }
  }
  await b.close();
})();
