import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { demoLibrary, catalog } from "../src/lib/catalog";
import {
  createCeremony,
  setCeremony,
  nominate,
  sealWinner,
  chooseBest,
} from "../src/lib/ceremonies";
import { librarySchema, removeEntry } from "../src/lib/model";
test("play sessions, ceremony resume, preferences and archive survive relational migration", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "CREATE TABLE public.libraries(owner_id text PRIMARY KEY,data jsonb,version int,updated_at timestamptz)",
    );
    for (const name of [
      "001_relational.sql",
      "002_sessions.sql",
      "003_entry_updates.sql",
      "004_play_history.sql",
    ]) {
      await db.exec(await readFile("migrations/" + name, "utf8"));
    }
    let l = demoLibrary();
    l.entries[0].playSessions = [
      {
        id: "session-1",
        date: "2026-12-11",
        minutes: 42,
        platform: "Xbox",
        note: "Memory",
      },
    ];
    const previousHours = l.entries[0].hours;
    l.preferences = { background: "night", motion: false, opaque: true };
    const c = createCeremony(2026);
    c.currentCategory = c.categories[0].id;
    c.stage = "decision";
    c.categories[0] = nominate(c.categories[0], catalog[0].id);
    l = setCeremony(l, c);
    l = chooseBest(l, catalog[0].id, "Favorite");
    await db.query("SELECT ludex.save_library($1,$2,$3::jsonb)", [
      "owner",
      0,
      JSON.stringify(l),
    ]);
    const read = async () =>
      librarySchema.parse(
        (
          await db.query<{ data: unknown }>(
            "SELECT ludex.read_library($1) data",
            ["owner"],
          )
        ).rows[0].data,
      );
    let saved = await read();
    const entry = saved.entries.find(
      (e) => e.game.id === l.entries[0].game.id,
    )!;
    assert.equal(entry.playSessions[0].minutes, 42);
    assert.equal(entry.hours, previousHours);
    assert.equal(saved.ceremonies[0].stage, "decision");
    assert.equal(saved.preferences?.background, "night");
    entry.playSessions.push({
      id: "session-2",
      date: "2026-12-12",
      minutes: 18,
      platform: "PC",
      note: "",
    });
    await db.query("SELECT ludex.patch_entry($1,$2,$3::jsonb,$4,$5::jsonb)", [
      "owner",
      1,
      JSON.stringify(entry),
      true,
      JSON.stringify(saved.ranking),
    ]);
    saved = await read();
    const selected = saved.ceremonies[0];
    selected.categories[0] = sealWinner(
      selected.categories[0],
      catalog[0].id,
      "Memory",
    );
    saved = removeEntry(saved, catalog[0].id);
    await db.query("SELECT ludex.save_library($1,$2,$3::jsonb)", [
      "owner",
      2,
      JSON.stringify(saved),
    ]);
    const after = await read();
    assert.equal(after.archivedEntries[0].playSessions.length, 2);
    assert.equal(after.ceremonies[0].categories[0].winner, catalog[0].id);
    assert.equal(after.bestHistory[0].gameId, catalog[0].id);
    await db.exec(await readFile("migrations/004_play_history.sql", "utf8"));
    assert.equal((await read()).archivedEntries[0].playSessions.length, 2);
  } finally {
    await db.close();
  }
});
