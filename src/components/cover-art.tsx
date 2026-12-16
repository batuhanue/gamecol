"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { Gamepad2 } from "lucide-react";

// Cover Rendering Engine (docs/design/ENGINE.md). One frame for every cover
// in a grid or shelf: --cover-ratio, IGDB's own cover box (264×374), with
// the artwork filling it edge to edge. IGDB covers then fill exactly; 3:4
// boxes and 2:3 SteamGridDB or local art lose about 3% at each edge, which
// keeps titles printed at the very top or bottom. Artwork further from the
// frame (square retro boxes, landscape key art) is never cut down to fit:
// it is shown whole on the game's own colour. Without artwork the frame
// keeps its size and names the game, so a shelf never jumps.
const FRAME = 264 / 374,
  // How far a cover may be from the frame and still fill it.
  TOLERANCE = 0.12;
export function coverFit(width: number, height: number) {
  if (!width || !height) return "fill" as const;
  return Math.abs(width / height / FRAME - 1) <= TOLERANCE
    ? ("fill" as const)
    : ("fit" as const);
}
const retina = (src: string) =>
  src.includes("images.igdb.com/igdb/image/upload/t_cover_big/")
    ? `${src} 1x, ${src.replace("/t_cover_big/", "/t_cover_big_2x/")} 2x`
    : undefined;
export default function CoverArt({
  sources,
  title,
  color,
  priority = false,
}: {
  // In order of preference: the person's choice, then the catalogue's.
  sources: (string | undefined)[];
  title: string;
  color?: string;
  priority?: boolean;
}) {
  const list = sources.filter(
      (s, i, a): s is string => !!s && a.indexOf(s) === i,
    ),
    key = list.join("|");
  const [failed, setFailed] = useState<string[]>([]),
    [fit, setFit] = useState<"fill" | "fit">("fill");
  useEffect(() => {
    setFailed([]);
    setFit("fill");
  }, [key]);
  const src = list.find((s) => !failed.includes(s));
  const tint = { "--cover-tint": color || "var(--raised)" } as CSSProperties;
  if (!src)
    return (
      <span className="cover-art" data-fit="none" style={tint}>
        <span className="cover-fallback">
          <Gamepad2 size={22} aria-hidden="true" />
          <span>{title}</span>
        </span>
      </span>
    );
  return (
    <span className="cover-art" data-fit={fit} style={tint}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={src}
        src={src}
        srcSet={retina(src)}
        alt=""
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        // A cached image can finish before the handler is attached.
        ref={(el) => {
          if (el?.complete && el.naturalWidth)
            setFit(coverFit(el.naturalWidth, el.naturalHeight));
        }}
        onLoad={(e) =>
          setFit(
            coverFit(
              e.currentTarget.naturalWidth,
              e.currentTarget.naturalHeight,
            ),
          )
        }
        onError={() => setFailed((f) => [...f, src])}
      />
    </span>
  );
}
