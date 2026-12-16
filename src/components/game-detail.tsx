"use client";
import { useState, type CSSProperties } from "react";
import {
  Plus,
  BookmarkPlus,
  Check,
  Clock3,
  Disc3,
  Heart,
  ImageIcon,
  Save,
  Star,
  Trash2,
  Play,
  Ellipsis,
  Trophy,
  CalendarDays,
  Gamepad2,
  BookOpen,
} from "lucide-react";
import { awardAssets } from "@/lib/award-assets";
import CrossfadeScene from "./optical/crossfade-scene";
import { Wordmark } from "./spotlight";
import { useCatalog } from "./use-catalog";
import CoverArt from "./cover-art";
import { CatalogFacts, Durations, Related } from "./catalog-facts";
import QuickAdd from "./quick-add";
import { useTabs } from "./use-tabs";
import Dialog from "./dialog";
import ArtworkPicker from "./artwork-picker";
import OwnedCopies from "./owned-copies";
import CatalogLink from "./catalog-link";
import PlaySessions from "./play-sessions";
import {
  Entry,
  Library,
  Game,
  newEntry,
  statuses,
  statusLabels,
  displayGame,
  allEntries,
  linkCatalogGame,
} from "@/lib/model";
export default function GameDetail({
  game: seed,
  suggestion,
  initialTab = "overview",
  writing = false,
  motion = true,
  entry,
  archived = false,
  cloud = false,
  syncState,
  library,
  footerNav,
  onClose,
  onSave,
  onRemove,
}: {
  game: Game;
  motion?: boolean;
  writing?: boolean;
  initialTab?: "overview" | "journal" | "ownership";
  suggestion?: { hero?: string; logo?: string };
  entry?: Entry;
  archived?: boolean;
  cloud?: boolean;
  syncState?: string;
  library?: Library;
  footerNav?: React.ReactNode;
  onClose: () => void;
  onSave: (e: Entry) => boolean;
  onRemove: (id: string) => void;
}) {
  const [draft, setDraft] = useState<Entry>(() =>
      entry ? { ...structuredClone(entry), game: seed } : newEntry(seed),
    ),
    [tab, setTab] = useState<string>(initialTab),
    [related, setRelated] = useState<Game | null>(null),
    [relatedAdd, setRelatedAdd] = useState<Game | null>(null),
    [quick, setQuick] = useState(false),
    [changed, setChanged] = useState(false),
    [saved, setSaved] = useState(false),
    [remove, setRemove] = useState(false),
    [saveError, setSaveError] = useState(false);
  const { game, state, refresh } = useCatalog(draft.game, cloud);
  const art = displayGame(game, draft);
  // The header follows the artwork it has: a cinematic scene for key art,
  // a cover beside the title when only a box exists, and a compact titled
  // block when there is nothing to show, never an empty stage.
  const heroSrc = draft.artwork?.hero || suggestion?.hero || art.hero,
    identity = heroSrc ? "cinematic" : art.cover ? "cover" : "bare";
  const byline = [
    game.developer,
    game.releaseLabel ?? game.releaseDate ?? game.year,
  ]
    .filter(Boolean)
    .join(" · ");
  const awards = [
    ...(library?.awards ?? [])
      .filter((a) => a.gameId === game.id)
      .map((a) => ({
        title: a.title,
        year: a.year,
        type: "category" as const,
      })),
    ...(library?.ceremonies ?? []).flatMap((c) =>
      c.categories
        .filter((k) => k.winner === game.id)
        .map((k) => ({ title: k.title, year: c.year, type: k.type })),
    ),
  ];
  const best = library?.bestHistory.filter((b) => b.gameId === game.id) ?? [];
  const replaceTab = (next: string) => {
    setTab(next);
    requestAnimationFrame(() =>
      Array.from(document.querySelectorAll(".detail-sheet"))
        .at(-1)
        ?.scrollTo({ top: 0, behavior: "instant" }),
    );
  };
  const tabs = useTabs(tab, replaceTab);
  const match = (id?: number) =>
    library && id
      ? allEntries(library).find((e) => e.game.igdbId === id)
      : undefined;
  const relatedEntry = match(related?.igdbId);
  const relatedControl = (
    <Related
      game={game}
      has={(id) => !!library?.entries.some((e) => e.game.igdbId === id)}
      open={(g, adding) => {
        const old = match(g.igdbId);
        const target = old ? { ...g, id: old.game.id } : g;
        if (adding) setRelatedAdd(target);
        else setRelated(target);
      }}
    />
  );
  const trailer = game.videoId
    ? `https://www.youtube.com/watch?v=${game.videoId}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(game.title + " official trailer")}`;

  const patch = (part: Partial<Entry>) => {
    setDraft({ ...draft, ...part });
    setChanged(true);
    setSaved(false);
  };
  const inCollection = !!entry && !archived,
    settledLabel = saved
      ? cloud
        ? syncState === "saved"
          ? "Buluta kaydedildi"
          : "Yerel taslak"
        : "Kaydedildi"
      : "Koleksiyonumda";
  const save = () => {
    const accepted = onSave({
      ...draft,
      game,
      updatedAt: new Date().toISOString(),
    });
    if (accepted) setChanged(false);
    setSaved(accepted);
    setSaveError(!accepted);
  };
  // The diary: what the game left, private notes, then the sessions.
  const diary = (
    <section className="experience-diary" aria-labelledby="experience-diary">
      <h3 id="experience-diary">Oyun günlüğüm</h3>
      <label className="diary-review">
        Bu oyun sende ne bıraktı?
        <textarea
          rows={5}
          maxLength={10000}
          placeholder="Aklında kalan bir an, sevdiğin bir detay, kendi incelemen…"
          value={draft.review}
          onChange={(e) => patch({ review: e.target.value })}
        />
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={draft.spoiler}
          onChange={(e) => patch({ spoiler: e.target.checked })}
        />{" "}
        İncelemem spoiler içeriyor
      </label>
      <label>
        Kişisel notlar
        <textarea
          maxLength={10000}
          value={draft.notes}
          onChange={(e) => patch({ notes: e.target.value })}
        />
      </label>
      <PlaySessions
        sessions={draft.playSessions}
        platforms={game.platforms}
        onChange={(playSessions) => patch({ playSessions })}
      />
    </section>
  );
  return (
    <Dialog
      title={game.title}
      onClose={onClose}
      wide
      back
      variant={`detail-sheet detail-mode-${tab}`}
    >
      <div className="detail-toolstrip">
        <strong>{game.title}</strong>
        <button
          className="icon-button glass"
          aria-label="Favori"
          aria-pressed={draft.favorite}
          onClick={() => patch({ favorite: !draft.favorite })}
        >
          <Heart size={18} fill={draft.favorite ? "currentColor" : "none"} />
        </button>
        <button
          className="icon-button glass"
          aria-label="Görsel seçenekleri"
          onClick={() => replaceTab(tab === "artwork" ? "overview" : "artwork")}
        >
          <Ellipsis size={20} />
        </button>
      </div>
      <div className="detail-cover" data-identity={identity}>
        {identity === "bare" ? (
          <span className="detail-bare-cover">
            <CoverArt sources={[]} title={game.title} color={game.color} />
          </span>
        ) : (
          <CrossfadeScene
            src={heroSrc || art.cover}
            fallback={game.hero}
            cover={art.cover}
            motion={motion}
            className="detail-scene"
          />
        )}
        <Wordmark
          className="detail-game-logo"
          src={draft.artwork?.logo || suggestion?.logo || art.logo}
          title={game.title}
        />
        {byline && <div className="detail-meta">{byline}</div>}
        {game.genre && (
          <div className="detail-genre">
            {game.genre
              .split(" • ")
              .filter(Boolean)
              .slice(0, 3)
              .map((genre) => (
                <span className="tag" key={genre}>
                  {genre}
                </span>
              ))}
          </div>
        )}
      </div>
      <div className="detail-content">
        <div className="detail-actions">
          {/* One slot, one meaning at a time: an action while there is
              something to do, a settled state when there is not. The same
              button element stays, so focus never drops after a save. */}
          {inCollection && !changed ? (
            <button
              className="button detail-collection-button"
              aria-disabled="true"
            >
              {saved && cloud && syncState !== "saved" ? (
                <Clock3 size={16} />
              ) : (
                <Check size={17} />
              )}
              {settledLabel}
            </button>
          ) : (
            <button
              className="button primary detail-collection-button"
              onClick={() => (inCollection ? save() : setQuick(true))}
            >
              {inCollection ? <Save size={16} /> : <Plus size={17} />}
              {inCollection
                ? "Değişiklikleri kaydet"
                : archived
                  ? "Koleksiyona geri ekle"
                  : "Koleksiyonuma ekle"}
            </button>
          )}
          <button
            className="icon-button glass"
            onClick={() => replaceTab("ownership")}
            aria-label="Kopyaları yönet"
          >
            <Disc3 size={18} />
          </button>
          <span className="sr-only" role="status">
            {saved ? settledLabel : ""}
          </span>
        </div>
        {state !== "local" && state !== "ready" && (
          <div role="status" className="muted small">
            {
              {
                loading: "Künye güncelleniyor…",
                missing: "Katalog kaydı bulunamadı.",
                stale: "Son kayıtlı künye gösteriliyor.",
                unavailable: "Künye şu an alınamadı.",
                partial: "Bazı katalog bilgileri alınamadı.",
              }[state]
            }{" "}
            {state !== "loading" && (
              <button className="text-button" onClick={refresh}>
                Yenile
              </button>
            )}
          </div>
        )}
        {saveError && (
          <p role="alert">
            Değişiklik kayda alınamadı. Alanları ve bulut durumunu kontrol et.
          </p>
        )}
        {tab === "overview" && (
          <ScoreGroup
            mine={draft.rating}
            players={game.rating}
            playerCount={game.ratingCount}
            critics={game.criticRating}
            criticCount={game.criticCount}
            onRate={() => replaceTab("journal")}
          />
        )}
        <div className="tab-line" {...tabs.list} aria-label="Oyun ayrıntıları">
          {[
            ["overview", "Genel Bakış"],
            ["media", "İçerikler"],
            ["stats", "İstatistikler"],
            ["journal", "Deneyimim"],
            ["ownership", "Kopyam"],
            ["artwork", "Görseller"],
          ].map(([id, label]) => (
            <button key={id} {...tabs.tab(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="detail-panel" {...tabs.panel}>
          {tab === "overview" && (
            <div className="overview-grid">
              <div className="overview-main">
                {game.summary && <p className="summary">{game.summary}</p>}
                {game.screenshots.length > 0 && (
                  <section
                    className="detail-section"
                    aria-labelledby="detail-shots"
                  >
                    <h3 id="detail-shots">Oyundan kareler</h3>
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
                  </section>
                )}
                <Durations game={game} />
                <CatalogFacts game={game} entry={draft} />
                {relatedControl}
              </div>
              {/* The person's own record, read at a glance; the full
                  journal is one step away. */}
              <aside className="my-record" aria-label="Benim kaydım">
                <h3>Benim kaydım</h3>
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
                  Oynama sürem (saat)
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    step="0.1"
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
                {draft.progress !== null && (
                  <div className="my-record-progress">
                    <span>
                      İlerleme <b>%{draft.progress}</b>
                    </span>
                    <progress
                      value={draft.progress}
                      max={100}
                      aria-label="Oyun ilerlemesi"
                    />
                  </div>
                )}
                <button
                  className="button"
                  onClick={() => replaceTab("journal")}
                >
                  <BookOpen size={16} />
                  Deneyimimi aç
                </button>
              </aside>
            </div>
          )}
          {tab === "media" && (
            <div className="detail-media">
              <h3>Medya</h3>
              <a
                className="media-feature"
                href={trailer}
                target="_blank"
                rel="noreferrer"
                aria-label={
                  game.videoId ? "Fragmanı izle" : "Resmî fragmanı bul"
                }
              >
                <img
                  src={game.screenshots[0] || art.hero || art.cover}
                  alt=""
                />
                <span className="glass">
                  <Play size={25} fill="currentColor" />
                </span>
              </a>
              {game.screenshots.length > 0 && (
                <div className="screenshot-row">
                  {game.screenshots.map((url, i) => (
                    <a href={url} key={url} target="_blank" rel="noreferrer">
                      <img
                        src={url}
                        loading="lazy"
                        alt={`${game.title} · ekran görüntüsü ${i + 1}`}
                      />
                    </a>
                  ))}
                </div>
              )}
              {!!game.artworks?.length && (
                <div className="screenshot-row">
                  {game.artworks.map((url, i) => (
                    <a href={url} target="_blank" rel="noreferrer" key={i}>
                      <img
                        loading="lazy"
                        src={url}
                        alt={"Tanıtım görseli " + (i + 1)}
                      />
                    </a>
                  ))}
                </div>
              )}
              <h3>Hakkında</h3>
              <div className="detail-facts glass">
                {[
                  [
                    CalendarDays,
                    "Çıkış tarihi",
                    game.releaseLabel ?? game.releaseDate ?? game.year,
                  ],
                  [Gamepad2, "Geliştirici", game.developer],
                  [BookOpen, "Yayıncı", game.publisher],
                  [Gamepad2, "Oyun modları", game.modes?.join(" · ")],
                ].map(([Icon, label, value]) => {
                  const FactIcon = Icon as typeof CalendarDays;
                  return (
                    <div key={String(label)}>
                      <FactIcon size={17} />
                      <span>{String(label)}</span>
                      <b>{value ? String(value) : "—"}</b>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {tab === "stats" && (
            <div className="detail-stats">
              <section className="detail-section">
                <h3>Oyun İstatistiklerim</h3>
                <div className="score-group">
                  <div className="score">
                    <span>
                      <b>{draft.hours} sa</b>
                      <small>Oynama süresi</small>
                    </span>
                  </div>
                  <div className="score">
                    <span>
                      <b>
                        {draft.progress === null ? "—" : `%${draft.progress}`}
                      </b>
                      <small>Tamamlama</small>
                    </span>
                  </div>
                  <div className="score">
                    <span>
                      <b>{draft.rating?.toFixed(1).replace(".", ",") ?? "—"}</b>
                      <small>Benim puanım</small>
                    </span>
                  </div>
                </div>
                {draft.progress !== null && (
                  <progress
                    value={draft.progress}
                    max={100}
                    aria-label="Oyun ilerlemesi"
                  />
                )}
              </section>
              <section className="detail-section">
                <h3>Ödüllerim</h3>
                {[
                  ...awards,
                  ...best.map((b) => ({
                    title: "Best for Me",
                    type: "best-for-me" as const,
                    year: new Date(b.selectedAt).getFullYear(),
                  })),
                ].map((a, i) => (
                  <div className="detail-award glass" key={i}>
                    <Trophy size={26} />
                    <img
                      className={`award-mini ${a.type}`}
                      alt=""
                      src={awardAssets[a.type].poster}
                      loading="lazy"
                    />
                    <span>
                      <small>
                        {a.type === "best-for-me"
                          ? "Tüm zamanlar"
                          : "Podyum " + a.year}
                      </small>
                      <b>{a.title}</b>
                    </span>
                  </div>
                ))}
                {!awards.length && !best.length && (
                  <p className="muted">Bu oyun için henüz ödül yok.</p>
                )}
              </section>
              <section className="detail-section">
                <h3>Kişisel Notlarım</h3>
                <p className="stats-note">
                  {draft.notes ||
                    (draft.spoiler ? "" : draft.review) ||
                    "Henüz not eklemedin."}
                </p>
                <button
                  className="text-button"
                  onClick={() => replaceTab("journal")}
                >
                  Notları düzenle
                </button>
              </section>
              {relatedControl}
            </div>
          )}
          {tab === "journal" && (
            <div className="experience" data-writing={writing || undefined}>
              {writing && diary}
              <section
                className="experience-rating"
                aria-labelledby="experience-rating"
              >
                <h3 id="experience-rating">Benim değerlendirmem</h3>
                <div className="rating-hero">
                  {/* The slider speaks its own value; this is its face. */}
                  <p className="rating-value" aria-hidden="true">
                    {draft.rating === null ? (
                      <span>Henüz puanlanmadı</span>
                    ) : (
                      <>
                        <b>{draft.rating.toFixed(1).replace(".", ",")}</b>
                        <small>/ 10</small>
                      </>
                    )}
                  </p>
                  <div className="rating-field">
                    <label htmlFor="rating">Benim puanım</label>
                    {/* No rating is not a zero: the thumb stays hollow and
                      the value is spoken as unrated until the first move. */}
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
                      style={
                        { "--p": (draft.rating ?? 0) / 10 } as CSSProperties
                      }
                      onChange={(e) =>
                        patch({ rating: Number(e.target.value) })
                      }
                    />
                    <div className="rating-tools">
                      <input
                        className="exact-score inline-edit"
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
                                    Math.min(
                                      10,
                                      Math.max(0, Number(e.target.value)),
                                    ) * 10,
                                  ) / 10,
                          })
                        }
                      />
                      {draft.rating !== null && (
                        <button
                          className="text-button"
                          onClick={() => patch({ rating: null })}
                        >
                          Puanı kaldır
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </section>
              <section
                className="experience-journey"
                aria-labelledby="experience-journey"
              >
                <h3 id="experience-journey">Oyun yolculuğum</h3>
                <div className="journey-facts">
                  <label>
                    Oyun durumum
                    <select
                      className="inline-edit"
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
                      className="inline-edit"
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
                  <label>
                    İlerleme (%)
                    <input
                      className="inline-edit"
                      type="number"
                      min={0}
                      max={100}
                      placeholder="—"
                      value={draft.progress ?? ""}
                      onChange={(e) =>
                        patch({
                          progress:
                            e.target.value === ""
                              ? null
                              : Number(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>
                <progress
                  className="journey-progress"
                  max={100}
                  value={Math.min(100, Math.max(0, draft.progress ?? 0))}
                  aria-label="Oyun ilerlemesi"
                  data-unset={draft.progress == null || undefined}
                />
                <ol className="journey-timeline">
                  <li data-set={Boolean(draft.startedAt) || undefined}>
                    <label>
                      Başlama tarihi
                      <input
                        className="inline-edit"
                        type="date"
                        value={draft.startedAt}
                        onChange={(e) => patch({ startedAt: e.target.value })}
                      />
                    </label>
                  </li>
                  <li data-set={Boolean(draft.finishedAt) || undefined}>
                    <label>
                      Bitirme tarihi
                      <input
                        className="inline-edit"
                        type="date"
                        value={draft.finishedAt}
                        onChange={(e) => patch({ finishedAt: e.target.value })}
                      />
                    </label>
                  </li>
                </ol>
              </section>
              {!writing && diary}
            </div>
          )}
          {tab === "ownership" && (
            <OwnedCopies
              entry={draft}
              game={game}
              onCommit={(next) => {
                const updated = {
                  ...next,
                  game,
                  updatedAt: new Date().toISOString(),
                };
                if (!onSave(updated)) return false;
                setDraft(updated);
                setChanged(false);
                setSaved(true);
                return true;
              }}
            />
          )}
          {tab === "artwork" && (
            <>
              {!game.igdbId && (
                <CatalogLink
                  game={game}
                  onSelect={(g) => {
                    setDraft(linkCatalogGame(draft, g));
                    setChanged(true);
                    setSaved(false);
                  }}
                />
              )}
              <ArtworkPicker
                game={game}
                value={draft.artwork}
                onChange={(artwork) => patch({ artwork })}
              />
            </>
          )}
        </div>
        <div className="detail-footer">
          {!game.igdbId && <span className="muted small">Örnek katalog</span>}
          {entry &&
            !archived &&
            (remove ? (
              <div className="inline-confirm">
                <span>
                  Oyun raftan kaldırılsın mı? İnceleme ve ödül geçmişi korunur.
                </span>
                <button
                  className="text-button danger"
                  onClick={() => onRemove(game.id)}
                >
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
      {related && (
        <GameDetail
          key={related.id}
          game={related}
          entry={relatedEntry}
          library={library}
          onClose={() => setRelated(null)}
          onSave={onSave}
          cloud={cloud}
          syncState={syncState}
          archived={
            !!library?.archivedEntries.some((e) => e.game.id === related.id)
          }
          onRemove={(id) => {
            onRemove(id);
            if (id === related.id) setRelated(null);
          }}
        />
      )}
      {relatedAdd && (
        <QuickAdd
          entry={{
            ...(match(relatedAdd.igdbId) ?? newEntry(relatedAdd)),
            game: relatedAdd,
          }}
          cloud={cloud}
          onConfirm={onSave}
          onClose={() => setRelatedAdd(null)}
        />
      )}
      {footerNav}
      {quick && (
        <QuickAdd
          entry={{ ...draft, game }}
          cloud={cloud}
          onClose={() => setQuick(false)}
          onConfirm={(next) => {
            if (!onSave(next)) return false;
            setDraft(next);
            setChanged(false);
            setSaved(true);
            return true;
          }}
        />
      )}
    </Dialog>
  );
}

const one = (n: number) => n.toFixed(1).replace(".", ",");
// Scores as one compact group: only the values that exist, each with its
// source and count. A missing score is not shown as a zero or a dash; the
// person's own empty score is an invitation to rate instead.
function ScoreGroup({
  mine,
  players,
  playerCount,
  critics,
  criticCount,
  onRate,
}: {
  mine: number | null;
  players?: number | null;
  playerCount?: number;
  critics?: number | null;
  criticCount?: number;
  onRate: () => void;
}) {
  return (
    <div className="score-group" role="group" aria-label="Puanlar">
      {mine === null ? (
        <button className="score score-invite" onClick={onRate}>
          <Star size={18} />
          <span>
            <b>Puan ver</b>
            <small>Benim puanım</small>
          </span>
        </button>
      ) : (
        <button className="score score-mine" onClick={onRate}>
          <Star size={18} fill="currentColor" />
          <span>
            <b>{one(mine)}</b>
            <small>Benim puanım</small>
          </span>
        </button>
      )}
      {players != null && (
        <div className="score">
          <span>
            <b>{one(players / 10)}</b>
            <small>
              <span>Oyuncu puanı</span>
              {playerCount ? (
                <span>{playerCount.toLocaleString("tr-TR")} oy</span>
              ) : null}
            </small>
          </span>
        </div>
      )}
      {critics != null && (
        <div className="score">
          <span>
            <b>{one(critics / 10)}</b>
            <small>
              <span>Eleştirmen</span>
              {criticCount ? (
                <span>{criticCount.toLocaleString("tr-TR")} inceleme</span>
              ) : null}
            </small>
          </span>
        </div>
      )}
    </div>
  );
}
