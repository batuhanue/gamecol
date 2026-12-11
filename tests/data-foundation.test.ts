import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { demoLibrary } from "../src/lib/catalog";
import {
  allEntries,
  copySchema,
  withCopies,
  linkCatalogGame,
  librarySchema,
  upsertEntry,
  mergeLibraries,
  emptyLibrary,
} from "../src/lib/model";
import { entryDelta } from "../src/lib/library-delta";
test("multi-copy records, explicit identity link, conservative backup merge", () => {
  const base = demoLibrary();
  const e = base.entries[0];
  const copies = ["Xbox 360", "Xbox Series X", "PC", "Xbox 360"].map(
    (platform, i) =>
      copySchema.parse({
        id: "copy-" + i,
        platform,
        ownership: i === 0 || i === 3 ? "physical" : "digital",
      }),
  );
  const linked = linkCatalogGame(withCopies(e, copies), {
    ...e.game,
    id: "igdb-123",
    igdbId: 123,
  });
  assert.equal(linked.game.id, e.game.id);
  assert.equal(linked.copies.length, 4);
  let next = upsertEntry(base, linked);
  assert.equal(librarySchema.safeParse(next).success, true);
  assert.equal(entryDelta(base, next)?.entry.game.igdbId, 123);
  assert.equal(
    mergeLibraries(emptyLibrary(), next).entries.length,
    next.entries.length,
  );
  assert.throws(() => mergeLibraries(base, next), /farklı veri/);
});
test("record-level SQL preserves unrelated rows and legacy import is guarded and idempotent", async () => {
  const pg = new PGlite();
  try {
    await pg.exec(
      "CREATE TABLE public.libraries(owner_id text PRIMARY KEY,data jsonb NOT NULL,version int NOT NULL)",
    );
    for (const name of [
      "001_relational.sql",
      "002_sessions.sql",
      "003_entry_updates.sql",
    ])
      await pg.exec(await readFile("migrations/" + name, "utf8"));
    const base = demoLibrary();
    await pg.query("INSERT INTO public.libraries VALUES($1,$2::jsonb,$3)", [
      "owner",
      JSON.stringify(base),
      7,
    ]);
    assert.equal(
      (
        await pg.query<{ v: number }>(
          "SELECT ludex.import_legacy($1,$2,$3,$4::jsonb) v",
          ["owner", 7, "fixture", JSON.stringify(base)],
        )
      ).rows[0].v,
      1,
    );
    assert.equal(
      (
        await pg.query<{ v: number }>(
          "SELECT ludex.import_legacy($1,$2,$3,$4::jsonb) v",
          ["owner", 7, "fixture", JSON.stringify(base)],
        )
      ).rows[0].v,
      0,
    );
    const e = base.entries[0];
    const copy = copySchema.parse({
      id: "copy-a",
      platform: "Xbox Series X",
      ownership: "physical",
    });
    const next = linkCatalogGame(
      withCopies({ ...e, review: "New review" }, [
        copy,
        { ...copy, id: "copy-b" },
      ]),
      { ...e.game, igdbId: 123, id: "igdb-123" },
    );
    await pg.query("SELECT ludex.patch_entry($1,$2,$3::jsonb,$4,$5::jsonb)", [
      "owner",
      1,
      JSON.stringify(next),
      true,
      JSON.stringify(base.ranking),
    ]);
    const r = await pg.query<{ data: unknown }>(
      "SELECT ludex.read_library($1) data",
      ["owner"],
    );
    const d = librarySchema.parse(r.rows[0].data);
    assert.equal(
      d.entries.find((e) => e.game.id === next.game.id)?.copies.length,
      2,
    );
    assert.equal(
      d.entries.find((e) => e.game.id === next.game.id)?.game.igdbId,
      123,
    );
    assert.equal(d.entries.length, base.entries.length);
    assert.equal(d.awards.length, base.awards.length);
    assert.equal(
      (await pg.query<{ v: number }>("SELECT version v FROM public.libraries"))
        .rows[0].v,
      7,
    );
    await assert.rejects(
      pg.query("SELECT ludex.patch_entry($1,$2,$3::jsonb,$4,$5::jsonb)", [
        "owner",
        1,
        JSON.stringify(next),
        true,
        JSON.stringify(base.ranking),
      ]),
      /version conflict/,
    );
  } finally {
    await pg.close();
  }
});
