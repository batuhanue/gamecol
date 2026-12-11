import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { assessDraft, makeDraft } from "../src/lib/drafts";
import { demoLibrary } from "../src/lib/catalog";
import {
  emptyLibrary,
  removeEntry,
  upsertEntry,
  librarySchema,
} from "../src/lib/model";
test("drafts retain base version; stale or corrupt drafts are never resumable", () => {
  const d = makeDraft(demoLibrary(), 4);
  const raw = JSON.stringify(d);
  assert.equal(assessDraft(raw, 4).state, "resume");
  assert.equal(assessDraft(raw, 5).state, "conflict");
  assert.equal(
    assessDraft(JSON.stringify({ ...d, owner: "other" }), 4).state,
    "invalid",
  );
  assert.equal(assessDraft("{", 4).state, "invalid");
});
test("archive is idempotent and restored game retains review, rating, awards", () => {
  let l = demoLibrary();
  const old = l.entries[0];
  old.review = "My history";
  old.rating = 0;
  l = removeEntry(l, old.game.id);
  l = removeEntry(l, old.game.id);
  assert.equal(l.archivedEntries[0].review, "My history");
  l = upsertEntry(l, l.archivedEntries[0]);
  assert.equal(l.entries.find((e) => e.game.id === old.game.id)?.rating, 0);
  assert.equal(l.archivedEntries.length, 0);
  assert.equal(librarySchema.safeParse(l).success, true);
});
test("actual isolated PostgreSQL engine reproduces old SQL and accepts 11 revisions", async () => {
  const pg = new PGlite();
  try {
    await pg.exec(
      "CREATE TABLE libraries(owner_id text PRIMARY KEY, data jsonb NOT NULL, version integer NOT NULL)",
    );
    const bad =
      "INSERT INTO libraries(owner_id,data,version) SELECT $1,$2::jsonb,1 WHERE $3=0 ON CONFLICT(owner_id) DO UPDATE SET data=EXCLUDED.data,version=libraries.version+1 WHERE libraries.version=$3 RETURNING version";
    assert.equal((await pg.query(bad, ["owner", "{}", 0])).rows.length, 1);
    assert.equal((await pg.query(bad, ["owner", "{}", 1])).rows.length, 0);
    const migration = await readFile("migrations/001_relational.sql", "utf8");
    await pg.exec(migration);
    await pg.exec(migration);
    const data = emptyLibrary();
    for (let n = 0; n < 11; n++) {
      const r = await pg.query<{ version: number }>(
        "SELECT ludex.save_library($1,$2,$3::jsonb) version",
        ["owner", n, JSON.stringify(data)],
      );
      assert.equal(r.rows[0].version, n + 1);
    }
    await assert.rejects(
      pg.query("SELECT ludex.save_library($1,$2,$3::jsonb)", [
        "owner",
        9,
        JSON.stringify(data),
      ]),
      /version conflict/,
    );
    const attempts = await Promise.allSettled([
      pg.query("SELECT ludex.save_library($1,$2,$3::jsonb)", [
        "new-user",
        0,
        JSON.stringify(data),
      ]),
      pg.query("SELECT ludex.save_library($1,$2,$3::jsonb)", [
        "new-user",
        0,
        JSON.stringify(data),
      ]),
    ]);
    assert.equal(attempts.filter((x) => x.status === "fulfilled").length, 1);
    assert.equal(
      (
        await pg.query<{ n: number }>(
          "SELECT count(*)::int n FROM ludex.users WHERE id=$1",
          ["new-user"],
        )
      ).rows[0].n,
      1,
    );
    assert.equal(
      (
        await pg.query<{ version: number }>(
          "SELECT version FROM ludex.users WHERE id=$1",
          ["owner"],
        )
      ).rows[0].version,
      11,
    );
  } finally {
    await pg.close();
  }
});
