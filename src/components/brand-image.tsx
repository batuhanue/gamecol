"use client";
import { useState, type ComponentProps } from "react";
import { inkBounds, logoSize, type logoLevels } from "@/lib/brands";

const boundsCache = new Map<string, ReturnType<typeof inkBounds>>();
function measure(img: HTMLImageElement) {
  const key = img.currentSrc;
  if (boundsCache.has(key)) return boundsCache.get(key);
  const canvas = document.createElement("canvas");
  const scale = Math.min(
    1,
    192 / Math.max(img.naturalWidth, img.naturalHeight),
  );
  const w = (canvas.width = Math.max(1, Math.round(img.naturalWidth * scale)));
  const h = (canvas.height = Math.max(
    1,
    Math.round(img.naturalHeight * scale),
  ));
  const ctx = canvas.getContext("2d");
  if (!ctx || w < 8 || h < 8) return;
  try {
    ctx.drawImage(img, 0, 0, w, h);
    const box = inkBounds(ctx.getImageData(0, 0, w, h).data, w, h);
    if (boundsCache.size >= 128) boundsCache.clear();
    boundsCache.set(key, box);
    return box;
  } catch {
    return;
  }
}
// Keep the same slot through loading. If CORS blocks sampling, render
// the original in its metadata box without reading pixels.
export function BrandImage({
  src,
  level,
  onError,
  ...props
}: ComponentProps<"img"> & { src: string; level?: keyof typeof logoLevels }) {
  const [plain, retry] = useState("");
  const fallback = plain === src;
  return (
    <img
      {...props}
      key={src + fallback}
      crossOrigin={fallback ? undefined : "anonymous"}
      src={src}
      onError={(e) => (fallback ? onError?.(e) : retry(src))}
      onLoad={({ currentTarget: img }) => {
        if (fallback) return;
        const b = measure(img);
        if (!b) return;
        const ratio = img.naturalWidth / img.naturalHeight;
        if (level) {
          const fit = logoSize({ width: b.w * ratio, height: b.h }, level);
          img.style.width = fit.width / b.w + "px";
          img.style.height = fit.height / b.h + "px";
        }
        const zoom = level ? 1 : Math.min(1.4, 1 / Math.max(b.w, b.h));
        img.style.transform =
          "scale(" +
          zoom +
          ") translate(" +
          (0.5 - b.cx) * 100 +
          "%," +
          (0.5 - b.cy) * 100 +
          "%)";
      }}
    />
  );
}
