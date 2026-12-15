import test from "node:test";
import assert from "node:assert/strict";
import { mapGame, createIgdbClient } from "../src/lib/igdb-client";
import { preferCatalog, timeLabel } from "../src/lib/catalog-data";
import { entrySchema, newEntry } from "../src/lib/model";
test("partial release, multiple genres and platform sources remain distinct", () => {
  const game = mapGame({
    id: 14,
    name: "Example",
    first_release_date: 1704067200,
    genres: ["a", "b", "c"].map((name) => ({ name })),
    platforms: [{ id: 49, name: "Xbox One" }],
    release_dates: [
      {
        category: 3,
        release_region: { region: "Europe" },
        date: 1704067200,
        platform: { id: 169, name: "Xbox Series X/S" },
      },
    ],
  });
  assert.deepEqual(game.platforms, ["Xbox One", "Xbox Series X|S"]);
  assert.equal(game.genres?.length, 3);
  assert.equal(game.releases?.[0].territory, "Europe");
  assert.equal(game.releaseDate, null);
  assert.equal(game.releaseLabel, "2024 · 1. çeyrek");
  assert.equal(timeLabel(5400), "1 sa 30 dk");
  assert.equal(timeLabel(undefined), "—");
});
test("concurrent details use one query pair, validate related editions and preserve archive identity", async () => {
  let n = 0;
  const item = {
    id: 25,
    version_title: "Deluxe",
    version_parent: 12,
    platforms: [6],
  };
  const client = createIgdbClient({
    id: "fixture",
    secret: "fixture",
    fetcher: async (url, init) => {
      if (String(url).includes("twitch"))
        return Response.json({ access_token: "fake", expires_in: 999 });
      n++;
      if (String(url).endsWith("games"))
        return Response.json([
          { id: 12, name: "Now", checksum: "abc", updated_at: 200 },
        ]);
      assert.match(String(init?.body), /game_time_to_beats/);
      return Response.json([
        { name: "time", result: [{ game_id: 12, count: 2, normally: 5400 }] },
        {
          name: "versions",
          result: [
            {
              game: 12,
              games: [
                item,
                { ...item, id: 26, version_parent: 44 },
                { ...item, id: 27, game_type: { type: "Remake" } },
              ],
            },
          ],
        },
      ]);
    },
  });
  const [g, h] = await Promise.all([client.game(12), client.game(12)]);
  assert.ok(g);
  assert.equal(g, h);
  assert.equal(n, 2);
  assert.equal(g.playTime?.normally, 5400);
  assert.deepEqual(
    g.editions?.map((e) => e.id),
    [25],
  );
  const old = { ...g, sourceUpdatedAt: 1, id: "local", title: "Old" };
  const e = { ...newEntry(old), rating: 0, review: "kept" };
  const next = entrySchema.parse({ ...e, game: preferCatalog(e.game, g) });
  assert.equal(next.game.id, "local");
  assert.equal(next.game.title, "Now");
  assert.equal(next.review, "kept");
  assert.equal(next.rating, 0);
  assert.equal(preferCatalog(next.game, old).title, "Now");
});
