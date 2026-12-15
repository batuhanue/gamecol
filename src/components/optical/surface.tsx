"use client";
import { useEffect, useId, useRef, useState } from "react";
import { displacement, materials, Material, Shape } from "@/lib/optical";
const cache = new Map<string, { url: string; mask?: string }>();
const rounded: Shape = { kind: "rounded" };
function mapImage(data: Uint8ClampedArray, w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const image = ctx.createImageData(w, h);
  image.data.set(data);
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}
function maps(
  w: number,
  h: number,
  m: Material,
  shape: Shape,
  adaptive: boolean,
) {
  const key = JSON.stringify([
    w,
    h,
    m.radius,
    m.bezel,
    m.zoom,
    m.mergeRadius,
    shape,
    adaptive,
  ]);
  const hit = cache.get(key);
  if (hit) return hit;
  const d = displacement(w, h, m, shape, adaptive ? 2400 : 14000),
    out = {
      url: mapImage(d.rgba, d.width, d.height),
      ...(shape.kind === "union"
        ? { mask: mapImage(d.alpha, d.width, d.height) }
        : {}),
    };
  if (cache.size >= 48) cache.delete(cache.keys().next().value!);
  cache.set(key, out);
  return out;
}
// A stretching surface (the moving lens) keeps the map made for its resting
// width, read from the nearest [data-rest], and lays it out in three parts:
// both ends at their true size, the middle stretched between them. The ends
// keep their curvature while the width springs, and no map is made per frame.
function lay(
  parts: (SVGFEImageElement | null)[],
  w: number,
  h: number,
  rest: number,
  cap: number,
) {
  const [mid, left, right] = parts;
  const c = Math.min(cap, w / 2, rest / 2),
    s = (w - 2 * c) / Math.max(1, rest - 2 * c);
  const set = (
    fe: SVGFEImageElement | null,
    x: number,
    width: number,
    fit: string,
  ) => {
    if (!fe) return;
    fe.setAttribute("x", String(x));
    fe.setAttribute("width", String(Math.max(0, width)));
    fe.setAttribute("height", String(h));
    fe.setAttribute("preserveAspectRatio", fit);
  };
  set(mid, c - c * s, rest * s, "none");
  set(left, 0, c, "xMinYMid slice");
  set(right, w - c, c, "xMaxYMid slice");
}
export function OpticalSurface({
  material = materials.Liquid,
  shape = rounded,
  renderer = "auto",
  adaptive = false,
  stretch = false,
  onRenderer,
}: {
  material?: Material;
  shape?: Shape;
  renderer?: "auto" | "css";
  adaptive?: boolean;
  stretch?: boolean;
  onRenderer?: (v: string) => void;
}) {
  const id = "ludex-optic-" + useId().replace(/[^a-zA-Z0-9_-]/g, ""),
    root = useRef<HTMLSpanElement>(null),
    image = useRef<SVGFEImageElement>(null),
    left = useRef<SVGFEImageElement>(null),
    right = useRef<SVGFEImageElement>(null),
    filter = useRef<SVGFilterElement>(null),
    layer = useRef<HTMLSpanElement>(null),
    [active, setActive] = useState(false);
  const current = useRef(onRenderer);
  current.current = onRenderer;
  useEffect(() => {
    const el = root.current,
      fe = image.current,
      f = filter.current,
      l = layer.current;
    if (!el || !fe || !f || !l) return;
    const transparency = matchMedia("(prefers-reduced-transparency: reduce)"),
      contrast = matchMedia("(prefers-contrast: more)");
    let disposed = false,
      lastMap = "",
      lastStyle = "";
    function update() {
      if (disposed || !el || !fe || !f || !l) return;
      const w = Math.round(el.clientWidth),
        h = Math.round(el.clientHeight),
        rest = stretch
          ? Math.round(
              Number(el.closest<HTMLElement>("[data-rest]")?.dataset.rest) || w,
            )
          : w;
      const supports =
        renderer === "auto" &&
        w > 1 &&
        h > 1 &&
        !transparency.matches &&
        !contrast.matches &&
        CSS.supports("backdrop-filter", `url(#${id})`) &&
        /Chrom(?:e|ium)|Edg\//.test(navigator.userAgent) &&
        !/iPhone|iPad|CriOS/.test(navigator.userAgent);
      // CSS API detection is only a routing heuristic; actual output is measured in the lab.
      if (w < 2 || h < 2) return;
      if (supports || shape.kind === "union") {
        const m = maps(rest, h, material, shape, adaptive);
        if (m.url !== lastMap) {
          for (const part of [fe, left.current, right.current])
            part?.setAttribute("href", m.url);
          lastMap = m.url;
        }
        if (stretch)
          lay([fe, left.current, right.current], w, h, rest, material.radius);
        else {
          fe.setAttribute("width", String(w));
          fe.setAttribute("height", String(h));
        }
        const margin = Math.ceil(material.strength * material.thickness) + 4;
        f.setAttribute("x", String(-margin));
        f.setAttribute("y", String(-margin));
        f.setAttribute("width", String(w + margin * 2));
        f.setAttribute("height", String(h + margin * 2));
        if (m.mask) {
          el.style.maskImage = `url(${m.mask})`;
          el.style.maskSize = "100% 100%";
        } else {
          el.style.maskImage = "";
        }
      }
      const optical = supports && !!fe.getAttribute("href");
      const style = optical
        ? `url(#${id}) blur(${material.blur}px) saturate(${material.saturation})`
        : `blur(${Math.max(16, material.blur * 2)}px) saturate(${material.saturation})`;
      // A moving lens calls this every frame: touch style only on change.
      if (style === lastStyle) return;
      lastStyle = style;
      l.style.backdropFilter = style;
      l.style.setProperty("-webkit-backdrop-filter", style);
      el.dataset.renderer = optical ? "svg-backdrop" : "css-fallback";
      setActive(optical);
      current.current?.(el.dataset.renderer);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    update();
    transparency.addEventListener("change", update);
    contrast.addEventListener("change", update);
    return () => {
      disposed = true;
      for (const part of [fe, left.current, right.current])
        part?.removeAttribute("href");
      observer.disconnect();
      transparency.removeEventListener("change", update);
      contrast.removeEventListener("change", update);
    };
  }, [id, material, shape, renderer, adaptive, stretch]);
  const strength = material.strength * material.thickness;
  return (
    <span
      ref={root}
      aria-hidden="true"
      className="optical-surface"
      data-renderer={active ? "svg-backdrop" : "css-fallback"}
      style={
        {
          borderRadius: shape.kind === "union" ? 0 : material.radius,
          "--glass-tint": material.tint,
          "--glass-specular": material.specular,
        } as React.CSSProperties
      }
    >
      <svg width="0" height="0" className="optical-defs">
        <defs>
          <filter
            id={id}
            ref={filter}
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            {stretch ? (
              <>
                <feImage ref={image} y="0" result="mid" />
                <feImage ref={left} y="0" result="left" />
                <feImage ref={right} y="0" result="right" />
                <feMerge result="map">
                  <feMergeNode in="mid" />
                  <feMergeNode in="left" />
                  <feMergeNode in="right" />
                </feMerge>
              </>
            ) : (
              <feImage
                ref={image}
                x="0"
                y="0"
                preserveAspectRatio="none"
                result="map"
              />
            )}
            {material.dispersion === 0 ? (
              <feDisplacementMap
                in="SourceGraphic"
                in2="map"
                scale={strength}
                xChannelSelector="R"
                yChannelSelector="G"
              />
            ) : (
              <>
                {(["R", "G", "B"] as const).map((channel, i) => (
                  <feDisplacementMap
                    key={channel}
                    in="SourceGraphic"
                    in2="map"
                    scale={strength * (1 + (1 - i) * material.dispersion)}
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result={`d${channel}`}
                  />
                ))}
                <feColorMatrix
                  in="dR"
                  type="matrix"
                  values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                  result="red"
                />
                <feColorMatrix
                  in="dG"
                  type="matrix"
                  values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                  result="green"
                />
                <feColorMatrix
                  in="dB"
                  type="matrix"
                  values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                  result="blue"
                />
                <feBlend in="red" in2="green" mode="screen" result="rg" />
                <feBlend in="rg" in2="blue" mode="screen" />
              </>
            )}
          </filter>
        </defs>
      </svg>
      <span ref={layer} className="optical-layer optical-refract" />
      <span className="optical-layer optical-tint" />
      <span className="optical-layer optical-bevel" />
      <span className="optical-layer optical-sheen" />
    </span>
  );
}
