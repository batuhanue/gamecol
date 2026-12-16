"use client";
import { useState } from "react";
import { Check } from "lucide-react";
import type { Entry } from "@/lib/model";
import { gameRefOf, postImages, type Selection } from "@/lib/community";
import Dialog from "./dialog";
import { GameCard } from "./community-post";
import CoverArt from "./cover-art";

export function PostArt({
  entry,
  choice,
  focus = 50,
  frame,
  pick,
  disabled = false,
}: {
  entry: Entry;
  choice?: string;
  focus?: number;
  frame: (value: number) => void;
  pick: (v: string) => void;
  disabled?: boolean;
}) {
  const images = postImages(entry);
  const src = images.find((url) => url === choice) ?? images[0];
  return (
    <div className="post-art">
      <GameCard game={{ ...gameRefOf(entry), hero: src, focus }} large />
      {src && (
        <label className="crop-range">
          Kadraj
          <input
            type="range"
            min="0"
            max="100"
            value={focus}
            disabled={disabled}
            onChange={(e) => frame(e.currentTarget.valueAsNumber)}
          />
        </label>
      )}
      {images.length > 1 && (
        <div role="group" aria-label="Gönderi görseli" className="image-rail">
          {images.map((url, i) => (
            <button
              type="button"
              key={url}
              aria-pressed={src === url}
              aria-label={"Görsel " + (i + 1)}
              disabled={disabled}
              onClick={() => pick(url)}
            >
              <CoverArt src={url} />
              {src === url && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export type Moment = { entry: Entry; kind: Selection["kind"] };
export function MomentPicker({
  moments,
  finish,
}: {
  moments: Moment[];
  finish: (selections: Selection[]) => void;
}) {
  const [crop, frame] = useState<Record<number, number>>({});
  const [chosen, choose] = useState<Record<number, string>>({});
  const [index, move] = useState(0);
  const { entry, kind } = moments[index];
  function save() {
    finish(
      moments.map(({ entry, kind }, i) => ({
        kind,
        id: entry.game.id,
        focus: crop[i] ?? 50,
        image: chosen[i] ?? postImages(entry)[0],
      })),
    );
  }
  return (
    <Dialog title="Gönderi görseli" onClose={save}>
      <div className="settings-content moment-picker">
        <small>
          Otomatik paylaşım{" "}
          {moments.length > 1 && `· ${index + 1} / ${moments.length}`}
        </small>
        <h2>
          {kind === "best"
            ? "Best for Me"
            : kind === "rating"
              ? "Puanım · " + entry.rating?.toLocaleString("tr-TR")
              : "Koleksiyonuma ekledim"}
        </h2>
        <PostArt
          entry={entry}
          choice={chosen[index]}
          focus={crop[index]}
          frame={(v) => frame({ ...crop, [index]: v })}
          pick={(image) => {
            frame({ ...crop, [index]: 50 });
            choose({ ...chosen, [index]: image });
          }}
        />
        <div className="button-row">
          {index > 0 && (
            <button className="button" onClick={() => move(index - 1)}>
              Geri
            </button>
          )}
          <button
            className="button primary"
            onClick={() =>
              index + 1 < moments.length ? move(index + 1) : save()
            }
          >
            {index + 1 < moments.length ? "Sonraki" : "Görseli kullan"}
          </button>
        </div>
        <small className="muted">
          Kapatırsan önizlemedeki görselle paylaşılır. Koleksiyon kapağın
          değişmez.
        </small>
      </div>
    </Dialog>
  );
}
