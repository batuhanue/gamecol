"use client";
import { useEffect, useState } from "react";
import { timing } from "@/lib/motion";
type Frame = { url: string; shape: string };
export default function CrossfadeScene({
  src,
  fallback,
  cover,
  className,
  motion = true,
}: {
  src: string;
  fallback?: string;
  cover?: string;
  className: string;
  motion?: boolean;
}) {
  const [layers, setLayers] = useState<{ current: Frame; previous?: Frame }>({
    current: { url: src, shape: "" },
  });
  useEffect(() => {
    const candidates = [
      ...new Set([src, fallback, cover, className].filter(Boolean)),
    ];
    const img = new Image();
    let cancelled = false;
    function next() {
      if (cancelled) return;
      const url = candidates.shift();
      if (!url) {
        setLayers({ current: { url: "", shape: "unavailable" } });
        return;
      }
      img.onload = () => {
        if (cancelled) return;
        const ratio = img.naturalWidth / img.naturalHeight;
        const compact =
          className === "detail-scene" &&
          (ratio < 1.32 || img.naturalWidth < 720);
        if (compact && url !== cover && candidates.length) {
          next();
          return;
        }
        const current = {
          url,
          shape: compact
            ? "portrait"
            : ratio > 2.28
              ? "panorama"
              : ratio < 1
                ? "portrait"
                : "",
        };
        setLayers((old) =>
          old.current.url === url
            ? { ...old, current }
            : { current, previous: old.current },
        );
      };
      img.onerror = next;
      img.src = url;
    }
    next();
    return () => {
      cancelled = true;
      img.onerror = img.onload = null;
    };
  }, [src, fallback, cover, className]);
  useEffect(() => {
    if (!layers.previous) return;
    const timer = setTimeout(
      () => setLayers((l) => ({ current: l.current })),
      motion ? timing.atmosphere : 0,
    );
    return () => clearTimeout(timer);
  }, [layers.previous, motion]);
  const frame = (f: Frame, kind: string) => (
    <div
      key={f.url}
      aria-hidden
      className={`${className} scene-${kind} ${f.shape} ${motion ? "" : "scene-no-motion"}`}
      style={
        {
          backgroundImage: f.url ? `url("${f.url}")` : "none",
          "--scene-duration": `${timing.atmosphere}ms`,
        } as React.CSSProperties
      }
    />
  );
  return (
    <>
      {layers.previous && motion && frame(layers.previous, "previous")}
      {frame(layers.current, "current")}
    </>
  );
}
