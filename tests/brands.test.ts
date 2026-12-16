import { test } from "node:test";
import assert from "node:assert/strict";
import {
  companyBrand,
  fitLogo,
  logoLevels,
  markInk,
  platformBrand,
  platforms,
  showsLogo,
  storeOf,
  stores,
} from "../src/lib/brands";
import { platformMarks } from "../src/lib/brand-marks";
import { createIgdbClient, mapGame, readLogo } from "../src/lib/igdb-client";

test("every registry entry is traceable and unique", () => {
  const ids = [...platforms, ...stores].map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const b of [...platforms, ...stores]) {
    assert.ok(b.sourceUrl.startsWith("https://"), b.id);
    assert.ok(b.restrictions.length > 10, b.id);
    assert.ok(b.short.length > 0 && b.short.length <= 8, b.id);
  }
  // Stores show a mark only once their terms carry a verification date,
  // and only where a mono mark exists; the rest keep the generic glyph.
  for (const s of stores) {
    assert.equal(s.permission, "verified", s.id);
    assert.match(s.verifiedAt ?? "", /^\d{4}-\d{2}-\d{2}$/, s.id);
  }
  const marked = stores.filter((s) => s.mark).map((s) => s.name);
  // Every registered store has its own mark: no generic stand-in.
  assert.equal(marked.length, stores.length);
});

test("a platform is found by catalogue ID before its spelling", () => {
  assert.equal(platformBrand({ id: 49 })?.name, "Xbox One");
  assert.equal(platformBrand({ id: 169 })?.name, "Xbox Series X|S");
  assert.notEqual(platformBrand({ id: 49 }), platformBrand({ id: 169 }));
  assert.equal(platformBrand({ id: 49 })?.family, "xbox");
  // The ID wins over a misleading name.
  assert.equal(platformBrand({ id: 6, name: "Xbox One" })?.name, "PC");
  assert.equal(
    platformBrand({ name: "PC (Microsoft Windows)" })?.id,
    "platform:6",
  );
  assert.equal(platformBrand({ name: "playstation 5" })?.short, "PS5");
  assert.equal(platformBrand({ name: "Atari Jaguar" }), undefined);
});

test("a store comes only from a real shop link", () => {
  assert.equal(
    storeOf("https://store.steampowered.com/app/1174180")?.name,
    "Steam",
  );
  assert.equal(storeOf("https://www.gog.com/game/witcher_3")?.name, "GOG");
  assert.equal(
    storeOf("https://www.xbox.com/en-US/games/store/x/9N2ZDN7NWQKV")?.name,
    "Xbox Store",
  );
  // A brand's homepage is not a store listing.
  assert.equal(storeOf("https://www.xbox.com/en-US/"), undefined);
  assert.equal(storeOf("http://store.steampowered.com/app/1"), undefined);
  assert.equal(storeOf("https://evilsteampowered.com/app/1"), undefined);
  assert.equal(storeOf("https://example.org"), undefined);
});

test("logos share one slot and one optical weight within their level", () => {
  const [W, H] = logoLevels[2].slot;
  const wide = fitLogo({ width: 600, height: 100 }, 2),
    square = fitLogo({ width: 200, height: 200 }, 2),
    dense = fitLogo({ width: 200, height: 200 }, 2, 0.9),
    thin = fitLogo({ width: 200, height: 200 }, 2, 0.2);
  // Never outside the level's slot.
  for (const s of [wide, square, dense, thin])
    assert.ok(s.height <= H && s.width <= W);
  // Proportions are kept: no stretching.
  assert.ok(Math.abs(wide.width / wide.height - 6) < 0.05);
  assert.ok(Math.abs(square.width / square.height - 1) < 0.05);
  // A filled emblem draws smaller than a light one of the same box.
  assert.ok(dense.width < square.width && square.width < thin.width);
  // Unclamped marks carry the same weight: w·h·√density is constant.
  const weight = (s: { width: number; height: number }, d: number) =>
    s.width * s.height * Math.sqrt(d);
  const a = fitLogo({ width: 300, height: 100 }, 3, 0.3),
    b = fitLogo({ width: 100, height: 100 }, 3, 0.8);
  assert.ok(Math.abs(weight(a, 0.3) / weight(b, 0.8) - 1) < 0.02);
});

test("registered marks are fitted by their measured ink", () => {
  const ps5 = markInk(platformMarks.playstation5),
    win = markInk(platformMarks.windows);
  assert.ok(ps5.density > 0 && ps5.density < win.density);
  const a = fitLogo({ width: ps5.box[2], height: ps5.box[3] }, 1, ps5.density),
    b = fitLogo({ width: win.box[2], height: win.box[3] }, 1, win.density);
  // Same slot height budget, very different shapes, both inside the slot.
  for (const s of [a, b])
    assert.ok(
      s.width <= logoLevels[1].slot[0] && s.height <= logoLevels[1].slot[1],
    );
});

test("a platform mark names one model; shared family marks are not used", () => {
  assert.ok(platformBrand({ id: 167 })?.mark);
  assert.notEqual(
    platformBrand({ id: 167 })?.mark,
    platformBrand({ id: 48 })?.mark,
  );
  // Xbox generations rely on IGDB's per-model logos instead.
  assert.equal(platformBrand({ id: 49 })?.mark, undefined);
  assert.equal(platformBrand({ id: 169 })?.mark, undefined);
});

test("only api or verified assets render as logos", () => {
  const logo = { imageId: "pl6f", width: 284, height: 160, alpha: true };
  assert.ok(showsLogo(companyBrand({ id: 1, name: "Studio", logo })));
  assert.ok(!showsLogo(companyBrand({ id: 1, name: "Studio" })));
  const steam = stores.find((s) => s.name === "Steam")!;
  assert.ok(showsLogo(steam));
  assert.ok(!showsLogo({ ...steam, permission: "unverified" }));
  assert.ok(!showsLogo({ ...steam, mark: undefined }));
  assert.equal(readLogo({ image_id: "../x", width: 1, height: 1 }), undefined);
  assert.equal(readLogo({ image_id: "ab1", width: 0, height: 1 }), undefined);
  assert.deepEqual(
    readLogo({ image_id: "ab1", width: 10, height: 5, alpha_channel: true }),
    { imageId: "ab1", width: 10, height: 5, alpha: true },
  );
});

test("credits keep company IDs, roles and logos from the catalogue", () => {
  const g = mapGame({
    id: 25076,
    name: "Red Dead Redemption 2",
    involved_companies: [
      {
        developer: true,
        company: {
          id: 29,
          name: "Rockstar Games",
          logo: { image_id: "cl1", width: 400, height: 200 },
        },
      },
      { publisher: true, company: { id: 29, name: "Rockstar Games" } },
      { company: { id: 9, name: "Porting House" } },
    ],
  } as never);
  assert.deepEqual(g.companies, [
    {
      id: 29,
      name: "Rockstar Games",
      roles: ["developer", "publisher"],
      logo: { imageId: "cl1", width: 400, height: 200, alpha: false },
    },
  ]);
  assert.equal(g.developer, "Rockstar Games");
});

test("platform logos are fetched once for the whole registry", async () => {
  const bodies: string[] = [];
  const client = createIgdbClient({
    id: "fixture",
    secret: "fixture",
    fetcher: async (input, init) => {
      if (String(input).includes("twitch.tv"))
        return Response.json({ access_token: "t", expires_in: 3600 });
      assert.ok(String(input).endsWith("/v4/platforms"));
      bodies.push(String(init?.body));
      return Response.json([
        { id: 48, platform_logo: { image_id: "pl7q", width: 300, height: 60 } },
        { id: 49, platform_logo: { image_id: "bad id", width: 1, height: 1 } },
        { id: 999, platform_logo: { image_id: "x", width: 1, height: 1 } },
      ]);
    },
  });
  const first = await client.platformLogos([49, 48, 48]);
  const again = await client.platformLogos([48, 49]);
  assert.equal(bodies.length, 1);
  assert.match(bodies[0], /where id = \(48,49\)/);
  assert.deepEqual(first, {
    48: { imageId: "pl7q", width: 300, height: 60, alpha: false },
  });
  assert.equal(again, first);
});
