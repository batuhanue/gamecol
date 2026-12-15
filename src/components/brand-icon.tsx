"use client";
import { useState, useSyncExternalStore } from "react";
import { Gamepad2, Store } from "lucide-react";
import {
  Brand,
  LogoAsset,
  logoUrl,
  opticalSize,
  showsLogo,
  validLogo,
} from "@/lib/brands";

// Shared platform logo metadata, loaded once per session and kept on the
// device for a week (IDs and sizes only, never the images).
const storeKey = "ludex.brands.v1",
  week = 7 * 86400000;
let logos: Record<number, LogoAsset> = {},
  started = false;
const listeners = new Set<() => void>();
function load() {
  if (started || typeof window === "undefined") return;
  started = true;
  try {
    const cached = JSON.parse(localStorage.getItem(storeKey) || "null");
    if (cached && Date.now() - cached.at < week) {
      logos = clean(cached.platforms);
      return;
    }
  } catch {}
  fetch("/api/brands")
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (!d?.platforms) return;
      logos = clean(d.platforms);
      listeners.forEach((l) => l());
      if (d.source === "igdb")
        try {
          localStorage.setItem(
            storeKey,
            JSON.stringify({ at: Date.now(), platforms: logos }),
          );
        } catch {}
    })
    .catch(() => {});
}
function clean(raw: unknown) {
  const out: Record<number, LogoAsset> = {};
  if (raw && typeof raw === "object")
    for (const [k, v] of Object.entries(raw))
      if (Number.isSafeInteger(+k) && validLogo(v)) out[+k] = v;
  return out;
}
const subscribe = (l: () => void) => {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
};
const empty = {};
export function useBrandLogos() {
  return useSyncExternalStore(
    subscribe,
    () => logos,
    () => empty as Record<number, LogoAsset>,
  );
}
export function hasLogo(b: Brand | undefined, l: Record<number, LogoAsset>) {
  return showsLogo(withLogo(b, l));
}
export function withLogo(b: Brand | undefined, l: Record<number, LogoAsset>) {
  if (!b || b.logo || b.providerId == null || b.category !== "platform")
    return b;
  const logo = l[b.providerId];
  return logo ? { ...b, logo } : b;
}

// Three densities: micro (metadata, filters), functional (pickers, copies,
// links) and editorial (credits). The box is fixed, so a missing or slow
// logo never moves the layout.
const boxes = {
  1: { width: 30, height: 18 },
  2: { width: 44, height: 26 },
  3: { width: 104, height: 44 },
} as const;
// Without a logo the name beside it already speaks: "none" adds nothing,
// "space" keeps an empty box so a column of rows stays aligned, "mark"
// shows the monogram (or a generic glyph) where no name is visible.
export function BrandIcon({
  brand,
  level = 2,
  fallback = "none",
}: {
  brand?: Brand;
  level?: 1 | 2 | 3;
  fallback?: "none" | "space" | "mark";
}) {
  const logos = useBrandLogos(),
    b = withLogo(brand, logos),
    [failed, setFailed] = useState(""),
    box = boxes[level];
  const shown = b && showsLogo(b),
    logo = shown && b.logo && failed !== b.logo.imageId ? b.logo : null,
    mark = shown && !logo ? b.mark : undefined;
  if (!logo && !mark && fallback === "none") return null;
  return (
    <span
      className="brand-icon"
      data-level={level}
      data-kind={
        logo || mark
          ? "logo"
          : fallback === "space"
            ? "space"
            : b
              ? "mark"
              : "generic"
      }
      // Every kind holds the level's box, so loading never moves the row
      // and a store without a mark still lines up with those that have one.
      style={{
        width: box.width,
        height: box.height,
        minWidth: box.width,
        minHeight: box.height,
      }}
      aria-hidden="true"
    >
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl(logo)}
          alt=""
          {...opticalSize(logo, box)}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(logo.imageId)}
        />
      ) : mark ? (
        // A square mark is sized like any logo: same area, same safe area.
        <svg
          viewBox="0 0 24 24"
          {...opticalSize({ width: 1, height: 1 }, box)}
          focusable="false"
        >
          <path d={mark} />
        </svg>
      ) : fallback === "space" ? null : b && b.category !== "company" ? (
        b.category === "store" ? (
          <Store size={level === 1 ? 14 : 16} />
        ) : (
          <span className="brand-mark">{b.short}</span>
        )
      ) : (
        <Gamepad2 size={level === 1 ? 14 : 16} />
      )}
    </span>
  );
}
