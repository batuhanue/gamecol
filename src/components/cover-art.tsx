"use client";
import { Gamepad2 } from "lucide-react";
import { useState } from "react";

type Props = { src?: string; fallback?: string; alt?: string; large?: boolean };
export default function CoverArt(p: Props) {
  return <Poster key={JSON.stringify([p.src, p.fallback])} {...p} />;
}
function Poster({ src, fallback, alt = "", large = false }: Props) {
  const [index, fail] = useState(0);
  const url = [...new Set([src, fallback].filter(Boolean))][index];
  const retina =
    large &&
    url?.startsWith("https://images.igdb.com/igdb/image/upload/t_cover_big/");
  return (
    <span className="poster-frame">
      {url ? (
        <img
          key={url}
          src={url}
          srcSet={
            retina
              ? url +
                " 1x, " +
                url.replace("/t_cover_big/", "/t_cover_big_2x/") +
                " 2x"
              : undefined
          }
          loading="lazy"
          decoding="async"
          alt={alt}
          onLoad={({ currentTarget: img }) => {
            // Near matches can lose at most 3% per edge. Preserve all other
            // compositions over an extension of their own outer colours.
            img.toggleAttribute(
              "data-portrait",
              img.naturalHeight > img.naturalWidth,
            );
            const ratio = img.naturalWidth / img.naturalHeight / (3 / 4);
            if (Math.min(ratio, 1 / ratio) < 0.94) {
              img.style.objectFit = "contain";
              img.parentElement?.style.setProperty(
                "--extension",
                "url(" + JSON.stringify(img.currentSrc) + ")",
              );
            }
            img.dataset.loaded = "true";
          }}
          onError={({ currentTarget: img }) => {
            if (img.srcset) {
              img.removeAttribute("srcset");
              img.src = url;
            } else fail(index + 1);
          }}
        />
      ) : (
        <Gamepad2 aria-hidden size={large ? 30 : 18} />
      )}
    </span>
  );
}
