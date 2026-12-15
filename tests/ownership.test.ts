import test from "node:test";
import assert from "node:assert/strict";
import {
  newEntry,
  effectiveCopies,
  ownershipAudit,
  copySchema,
  withCopies,
  entrySchema,
} from "../src/lib/model";
import { catalog } from "../src/lib/catalog";
test("no inferred ownership on tracking, wishlist or last removal", () => {
  for (const game of [...catalog, { ...catalog[0], platforms: [] }]) {
    const e = newEntry(game, "wishlist");
    assert.deepEqual([e.format, e.platform, ...effectiveCopies(e)], [null, ""]);
    const tracked = withCopies({ ...e, rating: 0, review: "ok" }, [
      copySchema.parse({ id: "1", platform: "PC", ownership: "physical" }),
    ]);
    const removed = entrySchema.parse(withCopies(tracked, []));
    assert.deepEqual(effectiveCopies(removed), []);
    assert.equal(ownershipAudit(removed), null);
    assert.equal(removed.review, "ok");
    assert.equal(removed.rating, 0);
  }
});
test("audit leaves ambiguous legacy data untouched", () => {
  const e = entrySchema.parse({
    ...newEntry(catalog[0]),
    format: "digital",
    platform: "PC",
  });
  const raw = JSON.stringify(e);
  assert.equal(ownershipAudit(e)?.platform, "PC");
  assert.deepEqual(effectiveCopies(e), []);
  assert.equal(JSON.stringify(e), raw);
});
