import { test, expect, type Page } from "@playwright/test";
import { demoLibrary } from "../../src/lib/catalog";

const at = (min: number) => new Date(Date.now() - min * 60000).toISOString();
const author = { handle: "ayse", name: "Ayşe Kaya" };
const feed = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    kind: "rating",
    body: "",
    game: { id: "g1", title: "Outer Wilds", year: 2019 },
    payload: { rating: 9.5 },
    createdAt: at(3),
    author,
    mine: false,
    likes: 2,
    liked: false,
    comments: 1,
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    kind: "text",
    body: "Bu hafta sonu tamamen Hades.",
    game: null,
    payload: {},
    createdAt: at(90),
    author: { handle: "mert", name: "Mert" },
    mine: false,
    likes: 0,
    liked: false,
    comments: 0,
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    kind: "best",
    body: "",
    game: { id: "g2", title: "Disco Elysium", year: 2019 },
    payload: { reason: "Her cümlesi bir karar." },
    createdAt: at(60 * 26),
    author,
    mine: false,
    likes: 5,
    liked: true,
    comments: 0,
  },
];
const profile = {
  handle: "ayse",
  name: "Ayşe Kaya",
  bio: "Anlatı oyunları ve uzun yolculuklar.",
  joinedAt: at(60 * 24 * 30),
  self: false,
  following: false,
  followers: 12,
  followingCount: 4,
  stats: { games: 2, rated: 2, average: 9.25 },
  best: {
    id: "g2",
    title: "Disco Elysium",
    year: 2019,
    reason: "Her cümlesi bir karar.",
  },
  awards: [
    {
      year: 2025,
      title: "Yılın Oyunu",
      game: { id: "g1", title: "Outer Wilds" },
    },
  ],
  library: [
    {
      id: "g1",
      title: "Outer Wilds",
      rating: 9.5,
      status: "completed",
      favorite: true,
    },
    {
      id: "g2",
      title: "Disco Elysium",
      rating: 9,
      status: "completed",
      favorite: false,
    },
  ],
};

async function signedIn(page: Page, me: object | null) {
  const posts: { type: string; [k: string]: unknown }[] = [];
  await page.route("**/api/auth", (r) =>
    r.fulfill({
      json: {
        configured: true,
        authenticated: true,
        identity: "u_test",
        igdb: true,
      },
    }),
  );
  await page.route("**/api/library", (r) =>
    r.fulfill({ json: { data: demoLibrary(), version: 1 } }),
  );
  await page.route("**/api/community**", async (r) => {
    const req = r.request();
    const url = new URL(req.url());
    expect(req.headers()["x-ludex-account"]).toBe("u_test");
    if (req.method() === "POST") {
      const action = req.postDataJSON();
      posts.push(action);
      if (action.type === "publish")
        return r.fulfill({
          json: {
            ...feed[1],
            id: "00000000-0000-4000-8000-000000000009",
            body: action.body,
            game: action.game ?? null,
            createdAt: new Date().toISOString(),
            author: { handle: "deniz", name: "Deniz" },
            mine: true,
          },
        });
      if (action.type === "profile")
        return r.fulfill({ json: { me: { ...action.profile } } });
      return r.fulfill({ json: { ok: true } });
    }
    const p = url.searchParams;
    if (p.has("me")) return r.fulfill({ json: { me } });
    if (p.has("search"))
      return r.fulfill({
        json: [
          { handle: "ayse", name: "Ayşe Kaya", games: 2 },
          { handle: "mert", name: "Mert", games: 14 },
        ].filter((m) => m.handle.includes(p.get("search") ?? "")),
      });
    if (p.has("profile")) return r.fulfill({ json: profile });
    if (p.has("comments"))
      return r.fulfill({
        json: [
          {
            id: "00000000-0000-4000-8000-0000000000c1",
            body: "Katılıyorum!",
            createdAt: at(1),
            author: { handle: "mert", name: "Mert" },
            mine: false,
          },
        ],
      });
    const scope = p.get("scope") ?? "all";
    if (p.get("before")) return r.fulfill({ json: [] });
    return r.fulfill({
      json: scope.startsWith("user:")
        ? feed.filter((x) => x.author.handle === scope.slice(5))
        : feed,
    });
  });
  return posts;
}

const me = {
  handle: "deniz",
  name: "Deniz",
  bio: "",
  shareActivity: true,
  publicLibrary: true,
};

test("Topluluk feed: read, like at once, comment thread and post", async ({
  page,
}) => {
  const sent = await signedIn(page, me);
  await page.goto("/?view=journal");
  await expect(
    page.getByRole("heading", { name: "Topluluk", level: 1 }),
  ).toBeVisible();
  const posts = page.locator(".feed > .post");
  await expect(posts).toHaveCount(3);
  await expect(posts.first()).toContainText("Puan verdi");
  await expect(posts.first()).toContainText("9,5");
  await expect(posts.nth(2)).toContainText("Best for Me");

  const like = posts.first().getByRole("button", { name: /Beğen/ });
  await like.click();
  await expect(like).toHaveAttribute("aria-pressed", "true");
  await expect(like).toHaveAccessibleName("Beğen, 3 beğeni");
  expect(sent).toContainEqual({ type: "like", id: feed[0].id, liked: true });

  await posts
    .first()
    .getByRole("button", { name: /Yorumlar/ })
    .click();
  await expect(posts.first().getByText("Katılıyorum!")).toBeVisible();

  await page.getByLabel("Gönderi yaz").fill("Yeni bir yolculuğa başlıyorum.");
  await page.getByRole("button", { name: "Paylaş" }).click();
  await expect(posts.first()).toContainText("Yeni bir yolculuğa başlıyorum.");
  await expect(posts).toHaveCount(4);
});

test("member search opens a profile with collection, ratings and best", async ({
  page,
}) => {
  const sent = await signedIn(page, me);
  await page.goto("/?view=journal");
  await page
    .getByRole("searchbox")
    .or(page.getByLabel("Oyuncu ara"))
    .fill("ay");
  await page
    .getByRole("button", { name: /Ayşe Kaya/ })
    .first()
    .click();
  await expect(page).toHaveURL(/u=ayse/);
  const head = page.locator(".profile-head");
  await expect(head).toContainText("@ayse");
  await expect(head).toContainText("9,3");
  await expect(page.locator(".profile-best")).toContainText("Disco Elysium");

  await page.getByRole("button", { name: "Takip et" }).click();
  await expect(
    page.getByRole("button", { name: "Takip ediliyor" }),
  ).toBeVisible();
  expect(sent).toContainEqual({ type: "follow", handle: "ayse", on: true });

  await page.getByRole("button", { name: "Koleksiyon", exact: true }).click();
  await expect(page.locator(".profile-library li")).toHaveCount(2);
  await page.getByRole("button", { name: "Puanlar", exact: true }).click();
  await expect(page.locator(".profile-ratings li").first()).toContainText(
    "Outer Wilds",
  );
  await page
    .getByRole("button", { name: "Podyum", exact: true })
    .last()
    .click();
  await expect(page.locator(".profile-awards")).toContainText("Yılın Oyunu");

  await page.goBack();
  await expect(page.locator(".feed > .post")).toHaveCount(3);
});

test("a new member picks a name before posting; reviews stay on the own profile", async ({
  page,
}) => {
  const sent = await signedIn(page, null);
  await page.goto("/?view=journal");
  const form = page.locator(".community-onboard form");
  await expect(form).toBeVisible();
  await expect(page.getByLabel("Gönderi yaz")).toHaveCount(0);
  await form.getByLabel("Görünen ad").fill("Deniz Yıldız");
  await expect(form.locator(".handle-field input")).toHaveValue("deniz_yildiz");
  await form.getByRole("button", { name: "Profili oluştur" }).click();
  expect(sent[0]).toMatchObject({
    type: "profile",
    profile: {
      handle: "deniz_yildiz",
      shareActivity: false,
      // a new account is public; going private is a choice in the form
      publicLibrary: true,
    },
  });
  await expect(page.getByLabel("Gönderi yaz")).toBeVisible();

  await page.getByRole("button", { name: "Profilim", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "İncelemelerim" }),
  ).toBeVisible();
  await expect(page.locator(".journal-card").first()).toBeVisible();
});

for (const width of [390, 768, 1440]) {
  test("community layout " + width, async ({ page }) => {
    const library = demoLibrary().entries.map((e) => ({
      ...e.game,
      rating: e.rating,
      status: e.status,
      favorite: true,
    }));
    await page.setViewportSize({ width, height: 900 });
    await signedIn(page, me);
    await page.route("**/api/community**", (r) => {
      const q = new URL(r.request().url()).searchParams;
      if (q.has("profile"))
        return r.fulfill({
          json: {
            ...profile,
            library,
            best: library[1],
            bannerId: library[0].id,
            avatarId: library[2].id,
            stats: { games: library.length, rated: 2, average: 9.25 },
          },
        });
      if (q.has("scope"))
        return r.fulfill({
          json:
            q.get("scope") === "following"
              ? []
              : q.has("before")
                ? []
                : Array.from({ length: 20 }, (_, i) => ({
                    ...feed[i % 3],
                    id: "post-" + i,
                    game: library[i % library.length],
                    body:
                      i === 0
                        ? "Bu dünyanın atmosferi inanılmaz."
                        : feed[i % 3].body,
                  })),
        });
      return r.fallback();
    });
    await page.goto("/?view=journal");
    await expect(page.locator(".feed > .post")).toHaveCount(20);
    async function check(name: string) {
      await page.evaluate(async () => {
        await Promise.all(
          [...document.images]
            .filter(
              (i) =>
                i.getBoundingClientRect().left < innerWidth &&
                i.getBoundingClientRect().top < innerHeight &&
                i.width > 0,
            )
            .map((i) => i.decode().catch(() => {})),
        );
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      if (process.env.SOCIAL_SHOT)
        await page.screenshot({
          path: "/tmp/" + name + width + ".png",
          animations: "disabled",
        });
    }
    await check("feed");
    await page.getByRole("button", { name: "Oyun ekle", exact: true }).click();
    await page.locator(".tag-picker input").fill("Red Dead");
    await page.locator(".tag-picker button").first().click();
    await expect(page.locator(".tag-preview")).toContainText("Red Dead");
    await page.locator(".community-tabs button").last().click();
    await page.getByText("Oyuncu keşfet", { exact: true }).click();
    await expect(page.getByLabel("Oyuncu ara")).toBeFocused();
    await page.locator(".community-tabs button").first().click();
    await page.locator(".post-name").first().click();
    await expect(page.locator(".favorites")).toBeVisible();
    await check("profile");
  });
}

test("a lone player can publish into an empty stream without fabricated discovery", async ({
  page,
}) => {
  await signedIn(page, me);
  await page.route("**/api/community**", (r) => {
    const q = new URL(r.request().url()).searchParams;
    if (q.has("scope")) return r.fulfill({ json: [] });
    if (q.has("search")) return r.fulfill({ json: [me] });
    if (
      r.request().method() === "POST" &&
      r.request().postDataJSON().type === "remove"
    )
      return r.fulfill({ status: 503, json: { error: "Silinemedi" } });
    return r.fallback();
  });
  await page.goto("/?view=journal");
  await expect(page.locator(".feed-empty")).toBeVisible();
  await expect(page.locator(".members")).toHaveCount(0);
  await page.getByLabel("Gönderi yaz").fill("Yeni bir başlangıç");
  await page.getByRole("button", { name: "Paylaş", exact: true }).click();
  await expect(page.locator(".feed > .post")).toHaveCount(1);
  await page.getByLabel("Gönderi seçenekleri").click();
  await page.getByText("Gönderiyi sil", { exact: true }).click();
  await page.locator(".post-confirm").getByText("Sil", { exact: true }).click();
  await expect(page.locator(".feed-error")).toContainText("Silinemedi");
  await expect(page.locator(".post-text")).toContainText("Yeni bir başlangıç");
});

test("post detail opens and closes without losing the thread", async ({
  page,
}) => {
  await signedIn(page, me);
  await page.goto("/?view=journal");
  await page.getByLabel("Gönderi ayrıntıları").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Katılıyorum!");
  await expect(dialog).toContainText("Outer Wilds");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(".feed > .post")).toHaveCount(3);
});
test("manual square keeps the chosen catalogue image", async ({ page }) => {
  const sent = await signedIn(page, me);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?view=journal");
  await page.getByRole("button", { name: "Oyun ekle", exact: true }).click();
  await page.locator(".tag-picker input").fill("Red Dead");
  await page.locator(".tag-picker button").first().click();
  const choice = page.getByLabel("Görsel 2", { exact: true });
  const url = await choice.locator("img").getAttribute("src");
  await choice.click();
  await page.getByRole("slider", { name: "Kadraj" }).press("End");
  await page.getByLabel("Gönderi yaz").fill("Kare");
  await page.getByRole("button", { name: "Paylaş", exact: true }).click();
  await expect(page.locator(".post").first()).toContainText("Kare");
  expect(sent.find((s) => s.type === "publish")?.game).toMatchObject({
    hero: url,
    focus: 100,
  });
  for (const selector of [".post-game[data-large]", ".text-square"]) {
    const rect = await page.locator(selector).first().boundingBox();
    expect(rect?.width).toBeCloseTo(rect!.height, 0);
  }
});
test("automatic add waits for the selected picture before syncing", async ({
  page,
}) => {
  await signedIn(page, me);
  const bodies: unknown[] = [];
  const lib = demoLibrary();
  const entry = lib.entries[1];
  await page.route("**/api/library", (r) => {
    if (r.request().method() !== "GET") {
      bodies.push(r.request().postDataJSON());
      return r.fulfill({ json: { version: 2 } });
    }
    return r.fulfill({
      json: {
        data: {
          ...lib,
          entries: [],
          ranking: [],
          awards: [],
          bestHistory: [],
          ceremonies: [],
        },
        version: 1,
      },
    });
  });
  await page.route("**/api/games?*", (r) =>
    r.fulfill({ json: { games: [entry.game], source: "igdb" } }),
  );
  await page.goto("/?view=journal");
  await expect(page.getByLabel("Gönderi yaz")).toBeVisible();
  await page.getByRole("button", { name: "Oyun ara", exact: true }).click();
  await page.getByLabel("Oyun adı", { exact: true }).fill("Red Dead");
  await page
    .locator(".search-results")
    .getByLabel(/Red Dead.* ekle/)
    .first()
    .click();
  await page.getByRole("button", { name: "Ekle", exact: true }).click();
  const choice = page.getByLabel("Görsel 2", { exact: true });
  const image = await choice.locator("img").getAttribute("src");
  await choice.click();
  expect(bodies.length).toBe(0);
  await page.getByRole("button", { name: "Görseli kullan" }).click();
  await expect.poll(() => bodies.length).toBe(1);
  expect(bodies[0]).toMatchObject({
    postImages: [{ kind: "add", image, id: entry.game.id }],
  });
});
