"use client";
import {
  memo,
  useDeferredValue,
  useMemo,
  useRef,
  useEffect,
  useState,
} from "react";
import {
  ArrowDownWideNarrow,
  Check,
  ChevronRight,
  Cloud,
  Disc3,
  Download,
  Gamepad2,
  Heart,
  Layers3,
  LayoutGrid,
  List,
  ListOrdered,
  Monitor,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import {
  displayGame,
  statuses,
  statusLabels,
  type Library,
  type Game,
} from "@/lib/model";
import {
  defaultFilters,
  indexCollection,
  ownershipLabels,
  selectCollection,
  type ShelfRow,
  type CollectionFilter,
} from "@/lib/collection";
import { OpticalSurface } from "./optical/surface";
import { materials } from "@/lib/optical";
import CrossfadeScene from "./optical/crossfade-scene";

type Open = (game: Game, tab?: "overview" | "journal" | "ownership") => void;
const decimal = new Intl.NumberFormat("tr-TR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const batchSize = 18;
const summaryGlass = {
  ...materials.Liquid,
  radius: 22,
  dispersion: 0,
  bezel: 13,
  strength: 20,
  blur: 7,
  tint: 0.18,
};

const GameTile = memo(function GameTile({
  row,
  open,
  withRank,
  platform,
  ownership,
}: {
  row: ShelfRow;
  open: Open;
  withRank: boolean;
  platform: string;
  ownership: string;
}) {
  const { entry, copies, rank } = row;
  const { game, rating } = entry;
  const art = displayGame(game, entry);
  const [failed, setFailed] = useState<string[]>([]);
  const selected =
    copies.find(
      (c) =>
        (!platform || c.platform.trim() === platform) &&
        (!ownership || c.ownership === ownership),
    ) ?? copies[0];
  const src = [art.cover, game.cover].find(
    (url) => url && !failed.includes(url),
  );
  return (
    <article className="game-card vault-game">
      <button
        className="cover-button"
        aria-label={game.title + " ayrıntıları"}
        onClick={() => open(game)}
      >
        {src ? (
          <img
            loading="lazy"
            decoding="async"
            src={src}
            alt=""
            onError={() => setFailed((prev) => [...prev, src])}
          />
        ) : (
          <Gamepad2 size={28} />
        )}
        <span className="cover-shine" />
        {entry.favorite && (
          <span className="vault-heart" aria-label="Favori">
            <Heart size={15} fill="currentColor" />
          </span>
        )}
        {entry.progress !== null && (
          <span
            className="vault-progress"
            aria-label={"İlerleme %" + entry.progress}
          >
            <i style={{ width: entry.progress + "%" }} />
          </span>
        )}
      </button>
      <button
        className="vault-rating"
        aria-label={
          game.title +
          " puanım " +
          (rating === null ? "yok" : decimal.format(rating))
        }
        onClick={() => open(game, "journal")}
      >
        <Star size={13} fill={rating === null ? "none" : "currentColor"} />
        {rating === null ? "—" : decimal.format(rating)}
      </button>
      <button className="vault-title" onClick={() => open(game)}>
        {withRank && rank ? <small>#{rank} </small> : null}
        {game.title}
      </button>
      <button
        className="vault-copy"
        aria-label={
          game.title +
          " kopyalarını yönet · " +
          copies
            .map((c) => c.platform + " " + ownershipLabels[c.ownership])
            .join(", ")
        }
        onClick={() => open(game, "ownership")}
      >
        <span>{selected.platform || "Platform seç"}</span>
        <span>
          {ownershipLabels[selected.ownership]}
          {copies.length > 1 && <b> +{copies.length - 1}</b>}
        </span>
      </button>
      <span className="vault-play">
        {statusLabels[entry.status]}
        {entry.hours > 0 && " · " + entry.hours.toLocaleString("tr-TR") + " sa"}
      </span>
    </article>
  );
});

function Tiles({
  rows,
  open,
  filters,
  list,
}: {
  rows: ShelfRow[];
  open: Open;
  filters: CollectionFilter;
  list: boolean;
}) {
  const [limit, setLimit] = useState(batchSize);
  const more = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const button = more.current;
    if (!button || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([item]) => {
        if (item.isIntersecting) {
          observer.disconnect();
          setLimit((n) => n + batchSize);
        }
      },
      { rootMargin: "620px 0px" },
    );
    observer.observe(button);
    return () => observer.disconnect();
  }, [limit, rows.length]);
  return (
    <>
      <div className={list ? "vault-list" : "collection-grid vault-grid"}>
        {rows.slice(0, limit).map((row) => (
          <GameTile
            key={row.entry.game.id}
            row={row}
            open={open}
            withRank={filters.sort === "rank"}
            platform={filters.platform}
            ownership={filters.ownership}
          />
        ))}
      </div>
      {rows.length > limit && (
        <button
          ref={more}
          className="button glass vault-more"
          onClick={() => setLimit((n) => n + batchSize)}
        >
          Daha fazla göster
        </button>
      )}
    </>
  );
}

export default function Collection({
  library,
  open,
  add,
  rank,
  motion,
}: {
  library: Library;
  open: Open;
  add: () => void;
  rank: () => void;
  motion: boolean;
}) {
  const [filters, setFilters] = useState(defaultFilters);
  const [list, setList] = useState(false),
    [advanced, setAdvanced] = useState(false);
  const { rows, counts, average, platforms } = useMemo(
    () => indexCollection(library.entries, library.ranking),
    [library.entries, library.ranking],
  );
  const current = useDeferredValue(filters);
  const matches = useMemo(
    () => selectCollection(rows, current),
    [rows, current],
  );
  const update = (patch: Partial<CollectionFilter>) =>
    setFilters((prev) => ({ ...prev, ...patch }));
  const reset = () => setFilters(defaultFilters);
  const filtered = !!(
    filters.status ||
    filters.ownership ||
    filters.platform ||
    filters.q ||
    filters.score
  );
  const featured =
    matches.find((r) => r.entry.favorite) ?? matches[0] ?? rows[0];
  const art = featured && displayGame(featured.entry.game, featured.entry);
  const stats = [
    { label: "Oyun", value: rows.length, icon: Layers3, id: "" },
    { label: "Fiziksel", value: counts.physical, icon: Disc3, id: "physical" },
    { label: "Dijital", value: counts.digital, icon: Download, id: "digital" },
    {
      label: "Abonelik",
      value: counts.subscription,
      icon: Cloud,
      id: "subscription",
    },
  ];
  return (
    <section className="vault" aria-label="Koleksiyonum">
      <div className="vault-head">
        {art && (
          <CrossfadeScene
            src={art.hero || art.cover}
            fallback={featured.entry.game.hero}
            cover={art.cover}
            className="vault-art"
            motion={motion}
          />
        )}
        <div className="vault-heading">
          <h1>Koleksiyonum</h1>
          <button className="vault-add" onClick={add}>
            <Plus size={18} /> Oyun ekle
          </button>
        </div>
        <div className="vault-metrics">
          <OpticalSurface material={summaryGlass} />
          {stats.map(({ id, label, value, icon: Icon }) => (
            <button
              key={id}
              aria-pressed={id ? filters.ownership === id : !filtered}
              onClick={() =>
                id
                  ? update({ ownership: filters.ownership === id ? "" : id })
                  : reset()
              }
            >
              <Icon size={18} />
              <b>{value}</b>
              <span>{label}</span>
            </button>
          ))}
          <button
            aria-label="Ortalama puan, puanıma göre sırala"
            aria-pressed={filters.sort === "rating"}
            onClick={() =>
              update({ sort: filters.sort === "rating" ? "recent" : "rating" })
            }
          >
            <Star size={18} fill="currentColor" />
            <b>{average === null ? "—" : decimal.format(average)}</b>
            <span>Ortalama</span>
          </button>
        </div>
      </div>
      {rows.length > 0 && (
        <>
          <div
            className="vault-platforms"
            aria-label="Platformlar"
            role="group"
          >
            <button
              aria-pressed={!filters.platform}
              onClick={() => update({ platform: "" })}
            >
              Tüm platformlar
            </button>
            {platforms.map(([p, n]) => {
              const Icon = /PC|Windows|macOS|Linux/i.test(p)
                ? Monitor
                : Gamepad2;
              return (
                <button
                  key={p}
                  aria-pressed={filters.platform === p}
                  onClick={() =>
                    update({ platform: filters.platform === p ? "" : p })
                  }
                >
                  <Icon size={17} />
                  {p}
                  <small>{n}</small>
                </button>
              );
            })}
          </div>
          <div className="vault-bar">
            <label className="vault-search">
              <Search size={18} />
              <input
                type="search"
                placeholder="Koleksiyonunda ara"
                aria-label="Koleksiyonunda ara"
                value={filters.q}
                onChange={(e) => update({ q: e.target.value })}
              />
            </label>
            <button
              aria-label="Filtreler"
              aria-expanded={advanced}
              className="vault-tool"
              data-selected={advanced || !!filters.status || !!filters.score}
              onClick={() => setAdvanced((v) => !v)}
            >
              <SlidersHorizontal size={18} />
              <span>Filtreler</span>
            </button>
            <label className="vault-tool vault-sort">
              <ArrowDownWideNarrow size={19} />
              <select
                value={filters.sort}
                aria-label="Sıralama"
                onChange={(e) => update({ sort: e.target.value })}
              >
                <option value="recent">Son düzenlenen</option>
                <option value="rating">Puanıma göre</option>
                <option value="title">Ada göre</option>
                <option value="hours">Oynama süresi</option>
                <option value="rank">Kendi sıralamam</option>
              </select>
            </label>
            <button
              className="vault-tool"
              aria-label={list ? "Izgara görünümü" : "Liste görünümü"}
              onClick={() => setList(!list)}
            >
              {list ? <LayoutGrid size={18} /> : <List size={20} />}
            </button>
            <button className="vault-tool vault-rank" onClick={rank}>
              <ListOrdered size={18} />
              Sıralamam
              <ChevronRight size={15} />
            </button>
          </div>
          {advanced && (
            <div className="vault-filters glass">
              <label>
                Sahiplik
                <select
                  value={filters.ownership}
                  onChange={(e) => update({ ownership: e.target.value })}
                >
                  <option value="">Tüm kopyalar</option>
                  {Object.entries(ownershipLabels).map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Oynama durumu
                <select
                  value={filters.status}
                  onChange={(e) => update({ status: e.target.value })}
                >
                  <option value="">Tümü</option>
                  <option value="favorite">Favoriler</option>
                  {statuses.map((id) => (
                    <option key={id} value={id}>
                      {statusLabels[id]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Puanım
                <select
                  value={filters.score}
                  onChange={(e) => update({ score: e.target.value })}
                >
                  <option value="">Tüm puanlar</option>
                  <option value="9">9 ve üzeri</option>
                  <option value="8">8 ve üzeri</option>
                  <option value="7">7 ve üzeri</option>
                  <option value="0">Puan verdiklerim</option>
                  <option value="empty">Puan vermediklerim</option>
                </select>
              </label>
              <button className="vault-tool" onClick={() => setAdvanced(false)}>
                <Check size={18} />
                Bitti
              </button>
            </div>
          )}
          <div className="vault-result">
            <span role="status">
              {matches.length} oyun
              {filters.ownership &&
                " · " +
                  ownershipLabels[
                    filters.ownership as keyof typeof ownershipLabels
                  ]}
              {filters.status &&
                " · " +
                  (filters.status === "favorite"
                    ? "Favoriler"
                    : statusLabels[
                        filters.status as keyof typeof statusLabels
                      ])}
              {filters.score &&
                " · " +
                  (filters.score === "empty"
                    ? "Puansız"
                    : filters.score === "0"
                      ? "Puanlı"
                      : filters.score + "+")}
            </span>
            {filtered && (
              <button onClick={reset}>
                <X size={15} />
                Temizle
              </button>
            )}
          </div>
        </>
      )}
      {matches.length ? (
        <Tiles
          key={JSON.stringify(current)}
          rows={matches}
          list={list}
          filters={current}
          open={open}
        />
      ) : (
        <div className="vault-empty">
          <Layers3 size={34} />
          <h2>
            {rows.length ? "Bu rafta eşleşme yok." : "Henüz oyun eklemedin."}
          </h2>
          <button
            className="button primary"
            onClick={rows.length ? reset : add}
          >
            {rows.length ? "Filtreleri temizle" : "Oyun bul"}
          </button>
        </div>
      )}
    </section>
  );
}
