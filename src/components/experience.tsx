"use client";
import type { CSSProperties } from "react";
import { Clock3, PenLine } from "lucide-react";
import { type Entry, statuses, statusLabels } from "@/lib/model";
import PlaySessions from "./play-sessions";
export default function Experience({
  draft,
  platforms,
  patch,
  writing,
}: {
  draft: Entry;
  platforms: string[];
  patch: (v: Partial<Entry>) => void;
  writing: boolean;
}) {
  const reviewFields = (
    <>
      <label className="full">
        Bu oyun sende ne bıraktı?
        <textarea
          rows={5}
          maxLength={10000}
          placeholder="Aklında kalan bir an, sevdiğin bir detay, kendi incelemen…"
          value={draft.review}
          onChange={(e) => patch({ review: e.target.value })}
        />
      </label>
      <label className="check-label full">
        <input
          type="checkbox"
          checked={draft.spoiler}
          onChange={(e) => patch({ spoiler: e.target.checked })}
        />
        İncelemem spoiler içeriyor
      </label>
    </>
  );

  const review = (
    <details className="writing" open={writing}>
      <summary>
        <PenLine size={16} />
        {draft.review ? "İncelememi düzenle" : "İnceleme yaz"}
      </summary>
      {reviewFields}
    </details>
  );
  return (
    <div className="experience">
      {writing && review}
      <section className="evaluation">
        <h3>Benim değerlendirmem</h3>
        <div className="my-score">
          <div>
            <span className="edit-value score-value">
              <span aria-hidden>
                {draft.rating === null
                  ? "—"
                  : draft.rating.toFixed(1).replace(".", ",")}
              </span>
              <input
                className="exact-score"
                type="number"
                aria-label="Hassas puan"
                min={0}
                max={10}
                step={0.1}
                placeholder="—"
                value={draft.rating ?? ""}
                onChange={(e) =>
                  patch({
                    rating:
                      e.target.value === ""
                        ? null
                        : Math.round(
                            Math.min(10, Math.max(0, Number(e.target.value))) *
                              10,
                          ) / 10,
                  })
                }
              />
            </span>
            <span>/ 10</span>
          </div>
          <button
            className="text-button"
            onClick={() => patch({ rating: null })}
          >
            Puanı kaldır
          </button>
        </div>
        <label htmlFor="rating" className="sr-only">
          Benim puanım
        </label>
        <input
          id="rating"
          className="slider"
          type="range"
          min="0"
          max="10"
          step="0.1"
          value={draft.rating ?? 0}
          data-unset={draft.rating === null || undefined}
          aria-valuetext={
            draft.rating === null
              ? "Puanlanmadı"
              : draft.rating.toFixed(1).replace(".", ",")
          }
          style={{ "--p": (draft.rating ?? 0) / 10 } as CSSProperties}
          onChange={(e) => patch({ rating: Number(e.target.value) })}
        />
      </section>
      <section className="journey">
        <h3>Oyun yolculuğum</h3>
        <div className="journey-values">
          <label>
            Oyun durumum
            <select
              value={draft.status}
              onChange={(e) =>
                patch({ status: e.target.value as Entry["status"] })
              }
            >
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {statusLabels[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>
              <Clock3 size={15} /> Oynama sürem (saat)
            </span>
            <input
              type="number"
              min="0"
              max="100000"
              step="0.1"
              value={draft.hours}
              onChange={(e) =>
                patch({
                  hours: Math.max(0, Math.min(100000, Number(e.target.value))),
                })
              }
            />
          </label>
          <label>
            İlerleme (%)
            <input
              type="number"
              placeholder="—"
              min={0}
              max={100}
              value={draft.progress ?? ""}
              onChange={(e) =>
                patch({
                  progress:
                    e.target.value === ""
                      ? null
                      : Math.max(0, Math.min(100, Number(e.target.value))),
                })
              }
            />
          </label>
        </div>
        {draft.progress !== null && (
          <progress
            aria-label="Tamamlama oranı"
            value={draft.progress}
            max={100}
          />
        )}
        <div className="journey-dates">
          <label>
            Başlama tarihi
            <span className="edit-value">
              <span aria-hidden>
                {draft.startedAt
                  ? draft.startedAt.split("-").reverse().join(".")
                  : "Tarih seç"}
              </span>{" "}
              <input
                type="date"
                value={draft.startedAt}
                onChange={(e) => patch({ startedAt: e.target.value })}
              />
            </span>
          </label>
          <label>
            Bitirme tarihi
            <span className="edit-value">
              <span aria-hidden>
                {draft.finishedAt
                  ? draft.finishedAt.split("-").reverse().join(".")
                  : "Tarih seç"}
              </span>{" "}
              <input
                type="date"
                value={draft.finishedAt}
                onChange={(e) => patch({ finishedAt: e.target.value })}
              />
            </span>
          </label>
        </div>
      </section>
      <section className="notebook">
        <h3>Oyun günlüğüm</h3>
        {draft.notes && <blockquote>{draft.notes}</blockquote>}
        <details className="writing">
          <summary>
            <PenLine size={16} />
            {draft.notes ? "Notu düzenle" : "Not ekle"}
          </summary>
          <label className="full">
            Kişisel notlar
            <textarea
              maxLength={10000}
              value={draft.notes}
              onChange={(e) => patch({ notes: e.target.value })}
            />
          </label>
        </details>
        {!writing && (
          <>
            {draft.review && !draft.spoiler && (
              <p className="review-excerpt">{draft.review}</p>
            )}
            {review}
          </>
        )}
        <PlaySessions
          sessions={draft.playSessions}
          platforms={platforms}
          onChange={(playSessions) => patch({ playSessions })}
        />
      </section>
    </div>
  );
}
