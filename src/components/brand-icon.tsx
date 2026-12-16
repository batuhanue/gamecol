"use client";
import { BrandImage } from "./brand-image";
import { ReactNode, useState, useSyncExternalStore } from "react";
import { Gamepad2, Store } from "lucide-react";
import {
  Brand,
  LogoAsset,
  logoUrl,
  logoSize,
  logoLevels,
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
// credits) and editorial. A shown logo stands in for the name, which stays
// for assistive technology and as a tooltip; without a logo the name shows.
// Sizes come from the registry's metadata, so loading never moves the row.
export function BrandIcon({
  brand,
  level = 2,
  label,
  fallback = "none",
}: {
  brand?: Brand;
  level?: 1 | 2 | 3 | "cell";
  label?: ReactNode;
  fallback?: "none" | "mark";
}) {
  const logos = useBrandLogos(),
    b = withLogo(brand, logos),
    [failed, setFailed] = useState(""),
    shown = b && showsLogo(b),
    mark = shown ? b.mark : undefined,
    logo =
      shown && !mark && b.logo && failed !== b.logo.imageId ? b.logo : null,
    name = typeof label === "string" ? label : b?.name;
  const slot = {
    width: logoLevels[level].maxWidth + 8,
    height: logoLevels[level].height + 4,
  };
  if (mark) {
    const [x, y, w, h] = mark.box;
    return (
      <span
        className="brand-icon"
        style={slot}
        data-level={level}
        data-kind="glyph"
        title={name}
      >
        <svg
          viewBox={`${x} ${y} ${w} ${h}`}
          {...logoSize({ width: w, height: h }, level)}
          aria-hidden="true"
          focusable="false"
        >
          <path d={mark.path} />
        </svg>
        {label != null && <span className="sr-only">{label}</span>}
      </span>
    );
  }
  if (logo)
    return (
      <span
        className="brand-icon"
        style={slot}
        data-level={level}
        data-kind="logo"
        title={name}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <BrandImage
          level={level}
          src={logoUrl(logo)}
          alt=""
          {...logoSize(logo, level)}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(logo.imageId)}
        />
        {label != null && <span className="sr-only">{label}</span>}
      </span>
    );
  if (fallback === "none") return label ?? null;
  return (
    <>
      <span
        className="brand-icon"
        style={slot}
        data-level={level}
        data-kind="fallback"
        aria-hidden="true"
      >
        {b?.category === "store" ? (
          <Store size={level === 1 ? 14 : 16} />
        ) : b && b.category !== "company" ? (
          <span className="brand-mark">{b.short}</span>
        ) : (
          <Gamepad2 size={level === 1 ? 14 : 16} />
        )}
      </span>
      {label}
    </>
  );
}

// A store as an app-style tile in the brand's own colour, its mark in
// the contrasting ink. The tile is the link; the name is its label.
export function StoreTile({ store, href }: { store: Brand; href: string }) {
  const m = showsLogo(store) ? store.mark : undefined;
  if (!m?.color) return null;
  const [x, y, w, h] = m.box;
  return (
    <a
      className="store-tile"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={store.name}
      style={{ background: m.color, color: inkOn(m.color) }}
    >
      <svg
        viewBox={`${x} ${y} ${w} ${h}`}
        {...logoSize({ width: w, height: h }, 2)}
        aria-hidden="true"
        focusable="false"
      >
        <path d={m.path} />
      </svg>
      <span className="sr-only">{store.name}</span>
    </a>
  );
}
// White unless the brand colour is too light for it (WCAG 3:1 for marks).
function inkOn(hex: string) {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return 1.05 / (L + 0.05) >= 3 ? "#fff" : "#111";
}
