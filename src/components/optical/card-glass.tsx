"use client";
import { useEffect, useState } from "react";
import { materials, displacement } from "@/lib/optical";

// A shared normalized lens per aspect family. No per-card render loop.
export default function CardGlass() {
  const [maps, setMaps] = useState<string[]>([]);
  useEffect(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    setMaps(
      [
        [180, 260],
        [320, 124],
        [240, 180],
      ].map(([w, h]) => {
        const map = displacement(w, h, {
          ...materials.Crystal,
          radius: 18,
          bezel: 12,
          zoom: 0.008,
        });
        canvas.width = map.width;
        canvas.height = map.height;
        const pixels = ctx.createImageData(canvas.width, canvas.height);
        pixels.data.set(map.rgba);
        ctx.putImageData(pixels, 0, 0);
        return canvas.toDataURL();
      }),
    );
  }, []);
  return (
    <svg aria-hidden width="0" height="0" style={{ position: "absolute" }}>
      <defs>
        {maps.map((url, i) => (
          <filter
            key={i}
            id={"lens-" + i}
            x="0%"
            y="0%"
            width="100%"
            height="100%"
            colorInterpolationFilters="sRGB"
          >
            <feImage
              href={url}
              x="0%"
              y="0%"
              width="100%"
              height="100%"
              preserveAspectRatio="none"
              result="field"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="field"
              scale={i === 2 ? 24 : 14}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        ))}
      </defs>
    </svg>
  );
}
