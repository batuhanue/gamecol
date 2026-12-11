"use client";
import { useState } from "react";
import {
  ArrowUpRight,
  BookmarkPlus,
  Check,
  Clock3,
  Disc3,
  Heart,
  ImageIcon,
  Save,
  Star,
  Trash2,
} from "lucide-react";
import Dialog from "./dialog";
import ArtworkPicker from "./artwork-picker";
import {
  Entry,
  Game,
  newEntry,
  statuses,
  statusLabels,
  displayGame,
} from "@/lib/model";
export default function GameDetail({
  game,
  entry,
  archived = false,
  onClose,
  onSave,
  onRemove,
}: {
  game: Game;
  entry?: Entry;
  archived?: boolean;
  onClose: () => void;
  onSave: (e: Entry) => void;
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState<Entry>(() =>
      entry ? structuredClone(entry) : newEntry(game),
    ),
    [tab, setTab] = useState("overview"),
    [saved, setSaved] = useState(false),
    [remove, setRemove] = useState(false);
  const patch = (part: Partial<Entry>) => {
    setDraft({ ...draft, ...part });
    setSaved(false);
  };
  const save = () => {
    onSave({ ...draft, updatedAt: new Date().toISOString() });
    setSaved(true);
  };
  return (
    <Dialog title={game.title} onClose={onClose} wide>
      <div
        className="detail-cover"
        style={{ backgroundImage: `url("${displayGame(game, draft).hero}")` }}
      >
        <span className="eyebrow">OYUN DOSYASI</span>
        {displayGame(game, draft).logo ? (
          <img
            className="detail-game-logo"
            src={displayGame(game, draft).logo}
            alt={game.title}
          />
        ) : (
          <h1>{game.title}</h1>
        )}
        <div className="detail-meta">
          {game.year} <span>•</span> {game.developer} <span>•</span>{" "}
          {game.genre}
        </div>
      </div>
      <div className="detail-content">
        <div className="detail-actions">
          <button className="button primary" onClick={save}>
            {saved ? (
              <Check size={18} />
            ) : entry ? (
              <Save size={18} />
            ) : (
              <BookmarkPlus size={18} />
            )}{" "}
            {saved
              ? "Kaydedildi"
              : archived
                ? "Koleksiyona geri ekle"
                : entry
                  ? "Değişiklikleri kaydet"
                  : "Koleksiyonuma ekle"}
          </button>
          <button
            className={`icon-button glass ${draft.favorite ? "liked" : ""}`}
            aria-label="Favori"
            aria-pressed={draft.favorite}
            onClick={() => patch({ favorite: !draft.favorite })}
          >
            <Heart size={20} fill={draft.favorite ? "currentColor" : "none"} />
          </button>
          <a
            className="button glass"
            href={
              game.videoId
                ? `https://www.youtube.com/watch?v=${game.videoId}`
                : `https://www.youtube.com/results?search_query=${encodeURIComponent(game.title + " official trailer")}`
            }
            target="_blank"
            rel="noreferrer"
          >
            {game.videoId ? "Fragmanı izle" : "Fragmanları bul"}
            <ArrowUpRight size={17} />
          </a>
        </div>
        <div className="tab-line" role="tablist" aria-label="Oyun ayrıntıları">
          {[
            ["overview", "Genel bakış"],
            ["journal", "Deneyimim"],
            ["ownership", "Kopyam"],
            ["artwork", "Görseller"],
          ].map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === "overview" && (
          <div className="overview-grid">
            <div>
              <h3>Bu dünyaya adım at.</h3>
              <p className="summary">{game.summary}</p>
              <div className="tags">
                {game.platforms.map((p) => (
                  <span className="tag" key={p}>
                    {p}
                  </span>
                ))}
              </div>
              {game.screenshots.length > 0 && (
                <>
                  <h3>Oyundan kareler</h3>
                  <div className="screenshot-row">
                    {game.screenshots.map((src, i) => (
                      <a
                        key={src}
                        href={src}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Ekran görüntüsü ${i + 1}`}
                      >
                        <img
                          src={src}
                          alt={`${game.title} ekran görüntüsü ${i + 1}`}
                          loading="lazy"
                        />
                      </a>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div className="glass info-card">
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
              <div className="personal-score">
                <Star size={20} />
                <strong>{draft.rating ?? "—"}</strong>
                <span>
                  / 10
                  <br />
                  benim puanım
                </span>
              </div>
              <p className="muted small">
                Kendi değerlendirmelerin, kendi koleksiyonun.
              </p>
            </div>
          </div>
        )}
        {tab === "journal" && (
          <div className="form-grid">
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
                step="0.5"
                value={draft.hours}
                onChange={(e) =>
                  patch({
                    hours: Math.max(
                      0,
                      Math.min(100000, Number(e.target.value)),
                    ),
                  })
                }
              />
            </label>
            <div className="rating-field full">
              <label htmlFor="rating">
                Benim puanım{" "}
                <strong>
                  {draft.rating === null
                    ? "Henüz puanlanmadı"
                    : draft.rating.toFixed(1)}
                </strong>
              </label>
              <input
                id="rating"
                type="range"
                min="0"
                max="10"
                step="0.1"
                value={draft.rating ?? 0}
                onChange={(e) => patch({ rating: Number(e.target.value) })}
              />
              <button
                className="text-button"
                onClick={() => patch({ rating: null })}
              >
                Puanı kaldır
              </button>
            </div>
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
              />{" "}
              İncelemem spoiler içeriyor
            </label>
          </div>
        )}
        {tab === "ownership" && (
          <div className="form-grid">
            <label>
              Sahiplik türü
              <select
                value={draft.format}
                onChange={(e) =>
                  patch({ format: e.target.value as Entry["format"] })
                }
              >
                <option value="digital">Dijital</option>
                <option value="physical">Fiziksel</option>
                <option value="subscription">Abonelik erişimi</option>
              </select>
            </label>
            <label>
              Platform
              <select
                value={draft.platform}
                onChange={(e) => patch({ platform: e.target.value })}
              >
                {Array.from(new Set([...game.platforms, draft.platform])).map(
                  (p) => (
                    <option key={p}>{p}</option>
                  ),
                )}
              </select>
            </label>
            {draft.format === "physical" && (
              <div className="full physical">
                <h3>
                  <Disc3 size={20} /> Kutunun içindekiler
                </h3>
                <p className="muted">
                  Orijinal baskını, bütün parçalarıyla hatırla.
                </p>
                <div className="physical-checks">
                  {(
                    [
                      ["box", "Orijinal kutu"],
                      ["disc", "Oyun diski"],
                      ["manual", "Kılavuz"],
                      ["map", "Harita / ek materyal"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="check-label">
                      <input
                        type="checkbox"
                        checked={draft.physical?.[key] ?? false}
                        onChange={(e) =>
                          patch({
                            physical: {
                              box: false,
                              disc: false,
                              manual: false,
                              map: false,
                              notes: "",
                              ...draft.physical,
                              [key]: e.target.checked,
                            },
                          })
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <label>
                  Koleksiyoner notu
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={draft.physical?.notes ?? ""}
                    placeholder="Baskı, bölge, kondisyon, eksik parçalar…"
                    onChange={(e) =>
                      patch({
                        physical: {
                          box: false,
                          disc: false,
                          manual: false,
                          map: false,
                          ...draft.physical,
                          notes: e.target.value,
                        },
                      })
                    }
                  />
                </label>
              </div>
            )}
          </div>
        )}
        {tab === "artwork" && (
          <ArtworkPicker
            game={game}
            value={draft.artwork}
            onChange={(artwork) => patch({ artwork })}
          />
        )}
        <div className="detail-footer">
          <span className="muted small">
            {game.igdbId ? (
              <a
                href={`https://www.igdb.com/search?type=1&q=${encodeURIComponent(game.title)}`}
                target="_blank"
                rel="noreferrer"
              >
                Oyun bilgileri: IGDB <ArrowUpRight size={12} />
              </a>
            ) : (
              "Örnek katalog • Kişisel puanlar sana ait"
            )}
          </span>
          {entry &&
            !archived &&
            (remove ? (
              <div className="inline-confirm">
                <span>
                  Oyun raftan kaldırılsın mı? İnceleme ve ödül geçmişi korunur.
                </span>
                <button className="text-button danger" onClick={onRemove}>
                  Evet, kaldır
                </button>
                <button
                  className="text-button"
                  onClick={() => setRemove(false)}
                >
                  Vazgeç
                </button>
              </div>
            ) : (
              <button
                className="text-button danger"
                onClick={() => setRemove(true)}
              >
                <Trash2 size={14} /> Koleksiyondan kaldır
              </button>
            ))}
        </div>
      </div>
    </Dialog>
  );
}
