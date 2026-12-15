import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../src/lib/catalog";
import { newEntry, copySchema } from "../src/lib/model";
import {
  indexCollection,
  selectCollection,
  defaultFilters,
} from "../src/lib/collection";

test("count copies, deduplicate games per platform, intersect on one copy", () => {
  const a = newEntry(catalog[1]);
  a.copies = ["Xbox One", "Xbox One", "PC"].map((platform, i) =>
    copySchema.parse({
      id: String(i),
      platform,
      ownership: i === 2 ? "digital" : "physical",
      steelbook: i === 1,
    }),
  );
  const b = newEntry(catalog[2]);
  b.copies = [
    copySchema.parse({ id: "sub", platform: "PC", ownership: "subscription" }),
  ];
  const idx = indexCollection([a, b], []);
  assert.equal(idx.counts.physical, 2);
  assert.equal(idx.counts.digital, 1);
  assert.equal(idx.counts.subscription, 1);
  assert.deepEqual(idx.platforms, [
    ["PC", 2],
    ["Xbox One", 1],
  ]);
  assert.equal(idx.average, null);
  assert.equal(
    selectCollection(idx.rows, {
      ...defaultFilters,
      platform: "PC",
      ownership: "physical",
    }).length,
    0,
  );
  assert.equal(
    selectCollection(idx.rows, { ...defaultFilters, q: "SteelBook" }).length,
    1,
  );
});
test("rating zero, absent score and rank without a position stay distinct", () => {
  const games = catalog.slice(0, 3).map((g) => newEntry(g));
  games[0].rating = 0;
  games[1].rating = 10;
  const idx = indexCollection(games, [games[1].game.id]);
  assert.equal(idx.average, 5);
  assert.equal(
    selectCollection(idx.rows, { ...defaultFilters, score: "empty" })[0].entry,
    games[2],
  );
  assert.equal(
    selectCollection(idx.rows, { ...defaultFilters, score: "0" }).length,
    2,
  );
  assert.equal(
    selectCollection(idx.rows, { ...defaultFilters, sort: "rating" })[2].entry,
    games[2],
  );
  assert.equal(
    selectCollection(idx.rows, { ...defaultFilters, sort: "rank" })[0].entry,
    games[1],
  );
});
