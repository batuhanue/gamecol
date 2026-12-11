"use client";
import { useEffect, useState } from "react";
import { timing } from "@/lib/motion";
export default function CrossfadeScene({
  src,
  className,
  motion = true,
}: {
  src: string;
  className: string;
  motion?: boolean;
}) {
  const [layers, setLayers] = useState({ current: src, previous: "" });
  useEffect(() => {
    let cancelled = false;
    if (!src) {
      setLayers({ current: "", previous: "" });
      return;
    }
    const img = new Image();
    img.onload = () => {
      if (!cancelled)
        setLayers((l) =>
          l.current === src ? l : { current: src, previous: l.current },
        );
    };
    img.src = src;
    if (img.complete && img.naturalWidth) img.onload?.(new Event("load"));
    return () => {
      cancelled = true;
    };
  }, [src]);
  useEffect(() => {
    if (!layers.previous) return;
    const timer = setTimeout(
      () => setLayers((l) => ({ ...l, previous: "" })),
      motion ? timing.atmosphere : 0,
    );
    return () => clearTimeout(timer);
  }, [layers.current, layers.previous, motion]);
  return (
    <>
      {layers.previous && motion && (
        <div
          aria-hidden
          className={`${className} scene-previous`}
          style={{ backgroundImage: `url("${layers.previous}")` }}
        />
      )}
      <div
        key={layers.current}
        aria-hidden
        className={`${className} scene-current ${motion ? "" : "scene-no-motion"}`}
        style={
          {
            backgroundImage: layers.current
              ? `url("${layers.current}")`
              : "none",
            "--scene-duration": `${timing.atmosphere}ms`,
          } as React.CSSProperties
        }
      />
    </>
  );
}
