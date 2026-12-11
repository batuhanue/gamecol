import { test } from "node:test";
import assert from "node:assert/strict";
import { createIgdbClient, mapGame } from "../src/lib/igdb-client";
import {
  createSteamGridClient,
  exactMatch,
} from "../src/lib/steamgriddb-client";
import { newEntry, entrySchema, displayGame } from "../src/lib/model";
import { catalog } from "../src/lib/catalog";
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
test("IGDB token renewal handles 401, maps source and does not use demo fallback", async () => {
  let tokens = 0,
    calls = 0;
  const client = createIgdbClient({
    id: "fixture",
    secret: "fixture",
    fetcher: async (input) => {
      if (String(input).includes("twitch.tv"))
        return json({ access_token: "fake-" + ++tokens, expires_in: 3600 });
      if (++calls === 1) return json({}, 401);
      return json([
        {
          id: 42,
          name: "Example",
          external_games: [
            { uid: "123", external_game_source: { name: "Steam" } },
          ],
        },
      ]);
    },
  });
  const result = await client.search("Example");
  assert.equal(tokens, 2);
  assert.equal(calls, 2);
  assert.equal(result[0].steamAppId, 123);
  assert.equal(result[0].source, "igdb");
  await client.search("Example");
  assert.equal(calls, 2);
});
test("IGDB explicit configuration and OAuth errors", async () => {
  await assert.rejects(
    createIgdbClient({ id: "", secret: "" }).search("Game"),
    { code: "IGDB_NOT_CONFIGURED" },
  );
  await assert.rejects(
    createIgdbClient({
      id: "fixture",
      secret: "fixture",
      fetcher: async () => json({}, 401),
    }).search("Game"),
    { code: "IGDB_AUTH_FAILED" },
  );
});
test("SteamGridDB strict identity matching and safe image filtering", async () => {
  const match = {
    id: 1,
    name: "Game",
    release_date: Date.UTC(2004, 1, 1) / 1000,
  };
  assert.equal(
    exactMatch(
      [match, { ...match, id: 2, release_date: Date.UTC(2021, 1, 1) / 1000 }],
      "Game",
      2004,
    )?.id,
    1,
  );
  assert.equal(exactMatch([match, { ...match, id: 2 }], "Game", 2004), null);
  const good = {
    id: 1,
    width: 600,
    height: 900,
    url: "https://cdn2.steamgriddb.com/grid/test.png",
    score: 2,
  };
  const client = createSteamGridClient("fixture", async () =>
    json({
      success: true,
      data: [
        good,
        { ...good, id: 2, nsfw: true },
        { ...good, id: 3, humor: true },
        { ...good, id: 4, url: "https://evil.example/a.png" },
        { ...good, id: 5, width: 920, height: 430 },
      ],
    }),
  );
  const images = await client.artwork(1, "cover");
  assert.deepEqual(
    images.map((i) => i.id),
    [1],
  );
  const e = newEntry(catalog[0]);
  e.artwork = { steamGridId: 1, cover: good.url };
  assert.equal(entrySchema.safeParse(e).success, true);
  assert.equal(displayGame(e.game, e).cover, good.url);
  assert.notEqual(e.game.cover, good.url);
});
