import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { fixtures } from "./catalog-fixtures";
import { mapGame } from "../src/lib/igdb-client";
import {
  emptyLibrary,
  newEntry,
  librarySchema,
  copySchema,
  withCopies,
  effectiveCopies,
} from "../src/lib/model";
test("18 catalog responses keep release semantics and personal data through account storage", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "CREATE TABLE public.libraries(owner_id text PRIMARY KEY,data jsonb,version int,updated_at timestamptz)",
    );
    for (const file of (await readdir("migrations")).sort())
      await db.exec(await readFile("migrations/" + file, "utf8"));
    const library = emptyLibrary();
    library.entries = fixtures.map((raw) => newEntry(mapGame(raw)));
    library.ranking = library.entries.map((e) => e.game.id);
    const old = library.entries[2];
    library.entries[2] = withCopies({ ...old, review: "Keep", rating: 0 }, [
      copySchema.parse({
        id: "x",
        ownership: "physical",
        platform: "Xbox",
        platformId: 11,
        compatibleDevice: "Xbox Series X",
        itemStates: {
          box: "na",
          disc: "present",
          map: "missing",
          manual: "unknown",
        },
        items: [{ id: "disc", name: "Disk", present: true }],
      }),
    ]);
    await db.query("select ludex.account_save_library('qa',0,$1::jsonb)", [
      JSON.stringify(library),
    ]);
    const response = await db.query<{ data: unknown }>(
      "select ludex.account_read_library('qa') data",
    );
    const actual = librarySchema.parse(response.rows[0].data);
    assert.equal(actual.entries.length, 18);
    for (const expected of library.entries) {
      const e = actual.entries.find((v) => v.game.id === expected.game.id)!;
      assert.deepEqual(
        JSON.parse(JSON.stringify(e.game)),
        JSON.parse(JSON.stringify(expected.game)),
      );
      assert.equal(effectiveCopies(e).length, expected.copies.length);
    }
    const e = actual.entries.find((v) => v.game.id === old.game.id)!;
    assert.equal(e.review, "Keep");
    assert.equal(e.rating, 0);
    assert.deepEqual(e.copies, library.entries[2].copies);
    assert.deepEqual(e.game.platforms, ["Xbox"]);
    assert.equal(library.entries[0].game.platformInfo?.at(-1)?.retired, true);
    assert.equal(library.entries[13].game.releaseLabel, "2035 · 2. çeyrek");
    assert.deepEqual(library.entries[17].game.websites, [
      "https://example.org",
    ]);
    assert.notEqual(library.entries[5].game.id, library.entries[6].game.id);
  } finally {
    await db.close();
  }
});
