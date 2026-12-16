import { test, expect, type Page } from "@playwright/test";
import { demoLibrary } from "../../src/lib/catalog";

const at = (min: number) => new Date(Date.now() - min * 60000).toISOString();
const me = {
  handle: "deniz",
  name: "Deniz",
  bio: "",
  shareActivity: true,
  publicLibrary: false,
};
const mine = {
  id: "00000000-0000-4000-8000-0000000000a1",
  kind: "text",
  body: "Hades'e geri döndüm.",
  game: null,
  payload: {},
  createdAt: at(30),
  author: { handle: "deniz", name: "Deniz" },
  mine: true,
  likes: 1,
  liked: false,
  comments: 1,
};
const inbox = {
  unread: 3,
  items: [
    {
      id: "n1",
      kind: "request",
      read: false,
      pending: true,
      createdAt: at(2),
      actor: { handle: "mert", name: "Mert" },
    },
    {
      id: "n2",
      kind: "comment",
      read: false,
      createdAt: at(5),
      actor: { handle: "ayse", name: "Ayşe Kaya" },
      post: mine.id,
      snippet: "Ben de!",
    },
    {
      id: "n3",
      kind: "like",
      read: false,
      createdAt: at(9),
      actor: { handle: "ayse", name: "Ayşe Kaya" },
      post: mine.id,
      snippet: "Hades'e geri döndüm.",
    },
  ],
};
const locked = {
  handle: "gizem",
  name: "Gizem",
  bio: "",
  joinedAt: at(60 * 24 * 40),
  self: false,
  private: true,
  locked: true,
  following: false,
  requested: false,
  followers: 7,
  followingCount: 3,
  stats: { games: 0, rated: 0, average: null },
  best: null,
  awards: [],
  library: null,
};

async function mock(page: Page) {
  const sent: { type: string; [k: string]: unknown }[] = [];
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
  let read = false;
  await page.route("**/api/community**", async (r) => {
    const req = r.request();
    const p = new URL(req.url()).searchParams;
    if (req.method() === "POST") {
      const action = req.postDataJSON();
      sent.push(action);
      if (action.type === "read") read = true;
      if (action.type === "follow")
        return r.fulfill({
          json: { ok: true, state: action.on ? "pending" : "none" },
        });
      return r.fulfill({ json: { ok: true } });
    }
    if (p.has("me")) return r.fulfill({ json: { me } });
    if (p.has("unread")) return r.fulfill({ json: { unread: read ? 0 : 3 } });
    if (p.has("notifications")) return r.fulfill({ json: inbox });
    if (p.has("search"))
      return r.fulfill({
        json: [{ handle: "gizem", name: "Gizem", games: 0, private: true }],
      });
    if (p.has("profile")) return r.fulfill({ json: locked });
    if (p.has("comments")) return r.fulfill({ json: [] });
    const scope = p.get("scope") ?? "all";
    if (scope.startsWith("post:"))
      return r.fulfill({ json: scope.slice(5) === mine.id ? [mine] : [] });
    return r.fulfill({ json: p.get("before") ? [] : [mine] });
  });
  return sent;
}

test("notifications reach the dock, list what happened and answer requests", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const sent = await mock(page);
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Ana gezinme" });
  await expect(nav.locator(".nav-notice")).toHaveCount(1);
  await nav.getByRole("button", { name: "Topluluk" }).click();
  const bell = page.getByRole("button", { name: "Bildirimler, 3 yeni" });
  await bell.click();
  await expect(page).toHaveURL(/bildirim=1/);
  const list = page.getByRole("region", { name: "Bildirimler" });
  await expect(list.getByText("seni takip etmek istiyor")).toBeVisible();
  await expect(list.getByText("gönderine yorum yaptı")).toBeVisible();
  await expect(list.getByText("gönderini beğendi")).toBeVisible();
  // opening the list reads it: the bell and the dock go quiet
  await expect.poll(() => sent.some((a) => a.type === "read")).toBe(true);
  await expect(
    page.getByRole("button", { name: "Bildirimler", exact: true }),
  ).toBeVisible();
  await expect(nav.locator(".nav-notice")).toHaveCount(0);

  await list.getByRole("button", { name: "Onayla" }).click();
  expect(sent).toContainEqual({
    type: "respond",
    handle: "mert",
    accept: true,
  });
  await expect(list.getByText("seni takip etmeye başladı")).toBeVisible();
  await expect(list.getByRole("button", { name: "Onayla" })).toHaveCount(0);

  // a comment notice opens the post itself
  await list.getByRole("button", { name: /gönderine yorum yaptı/ }).click();
  await expect(page).toHaveURL(new RegExp("p=" + mine.id));
  await expect(page.locator(".feed > .post")).toHaveCount(1);
  await expect(page.locator(".feed > .post")).toContainText(
    "Hades'e geri döndüm.",
  );
});

test("a private account stays closed until the request is approved", async ({
  page,
}) => {
  const sent = await mock(page);
  await page.goto("/?view=journal&u=gizem");
  await expect(
    page.getByRole("heading", { name: "Bu hesap gizli" }),
  ).toBeVisible();
  await expect(page.getByText("Gizli hesap")).toBeVisible();
  await expect(page.locator(".profile-tabs")).toHaveCount(0);
  await page.getByRole("button", { name: "Takip isteği gönder" }).click();
  await expect(
    page.getByRole("button", { name: "İstek gönderildi" }),
  ).toBeVisible();
  expect(sent).toContainEqual({ type: "follow", handle: "gizem", on: true });
  // the follower count does not move for a request
  await expect(page.locator(".profile-stats")).toContainText("7");
  await page.getByRole("button", { name: "İstek gönderildi" }).click();
  await expect(
    page.getByRole("button", { name: "Takip isteği gönder" }),
  ).toBeVisible();
  expect(sent).toContainEqual({ type: "follow", handle: "gizem", on: false });
});

test("the profile form offers a public or a private account", async ({
  page,
}) => {
  const sent = await mock(page);
  await page.goto("/?view=journal&u=me");
  await page.getByRole("button", { name: "Profili düzenle" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("radio", { name: /Gizli hesap/ }),
  ).toBeChecked();
  await dialog.getByRole("radio", { name: /Herkese açık/ }).check();
  await dialog.getByRole("button", { name: "Kaydet" }).click();
  await expect
    .poll(() => sent.find((a) => a.type === "profile"))
    .toMatchObject({ profile: { publicLibrary: true } });
});

test("device opt-in registers the worker and a user can unsubscribe", async ({
  page,
  context,
}) => {
  await mock(page);
  await context.grantPermissions(["notifications"]);
  const methods: string[] = [];
  await page.route("**/api/push**", (route) => {
    methods.push(route.request().method());
    return route.fulfill({ json: { publicKey: "fixture", ok: true } });
  });
  await page.addInitScript(() => {
    let active = false;
    const stub = {
      toJSON() {
        return {
          endpoint: "https://fcm.googleapis.com/fcm/send/test",
          keys: {},
        };
      },
      async unsubscribe() {
        active = false;
        return true;
      },
    };
    Object.defineProperties(PushManager.prototype, {
      getSubscription: { value: async () => (active ? stub : null) },
      subscribe: {
        value: async () => {
          active = true;
          return stub;
        },
      },
    });
  });
  await page.goto("/?view=journal&bildirim=1");
  const button = page.getByRole("button", { name: "Cihaz bildirimlerini aç" });
  await expect(button).toBeVisible();
  expect(methods).toEqual(["GET"]);
  await button.click();
  await page
    .getByRole("button", { name: "Cihaz bildirimlerini kapat" })
    .click();
  await expect(button).toBeVisible();
  expect(methods).toEqual(["GET", "POST", "DELETE"]);
});
