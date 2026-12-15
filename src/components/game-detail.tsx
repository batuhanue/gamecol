"use client";
import { useState } from "react";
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
  ChevronDown,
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
import QuickAdd from "./quick-add";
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
  effectiveCopies,
  withCopies,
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
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState<Entry>(() =>
      entry ? { ...structuredClone(entry), game: seed } : newEntry(seed),
    ),
    [tab, setTab] = useState<string>(initialTab),
    [quick, setQuick] = useState(false),
    [saved, setSaved] = useState(false),
    [remove, setRemove] = useState(false),
    [saveError, setSaveError] = useState(false);
  const { game, state, refresh } = useCatalog(draft.game, cloud);
  const art = displayGame(game, draft);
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
      document
        .querySelector(".detail-sheet")
        ?.scrollTo({ top: 0, behavior: "instant" }),
    );
  };
  const listedPlatforms = [
    ...new Set(
      effectiveCopies(draft)
        .filter((c) => c.ownership === "physical" || c.ownership === "digital")
        .map((c) => c.platform)
        .filter(Boolean),
    ),
  ];
  const trailer = game.videoId
    ? `https://www.youtube.com/watch?v=${game.videoId}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(game.title + " official trailer")}`;

  const patch = (part: Partial<Entry>) => {
    setDraft({ ...draft, ...part });
    setSaved(false);
  };
  const save = () => {
    const accepted = onSave({
      ...draft,
      game,
      updatedAt: new Date().toISOString(),
    });
    setSaved(accepted);
    setSaveError(!accepted);
  };
  const reviewFields = (
    <>
      {" "}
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
    </>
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
      <div className="detail-cover">
        <CrossfadeScene
          src={draft.artwork?.hero || suggestion?.hero || art.hero || art.cover}
          fallback={game.hero}
          cover={art.cover}
          motion={motion}
          className="detail-scene"
        />
        <Wordmark
          className="detail-game-logo"
          src={draft.artwork?.logo || suggestion?.logo || art.logo}
          title={game.title}
        />
        <div className="detail-meta">
          {game.developer} {game.year && <> · {game.year}</>}
        </div>
        <div className="detail-genre">
          {game.genre
            .split(" • ")
            .filter(Boolean)
            .map((genre) => (
              <span className="tag" key={genre}>
                {genre}
              </span>
            ))}
        </div>
      </div>
      <div className="detail-content">
        <div className="detail-actions">
          <button
            className="button primary detail-collection-button"
            aria-label={
              entry && !archived
                ? "Değişiklikleri kaydet"
                : archived
                  ? "Koleksiyona geri ekle"
                  : "Koleksiyonuma ekle"
            }
            onClick={() => (!entry || archived ? setQuick(true) : save())}
          >
            {saved ? (
              <Check size={17} />
            ) : entry && !archived ? (
              <Save size={16} />
            ) : (
              <Plus size={17} />
            )}
            {saved
              ? cloud
                ? syncState === "saved"
                  ? "Buluta kaydedildi"
                  : "Yerel taslak"
                : "Kaydedildi"
              : archived
                ? "Koleksiyona geri ekle"
                : entry
                  ? tab === "overview"
                    ? "Koleksiyonumda"
                    : "Değişiklikleri kaydet"
                  : "Koleksiyonuma ekle"}
          </button>
          <button
            className="icon-button glass"
            onClick={() => replaceTab("ownership")}
            aria-label="Kopyaları yönet"
          >
            <ChevronDown size={18} />
          </button>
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
          <>
            <div
              className="detail-platforms"
              aria-label="Sahip olduğum platformlar"
            >
              {listedPlatforms.map((platform) => (
                <span className="tag" key={platform}>
                  {platform}
                </span>
              ))}
            </div>
            <div className="detail-score-strip panel">
              <div>
                <Star size={19} fill="currentColor" />
                <span>
                  <b>{draft.rating?.toFixed(1).replace(".", ",") ?? "—"}</b>
                  <small>Benim puanım</small>
                </span>
              </div>
              <div>
                <span>
                  <b>
                    {game.rating == null
                      ? "—"
                      : (game.rating / 10).toFixed(1).replace(".", ",")}
                  </b>
                  <small>Oyuncu puanı</small>
                </span>
              </div>
              <div>
                <span>
                  <b>{draft.hours}</b>
                  <small>Oynama saati</small>
                </span>
              </div>
            </div>
          </>
        )}
        <div className="tab-line" role="tablist" aria-label="Oyun ayrıntıları">
          {[
            ["overview", "Genel Bakış"],
            ["media", "İçerikler"],
            ["stats", "İstatistikler"],
            ["journal", "Deneyimim"],
            ["ownership", "Kopyam"],
            ["artwork", "Görseller"],
          ].map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => replaceTab(id)}
              aria-label={label}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === "overview" && (
          <div className="overview-grid">
            <div>
              <h3>Kısa Bilgi</h3>
              <p className="summary">{game.summary}</p>
              {game.rating != null && (
                <div className="info-card glass">
                  <span>Oyuncu puanı</span>
                  <h3>
                    {(game.rating / 10).toFixed(1).replace(".", ",")} / 10
                  </h3>
                  <small>{game.ratingCount ?? 0} oy</small>
                </div>
              )}
              {game.publisher && (
                <p className="muted">Yayıncı: {game.publisher}</p>
              )}
              {game.releaseDate && (
                <p className="muted">Çıkış: {game.releaseDate}</p>
              )}
              {game.modes?.length ? (
                <p className="muted">{game.modes.join(" · ")}</p>
              ) : null}
              {game.relations?.length ? (
                <div className="info-card glass">
                  <h3>İlişkili oyunlar</h3>
                  {game.relations.slice(0, 10).map((r) => (
                    <p key={`${r.type}-${r.id}`}>
                      <a
                        href={`https://www.igdb.com/search?type=1&q=${encodeURIComponent(r.title)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {r.title} ↗
                      </a>
                    </p>
                  ))}
                </div>
              ) : null}
              <h3>Çıkış platformları</h3>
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
        {tab === "media" && (
          <div className="detail-media">
            <h3>Medya</h3>
            <a
              className="media-feature"
              href={trailer}
              target="_blank"
              rel="noreferrer"
              aria-label={game.videoId ? "Fragmanı izle" : "Resmî fragmanı bul"}
            >
              <img src={game.screenshots[0] || art.hero || art.cover} alt="" />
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
            <h3>Hakkında</h3>
            <div className="detail-facts glass">
              {[
                [CalendarDays, "Çıkış tarihi", game.releaseDate ?? game.year],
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
            <div className="info-card glass">
              <h3>Oyun İstatistiklerim</h3>
              <div className="detail-score-strip">
                <div>
                  <b>{draft.hours} sa</b>
                  <small>Oynama süresi</small>
                </div>
                <div>
                  <b>{draft.progress === null ? "—" : `%${draft.progress}`}</b>
                  <small>Tamamlama</small>
                </div>
                <div>
                  <b>{draft.rating?.toFixed(1).replace(".", ",") ?? "—"}</b>
                  <small>Benim puanım</small>
                </div>
              </div>
              {draft.progress !== null && (
                <progress
                  value={draft.progress}
                  max={100}
                  aria-label="Oyun ilerlemesi"
                />
              )}
            </div>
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
            <h3>Kişisel Notlarım</h3>
            <div className="info-card glass">
              <p>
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
            </div>
            {!!game.relations?.length && (
              <>
                <h3>Benzer Oyunlar</h3>
                <div className="tags">
                  {game.relations
                    .filter((r) => r.type === "similar")
                    .map((r) => (
                      <a
                        className="tag"
                        key={r.id}
                        href={`https://www.igdb.com/search?type=1&q=${encodeURIComponent(r.title)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {r.title}
                      </a>
                    ))}
                </div>
              </>
            )}
          </div>
        )}
        {tab === "journal" && (
          <div className="form-grid">
            {writing && reviewFields}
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
            <label>
              İlerleme (%)
              <input
                type="number"
                min={0}
                max={100}
                value={draft.progress ?? ""}
                onChange={(e) =>
                  patch({
                    progress:
                      e.target.value === "" ? null : Number(e.target.value),
                  })
                }
              />
            </label>
            <label>
              Başlama tarihi
              <input
                type="date"
                value={draft.startedAt}
                onChange={(e) => patch({ startedAt: e.target.value })}
              />
            </label>
            <label>
              Bitirme tarihi
              <input
                type="date"
                value={draft.finishedAt}
                onChange={(e) => patch({ finishedAt: e.target.value })}
              />
            </label>
            <label className="full">
              Kişisel notlar
              <textarea
                maxLength={10000}
                value={draft.notes}
                onChange={(e) => patch({ notes: e.target.value })}
              />
            </label>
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
            <PlaySessions
              sessions={draft.playSessions}
              platforms={game.platforms}
              onChange={(playSessions) => patch({ playSessions })}
            />
            {!writing && reviewFields}
          </div>
        )}
        {tab === "ownership" && (
          <OwnedCopies
            entry={draft}
            game={game}
            onChange={(copies) => {
              setDraft(withCopies(draft, copies));
              setSaved(false);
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
        <div className="detail-footer">
          {!game.igdbId && <span className="muted small">Örnek katalog</span>}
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
      {footerNav}
      {quick && (
        <QuickAdd
          entry={{ ...draft, game }}
          cloud={cloud}
          onClose={() => setQuick(false)}
          onConfirm={(next) => {
            if (!onSave(next)) return false;
            setDraft(next);
            setSaved(true);
            return true;
          }}
        />
      )}
    </Dialog>
  );
}
