import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import { demoLibrary } from "../src/lib/catalog";
import { assessDraft, makeDraft } from "../src/lib/drafts";
test("accounts isolate game metadata, reviews, drafts and versions", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "CREATE TABLE public.libraries(owner_id text PRIMARY KEY,data jsonb,version int,updated_at timestamptz)",
    );
    for (const f of (await readdir("migrations")).sort())
      await db.exec(await readFile("migrations/" + f, "utf8"));
    const lib = demoLibrary(),
      other = "u_" + "1".repeat(64);
    assert.equal(
      assessDraft(JSON.stringify(makeDraft(lib, 0)), 0, other).state,
      "invalid",
    );
    const first = lib.entries[0],
      title = first.game.title;
    await db.query("SELECT ludex.save_library('owner',0,$1::jsonb)", [
      JSON.stringify(lib),
    ]);
    first.game.title = "Different";
    first.review = "Private";
    await db.query("SELECT ludex.account_save_library($1,0,$2::jsonb)", [
      other,
      JSON.stringify(lib),
    ]);
    const value = async (id: string) =>
      (
        await db.query<{ data: typeof lib }>(
          "select ludex.account_read_library($1) data",
          [id],
        )
      ).rows[0].data.entries.find((e) => e.game.id === first.game.id)!;
    assert.equal((await value("owner")).game.title, title);
    assert.equal((await value(other)).review, "Private");
    first.review = "Updated";
    await db.query(
      "SELECT ludex.account_patch_entry($1,1,$2::jsonb,true,$3::jsonb)",
      [other, JSON.stringify(first), JSON.stringify(lib.ranking)],
    );
    assert.equal((await value(other)).review, "Updated");
    assert.notEqual((await value("owner")).review, "Updated");
  } finally {
    await db.close();
  }
});
