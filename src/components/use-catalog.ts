"use client";
import { useEffect, useState } from "react";
import { Game, gameSchema } from "@/lib/model";
import { preferCatalog } from "@/lib/catalog-data";
const requests = new Map<number, Promise<Game | null>>();
export function lookup(id: number, force = false) {
  const active = requests.get(id);
  if (active) return active;
  const task = fetch("/api/games?id=" + id + (force ? "&refresh=1" : ""), {
    cache: "no-store",
    signal: AbortSignal.timeout(23000),
  })
    .then(async (r) => {
      if (!r.ok) throw Error("Katalog bağlantısı kesildi");
      const raw = (await r.json()).games;
      if (!Array.isArray(raw)) throw Error();
      if (!raw.length) return null;
      const game = gameSchema.parse(raw[0]);
      if (game.igdbId !== id) throw Error();
      return game;
    })
    .finally(() => requests.delete(id));
  requests.set(id, task);
  return task;
}
export function useCatalog(seed: Game, enabled: boolean) {
  const [attempt, retry] = useState(0);
  const [result, set] = useState<{
    id: number;
    data?: Game | null;
    failed?: boolean;
  }>();
  const id = seed.igdbId;
  useEffect(() => {
    if (!id || !enabled) return;
    let ignore = false;
    set(undefined);
    lookup(id, attempt > 0)
      .then((data) => {
        if (!ignore) set({ id, data });
      })
      .catch(() => {
        if (!ignore) set({ id, failed: true });
      });
    return () => {
      ignore = true;
    };
  }, [id, enabled, attempt]);
  const row = id && result?.id === id ? result : null;
  const game = row?.data ? preferCatalog(seed, row.data) : seed;
  const state =
    !enabled || !id
      ? "local"
      : !row
        ? "loading"
        : row.failed
          ? seed.fetchedAt
            ? "stale"
            : "unavailable"
          : !row.data
            ? "missing"
            : game === seed &&
                row.data !== seed &&
                seed.checksum !== row.data.checksum
              ? "stale"
              : row.data.missingServices?.length
                ? "partial"
                : "ready";
  return { game, state, refresh: () => retry((n) => n + 1) };
}
