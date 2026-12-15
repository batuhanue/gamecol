"use client";
import { useRef, useState, useEffect } from "react";
import { Entry, Game, Library, allEntries, ownershipAudit } from "@/lib/model";
import { preferCatalog } from "@/lib/catalog-data";
import { lookup } from "./use-catalog";
import type { useLibrary } from "./use-library";
export default function CatalogRefresh({
  store,
}: {
  store: ReturnType<typeof useLibrary>;
}) {
  const { library } = store;
  const rows = allEntries(library),
    candidates = rows.filter((e) => e.game.igdbId);
  const review = rows.filter(ownershipAudit);
  const [busy, setBusy] = useState(false),
    [progress, count] = useState(0),
    [notice, say] = useState(""),
    [preview, set] = useState<{
      base: Library;
      changes: Map<string, Game>;
      skipped: number;
    }>();
  const run = useRef(0);
  useEffect(
    () => () => {
      run.current++;
    },
    [],
  );
  async function compare() {
    const token = ++run.current,
      changes = new Map<string, Game>();
    let skipped = 0;
    set(undefined);
    say("");
    count(0);
    setBusy(true);
    for (const [i, { game }] of candidates.entries()) {
      if (token !== run.current) return;
      try {
        const result = await lookup(game.igdbId!, true);
        if (
          !result ||
          result.profile !== "detail" ||
          result.missingServices?.length
        )
          skipped++;
        else {
          const fresh = preferCatalog(game, result);
          const signature = (g: Game) =>
            JSON.stringify({ ...g, fetchedAt: undefined });
          if (signature(fresh) !== signature(game)) changes.set(game.id, fresh);
        }
      } catch {
        skipped++;
      }
      if (token !== run.current) return;
      count(i + 1);
      if (i + 1 < candidates.length)
        await new Promise((r) => setTimeout(r, 550));
    }
    setBusy(false);
    set({ base: library, changes, skipped });
  }
  function apply() {
    if (!preview || library !== preview.base || store.dirty) return;
    const patch = (e: Entry) => ({
      ...e,
      game: preview.changes.get(e.game.id) ?? e.game,
    });
    const next = {
      ...library,
      entries: library.entries.map(patch),
      archivedEntries: library.archivedEntries.map(patch),
    };
    if (new Blob([JSON.stringify({ data: next, version: 0 })]).size > 2980000) {
      say("Toplu güncelleme boyut sınırını aşıyor. Oyunları tek tek yenile.");
      return;
    }
    store.exportData();
    if (!store.update(next)) {
      say("Güncelleme uygulanamadı.");
      return;
    }
    set(undefined);
    say("Künyeler yerel taslağa alındı. Bulut durumunu kontrol et.");
  }
  if (!review.length && !candidates.length) return null;
  return (
    <section className="info-card micro-stack">
      <h3>Katalog denetimi</h3>
      {!!review.length && (
        <details>
          <summary>İncelenecek eski kayıtlar · {review.length}</summary>
          <p>Oyun detayında Kopyam bölümünden sahipliği doğrula.</p>
          {review.map((e) => (
            <p key={e.game.id}>{e.game.title}</p>
          ))}
        </details>
      )}
      {!!candidates.length && store.mode === "cloud" && (
        <>
          <p className="muted small">
            {candidates.length} oyun için değişiklikleri kaydetmeden
            karşılaştır.
          </p>
          {busy ? (
            <button
              className="button"
              onClick={() => {
                run.current++;
                setBusy(false);
              }}
            >
              Durdur · {progress}/{candidates.length}
            </button>
          ) : (
            <button className="button" onClick={compare}>
              Künyeleri karşılaştır
            </button>
          )}
          {preview && (
            <>
              <p role="status">
                {preview.changes.size} değişiklik · {preview.skipped} alınamayan
                kayıt
              </p>
              {Array.from(preview.changes.values()).map((g) => (
                <small key={g.id}>
                  {g.title} · {g.platforms.length} platform ·{" "}
                  {g.editions?.length ?? 0} baskı
                </small>
              ))}
              {preview.base !== library ? (
                <p>Arşiv değişti. Yeniden karşılaştır.</p>
              ) : (
                preview.changes.size > 0 && (
                  <button
                    disabled={store.dirty || store.saving}
                    className="button primary"
                    onClick={apply}
                  >
                    Yedekle ve künyeleri güncelle
                  </button>
                )
              )}
            </>
          )}
          {notice && <p role="status">{notice}</p>}
        </>
      )}
    </section>
  );
}
