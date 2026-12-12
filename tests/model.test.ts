import { test } from "node:test";
import assert from "node:assert/strict";
import {
  emptyLibrary,
  librarySchema,
  moveRank,
  newEntry,
  removeEntry,
  upsertEntry,
} from "../src/lib/model";
import { catalog, demoLibrary } from "../src/lib/catalog";
test("new library is valid and unrated is distinct from zero", () => {
  assert.equal(librarySchema.safeParse(emptyLibrary()).success, true);
  assert.equal(newEntry(catalog[0]).rating, null);
  const e = newEntry(catalog[0]);
  e.rating = 0;
  assert.equal(upsertEntry(emptyLibrary(), e).entries[0].rating, 0);
});
test("upsert does not duplicate game or ranking", () => {
  let l = upsertEntry(emptyLibrary(), newEntry(catalog[0]));
  l = upsertEntry(l, { ...l.entries[0], rating: 9.4 });
  assert.equal(l.entries.length, 1);
  assert.equal(l.ranking.length, 1);
  assert.equal(l.entries[0].rating, 9.4);
});
test("remove preserves reviews and awards in the archive", () => {
  const previous = demoLibrary();
  const l = removeEntry(previous, "demo-ori");
  assert.ok(!l.ranking.includes("demo-ori"));
  assert.ok(l.awards.some((a) => a.gameId === "demo-ori"));
  assert.equal(l.archivedEntries[0].game.id, "demo-ori");
  assert.equal(l.entries.length, previous.entries.length - 1);
  assert.equal(l.awards.length, 2);
});
test("rank changes respect boundaries and immutable input", () => {
  const r = ["a", "b", "c"];
  assert.deepEqual(moveRank(r, "a", -1), r);
  assert.deepEqual(moveRank(r, "b", -1), ["b", "a", "c"]);
  assert.deepEqual(r, ["a", "b", "c"]);
  assert.deepEqual(moveRank(r, "missing", 1), r);
});
test("import rejects duplicate entries, invalid references and untrusted images", () => {
  const l = demoLibrary();
  assert.equal(
    librarySchema.safeParse({ ...l, entries: [...l.entries, l.entries[0]] })
      .success,
    false,
  );
  assert.equal(
    librarySchema.safeParse({ ...l, ranking: ["missing"] }).success,
    false,
  );
  l.entries[0].game.cover = "https://attacker.example/tracker";
  assert.equal(librarySchema.safeParse(l).success, false);
});
test("rejects invalid score, unlimited hours, and unsupported future schema", () => {
  const l = demoLibrary();
  l.entries[0].rating = 11;
  assert.equal(librarySchema.safeParse(l).success, false);
  l.entries[0].rating = null;
  l.entries[0].hours = -1;
  assert.equal(librarySchema.safeParse(l).success, false);
  assert.equal(
    librarySchema.safeParse({ ...demoLibrary(), schemaVersion: 99 }).success,
    false,
  );
});
