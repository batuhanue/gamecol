"use client";
import { BrandImage } from "./brand-image";
import { useState, useEffect } from "react";
import type { Game } from "@/lib/model";
import { normalizeTitle } from "@/lib/steamgriddb-client";

type Accent = { hero?: string; logo?: string };
const cache = new Map<number, Accent>();
// Only decorate a visible scene. Never copy a suggestion into a collection record.
export function useSpotlight(game: Game, enabled: boolean) {
  const [loaded, setLoaded] = useState<{ id: number; art: Accent }>();
  const id = game.igdbId;
  useEffect(() => {
    if (!id || !enabled || cache.has(id)) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await fetch("/api/artwork?igdb=" + id + "&spotlight=1", {
          signal: ctrl.signal,
        });
        if (!r.ok) return;
        const { art, title } = await r.json();
        if (
          ctrl.signal.aborted ||
          !art ||
          normalizeTitle(title) !== normalizeTitle(game.title)
        )
          return;
        if (cache.size >= 30) cache.delete(cache.keys().next().value!);
        cache.set(id, art);
        setLoaded({ id, art });
      } catch {
        /* IGDB remains visible on provider failure */
      }
    }, 420);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [id, enabled, game.title]);
  return id && enabled
    ? loaded?.id === id
      ? loaded.art
      : cache.get(id)
    : undefined;
}
export function Wordmark({
  src,
  title,
  className,
}: {
  src?: string;
  title: string;
  className?: string;
}) {
  const [broken, setBroken] = useState("");
  return src && broken !== src ? (
    <BrandImage
      alt={title}
      className={className}
      src={src}
      onError={() => setBroken(src)}
    />
  ) : (
    <h1>{title}</h1>
  );
}
