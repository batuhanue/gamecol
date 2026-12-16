"use client";
import {
  CSSProperties,
  ReactNode,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { Gamepad2, Store } from "lucide-react";
import {
  Brand,
  LogoAsset,
  LogoLevel,
  fitLogo,
  logoLevels,
  logoUrl,
  markInk,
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

// Raster logos carry transparent margins the file box does not show. When
// the image host allows it, the drawn bounds and density are measured once
// per image and kept on the device; otherwise the file box is used as is.
type Ink = { x: number; y: number; w: number; h: number; density: number };
const inkKey = "ludex.logo-ink.v1";
let inks: Record<string, Ink | null> | null = null;
const inkListeners = new Set<() => void>();
function readInks() {
  if (inks) return inks;
  try {
    inks = JSON.parse(localStorage.getItem(inkKey) || "{}");
  } catch {
    inks = {};
  }
  return inks!;
}
function measureInk(logo: LogoAsset) {
  const all = readInks();
  if (logo.imageId in all) return;
  all[logo.imageId] = null;
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.decoding = "async";
  img.onload = () => {
    try {
      const k = Math.min(
          1,
          160 / Math.max(img.naturalWidth, img.naturalHeight),
        ),
        cw = Math.max(1, Math.round(img.naturalWidth * k)),
        ch = Math.max(1, Math.round(img.naturalHeight * k)),
        c = document.createElement("canvas");
      c.width = cw;
      c.height = ch;
      const g = c.getContext("2d", { willReadFrequently: true })!;
      g.drawImage(img, 0, 0, cw, ch);
      const d = g.getImageData(0, 0, cw, ch).data;
      let n = 0,
        x0 = cw,
        y0 = ch,
        x1 = -1,
        y1 = -1;
      for (let j = 0; j < ch; j++)
        for (let i = 0; i < cw; i++)
          if (d[(j * cw + i) * 4 + 3] > 24) {
            n++;
            if (i < x0) x0 = i;
            if (i > x1) x1 = i;
            if (j < y0) y0 = j;
            if (j > y1) y1 = j;
          }
      if (x1 < 0) return;
      const w = x1 - x0 + 1,
        h = y1 - y0 + 1;
      all[logo.imageId] = {
        x: x0 / cw,
        y: y0 / ch,
        w: w / cw,
        h: h / ch,
        density: Math.round((n / (w * h)) * 1000) / 1000,
      };
      localStorage.setItem(inkKey, JSON.stringify(all));
      inkListeners.forEach((l) => l());
    } catch {
      // The host did not allow reading pixels: keep the file box.
    }
  };
  img.src = logoUrl(logo);
}
function useInk(logo: LogoAsset | null) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!logo || !logo.alpha) return;
    const l = () => tick((n) => n + 1);
    inkListeners.add(l);
    measureInk(logo);
    return () => {
      inkListeners.delete(l);
    };
  }, [logo]);
  return logo && typeof window !== "undefined"
    ? readInks()[logo.imageId]
    : null;
}

// Four levels (micro: filters and copies; functional: credits and pickers;
// editorial; one grid cell). Each level is one slot: the mark is fitted
// inside it by optical weight, never stretched, and the slot keeps its size
// whichever brand sits in it. A shown logo stands in for the name, which
// stays for assistive technology and as a tooltip; without a logo the name
// shows on its own.
export function BrandIcon({
  brand,
  level = 2,
  label,
  fallback = "none",
}: {
  brand?: Brand;
  level?: LogoLevel;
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
    ink = useInk(logo),
    name = typeof label === "string" ? label : b?.name,
    [W, H] = logoLevels[level].slot,
    slot = { "--slot-w": W + "px", "--slot-h": H + "px" } as CSSProperties;
  if (mark) {
    const {
        box: [x, y, w, h],
        density,
      } = markInk(mark),
      size = fitLogo({ width: w, height: h }, level, density);
    return (
      <span
        className="brand-icon"
        data-kind="glyph"
        data-level={level}
        title={name}
        style={slot}
      >
        <svg
          viewBox={`${x} ${y} ${w} ${h}`}
          {...size}
          aria-hidden="true"
          focusable="false"
        >
          <path d={mark.path} />
        </svg>
        {label != null && <span className="sr-only">{label}</span>}
      </span>
    );
  }
  if (logo) {
    // The ink is weighed like any mark; the light tile is a margin around
    // it, and the whole tile stays inside the slot.
    const padY = level === 1 ? 2 : 3,
      padX = padY * 2,
      box = ink
        ? { width: logo.width * ink.w, height: logo.height * ink.h }
        : logo,
      fit = fitLogo(box, level, ink ? ink.density : 0.6),
      k = Math.min(1, (W - padX * 2) / fit.width, (H - padY * 2) / fit.height),
      drawn = { width: fit.width * k, height: fit.height * k },
      tile = { width: drawn.width + padX * 2, height: drawn.height + padY * 2 },
      scale = drawn.width / box.width,
      full = { width: logo.width * scale, height: logo.height * scale };
    return (
      <span
        className="brand-icon"
        data-kind="logo"
        data-level={level}
        title={name}
        style={slot}
      >
        <span className="brand-tile" style={tile}>
          <span className="brand-ink" style={drawn}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoUrl(logo)}
              alt=""
              width={Math.round(full.width * 10) / 10}
              height={Math.round(full.height * 10) / 10}
              style={
                ink
                  ? {
                      marginLeft: -ink.x * full.width,
                      marginTop: -ink.y * full.height,
                    }
                  : undefined
              }
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFailed(logo.imageId)}
            />
          </span>
        </span>
        {label != null && <span className="sr-only">{label}</span>}
      </span>
    );
  }
  if (fallback === "none") return label ?? null;
  return (
    <>
      <span
        className="brand-icon"
        data-kind="fallback"
        data-level={level}
        aria-hidden="true"
        style={slot}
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
  const {
    box: [x, y, w, h],
    density,
  } = markInk(m);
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
        {...fitLogo({ width: w, height: h }, 2, density)}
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
