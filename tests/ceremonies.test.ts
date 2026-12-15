import { test } from "node:test";
import assert from "node:assert/strict";
import { demoLibrary, catalog } from "../src/lib/catalog";
import { librarySchema, removeEntry, mergeLibraries } from "../src/lib/model";
import {
  createCeremony,
  nominate,
  sealWinner,
  reopenCategory,
  chooseBest,
  weightedScore,
  setCeremony,
  removeNominee,
} from "../src/lib/ceremonies";
test("v1 migration keeps ownership and does not duplicate on repeated import", () => {
  const old = { ...demoLibrary(), schemaVersion: 1 };
  old.entries[0].platform = "PC";
  old.entries[0].format = "physical";
  const l = librarySchema.parse(old);
  assert.equal(l.entries[0].copies.length, 1);
  assert.equal(mergeLibraries(l, l).entries.length, l.entries.length);
  assert.equal(
    librarySchema.safeParse({ ...old, entries: "invalid" }).success,
    false,
  );
});
test("ceremonies are independent of release year and preserve manual judgement", () => {
  let l = librarySchema.parse(demoLibrary());
  const c = createCeremony(2026);
  let k = nominate(nominate(c.categories[0], catalog[0].id), catalog[1].id);
  k = nominate(k, catalog[0].id);
  assert.equal(k.nominees.length, 2);
  k.criteria = [
    { id: "art", name: "Sanat", weight: 2 },
    { id: "sound", name: "Ses", weight: 1 },
  ];
  k.evaluations = [
    { gameId: catalog[0].id, criterionId: "art", score: 10 },
    { gameId: catalog[0].id, criterionId: "sound", score: 7 },
  ];
  assert.equal(weightedScore(k, catalog[0].id), 9);
  assert.equal(weightedScore(k, catalog[1].id), null);
  assert.equal(k.winner, null);
  k = sealWinner(k, catalog[1].id, "Benim kararım");
  assert.throws(() => sealWinner(k, catalog[0].id, ""));
  assert.throws(() => removeNominee(k, catalog[1].id));
  c.categories[0] = k;
  l = setCeremony(l, c);
  l = setCeremony(l, createCeremony(2027));
  assert.equal(l.ceremonies.length, 2);
  l = removeEntry(l, catalog[1].id);
  assert.equal(librarySchema.safeParse(l).success, true);
  const reopened = reopenCategory(k);
  assert.equal(reopened.revisions.length, 1);
  assert.equal(reopened.winner, null);
});
test("Best for Me has one active choice, history and no score coupling", () => {
  let l = librarySchema.parse(demoLibrary());
  l = chooseBest(l, catalog[0].id, "ilk");
  l = chooseBest(l, catalog[1].id, "yeni");
  assert.equal(l.bestHistory.filter((x) => !x.endedAt).length, 1);
  assert.equal(l.bestHistory.length, 2);
  assert.deepEqual(l.ranking, demoLibrary().ranking);
  assert.equal(
    librarySchema.safeParse({
      ...l,
      bestHistory: l.bestHistory.map((b) => ({ ...b, endedAt: null })),
    }).success,
    false,
  );
});
