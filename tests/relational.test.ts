import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { catalog, demoLibrary } from "../src/lib/catalog";
import { librarySchema, removeEntry } from "../src/lib/model";
import {
  chooseBest,
  createCeremony,
  nominate,
  sealWinner,
  setCeremony,
} from "../src/lib/ceremonies";
test("relational transaction round trip, user isolation, conflict and rollback", async () => {
  const db = new PGlite();
  try {
    await db.exec(await readFile("migrations/001_relational.sql", "utf8"));
    let l = librarySchema.parse(demoLibrary());
    const c = createCeremony(2026);
    c.categories = c.categories.slice(0, 1);
    c.categories[0] = sealWinner(
      nominate(c.categories[0], catalog[0].id),
      catalog[0].id,
      "Işık ve hatıralar",
    );
    l = chooseBest(setCeremony(l, c), catalog[0].id, "İlk seçim");
    l = removeEntry(l, catalog[0].id);
    await db.query("SELECT ludex.save_library($1,$2,$3::jsonb)", [
      "alice",
      0,
      JSON.stringify(l),
    ]);
    const r = await db.query<{ data: unknown }>(
      "SELECT ludex.read_library($1) data",
      ["alice"],
    );
    const loaded = librarySchema.parse(r.rows[0].data);
    assert.equal(loaded.archivedEntries[0].game.id, catalog[0].id);
    assert.equal(loaded.ceremonies[0].categories[0].winner, catalog[0].id);
    assert.equal(loaded.bestHistory[0].gameId, catalog[0].id);
    assert.equal(loaded.entries.length, l.entries.length);
    assert.equal(
      (await db.query<{data:unknown}>("SELECT ludex.read_library($1) data", ["bob"])).rows[0]
        .data,
      null,
    );
    await assert.rejects(
      db.query("SELECT ludex.save_library($1,$2,$3::jsonb)", [
        "alice",
        0,
        JSON.stringify(l),
      ]),
      /version conflict/,
    );
    const invalid = structuredClone(l);
    invalid.bestHistory.push({ ...invalid.bestHistory[0], id: "second" });
    await assert.rejects(
      db.query("SELECT ludex.save_library($1,$2,$3::jsonb)", [
        "alice",
        1,
        JSON.stringify(invalid),
      ]),
      /one_active_best/,
    );
    assert.equal(
      (await db.query<{version:number}>("SELECT version FROM ludex.users WHERE id=$1", ["alice"]))
        .rows[0].version,
      1,
    );
    await db.query("SELECT ludex.save_library($1,$2,$3::jsonb)", [
      "alice",
      1,
      JSON.stringify(l),
    ]);
    assert.equal(
      (await db.query<{n:number}>("SELECT count(*)::int n FROM ludex.winners")).rows[0].n,
      1,
    );
  } finally {
    await db.close();
  }
});
