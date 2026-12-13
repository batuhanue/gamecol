"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownWideNarrow,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Compass,
  Disc3,
  Gamepad2,
  Grid2X2,
  Heart,
  Layers3,
  LayoutGrid,
  List,
  LoaderCircle,
  Palette,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trophy,
  X,
  Clock3,
  ArrowUpRight,
  Box,
  ChartNoAxesColumnIncreasing,
  UserRound,
  Bookmark,
  Play,
  House,
} from "lucide-react";
import { catalog } from "@/lib/catalog";
import {
  Entry,
  Game,
  allEntries,
  displayGame,
  effectiveCopies,
  newEntry,
  removeEntry,
  searchGames,
  Status,
  statusLabels,
  statuses,
  upsertEntry,
} from "@/lib/model";
import type { Discovery } from "@/lib/discovery";
import { useSpotlight, Wordmark } from "./spotlight";
import { useLibrary } from "./use-library";
import GameDetail from "./game-detail";
import Settings, { Appearance } from "./settings";
import Podium from "./podium";
import Community from "./community";
import Dialog from "./dialog";
import { FluidNav } from "./optical/fluid-nav";
import CardGlass from "./optical/card-glass";
import CrossfadeScene from "./optical/crossfade-scene";
import { useGlassLight } from "./optical/glass-light";
type Page = "discover" | "collection" | "podium" | "journal" | "ranking";
const previewHero = catalog.find((g) => g.id === "demo-valhalla") ?? catalog[0];
const navigation = [
  { id: "discover" as Page, label: "Keşfet", icon: Compass },
  { id: "collection" as Page, label: "Koleksiyon", icon: Layers3 },
  {
    id: "ranking" as Page,
    label: "Sıralamam",
    icon: ChartNoAxesColumnIncreasing,
  },
  { id: "podium" as Page, label: "Podyum", icon: Trophy },
  { id: "journal" as Page, label: "Günlük", icon: BookOpen },
];
function Art({
  src,
  alt,
  className = "",
  priority = false,
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return !src || failed ? (
    <span className={`art-fallback ${className}`}>
      <Gamepad2 size={32} />
      <small>{alt}</small>
    </span>
  ) : (
    <img
      src={src}
      alt={alt}
      className={className}
      decoding="async"
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      onError={() => setFailed(true)}
    />
  );
}
function Cover({
  game,
  entry,
  onOpen,
  onFocus,
  onAdd,
  date = false,
}: {
  date?: boolean;
  game: Game;
  entry?: Entry;
  onOpen: (g: Game) => void;
  onFocus: (g: Game) => void;
  onAdd: (g: Game) => void;
}) {
  return (
    <article className="game-card" onMouseEnter={() => onFocus(game)}>
      <button
        className="cover-button"
        onFocus={() => onFocus(game)}
        onClick={() => onOpen(game)}
        aria-label={`${game.title} ayrıntıları`}
      >
        <Art src={displayGame(game, entry).cover} alt={game.title} />
        <span className="cover-shine" />
        {entry?.rating !== null && entry?.rating !== undefined && (
          <span className="score-badge glass">
            <Star size={11} fill="currentColor" />
            {entry.rating.toFixed(1)}
          </span>
        )}
        {entry?.favorite && (
          <span className="favorite-badge">
            <Heart size={13} fill="currentColor" />
          </span>
        )}
        <span className="cover-open">
          <ArrowUpRight size={22} />
        </span>
      </button>
      <div className="card-caption">
        <div>
          <h3>{game.title}</h3>
          <p>
            {entry
              ? statusLabels[entry.status]
              : date && game.releaseDate
                ? new Date(game.releaseDate).toLocaleDateString("tr-TR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  })
                : game.genre.split(" • ")[0]}
          </p>
        </div>
        <button
          className={`quick-add ${entry ? "added" : ""}`}
          onClick={() => (entry ? onOpen(game) : onAdd(game))}
          aria-label={
            entry ? `${game.title} koleksiyonda` : `${game.title} ekle`
          }
        >
          {entry ? <Check size={16} /> : <Plus size={18} />}
        </button>
      </div>
    </article>
  );
}
function SectionTitle({
  eyebrow,
  title,
  action,
  onAction,
}: {
  eyebrow?: string;
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
      </div>
      {action && (
        <button className="text-button" onClick={onAction}>
          {action}
          <ArrowRight size={16} />
        </button>
      )}
    </div>
  );
}
function Rail({
  title,
  children,
  motion,
}: {
  title: string;
  children: React.ReactNode;
  motion: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const slide = (direction: number) => {
    const el = ref.current;
    if (el)
      el.scrollBy({
        left: direction * el.clientWidth * 0.84,
        behavior: motion ? "smooth" : "instant",
      });
  };
  return (
    <section className="live-rail" aria-label={title}>
      <div className="section-heading">
        <h2>{title}</h2>
        <div className="rail-controls">
          <button
            className="icon-button glass"
            aria-label={title + " önceki"}
            onClick={() => slide(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="icon-button glass"
            aria-label={title + " sonraki"}
            onClick={() => slide(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="game-shelf" ref={ref}>
        {children}
      </div>
    </section>
  );
}
export default function Ludex({ liveOnly = false }: { liveOnly?: boolean }) {
  const [community, setCommunity] = useState(false);
  const store = useLibrary(liveOnly);
  const { library, mode } = store;
  const live = mode === "cloud" || (liveOnly && !!store.identity);
  const [page, setPage] = useState<Page>("discover"),
    [selectedHero, setHero] = useState(previewHero),
    [ambient, setAmbient] = useState(previewHero),
    [detail, setDetail] = useState<Game | null>(null),
    [settings, setSettings] = useState(false),
    [appearance, setAppearance] = useState<Appearance>({
      background: "dynamic",
      motion: true,
      opaque: false,
    });
  const [query, setQuery] = useState(""),
    [searchOpen, setSearchOpen] = useState(false),
    [remote, setRemote] = useState<Game[]>([]),
    [searchState, setSearchState] = useState<
      "idle" | "loading" | "done" | "error"
    >("idle"),
    [searchError, setSearchError] = useState(""),
    [source, setSource] = useState("demo"),
    [searchMode, setSearchMode] = useState<"demo" | "live">("demo"),
    [searchPage, setSearchPage] = useState(0),
    [hasMore, setHasMore] = useState(false),
    [toast, setToast] = useState(""),
    [feed, setFeed] = useState<Discovery>(),
    [refresh, setRefresh] = useState(0),
    [liveError, setLiveError] = useState(""),
    [liveLoading, setLiveLoading] = useState(false);
  const [filter, setFilter] = useState("all"),
    [platform, setPlatform] = useState("all"),
    [format, setFormat] = useState("all"),
    [sort, setSort] = useState("recent"),
    [layout, setLayout] = useState<"grid" | "list">("grid"),
    [filtersOpen, setFiltersOpen] = useState(false),
    [collectionQuery, setCollectionQuery] = useState(""),
    [journalSpoilers, setJournalSpoilers] = useState<string[]>([]);
  const searchInput = useRef<HTMLInputElement>(null),
    shelf = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      const raw = !liveOnly && localStorage.getItem("gamecol.appearance.v1");
      if (raw) {
        const a = JSON.parse(raw);
        if (
          ["dynamic", "aurora", "night"].includes(a.background) &&
          typeof a.motion === "boolean" &&
          typeof a.opaque === "boolean"
        )
          setAppearance(a);
      }
    } catch {}
    const sync = () => {
      const params = new URLSearchParams(location.search),
        view = params.get("view") as Page;
      if (navigation.some((n) => n.id === view)) setPage(view);
      else setPage("discover");
      const g = liveOnly
        ? undefined
        : catalog.find((g) => g.id === params.get("game"));
      setDetail(g ?? null);
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => searchInput.current?.focus(), 50);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    setSearchMode(live ? "live" : "demo");
    setSearchPage(0);
  }, [live]);
  useEffect(() => {
    if (!searchOpen) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setSearchState("loading");
      setSearchError("");
      try {
        const r = await fetch(
          `/api/games?q=${encodeURIComponent(query)}&mode=${searchMode}&page=${searchPage}`,
          {
            signal: ctrl.signal,
          },
        );
        const b = await r.json();
        if (!r.ok) throw new Error(b.error);
        if (ctrl.signal.aborted) return;
        setRemote(b.games);
        setHasMore(Boolean(b.hasMore));
        setSource(b.source);
        setSearchState("done");
      } catch (e) {
        if (!ctrl.signal.aborted) {
          setSearchError((e as Error).message);
          setSearchState("error");
        }
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, searchOpen, searchMode, searchPage]);
  useGlassLight(appearance.motion);
  useEffect(() => {
    if (!live) {
      setFeed(undefined);
      setLiveError("");
      return;
    }
    let controller: AbortController | undefined;
    const load = async () => {
      if (controller || document.hidden) return;
      controller = new AbortController();
      const { signal } = controller;
      setLiveLoading(true);
      try {
        const r = await fetch("/api/games?mode=live&page=0", {
          signal,
          cache: "no-store",
        });
        const b = await r.json();
        if (!r.ok) throw new Error(b.error || "Katalog yüklenemedi");
        if (![b.trending, b.recent, b.upcoming].every(Array.isArray))
          throw new Error("Keşfet akışı alınamadı.");
        if (!signal.aborted) {
          setFeed(b);
          setLiveError("");
        }
      } catch (e) {
        if (!signal.aborted) setLiveError((e as Error).message);
      } finally {
        if (!signal.aborted) setLiveLoading(false);
        controller = undefined;
      }
    };
    void load();
    let last = Date.now();
    const check = () => {
      if (!document.hidden && Date.now() - last >= 1800000) {
        last = Date.now();
        void load();
      }
    };
    const interval = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    return () => {
      controller?.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", check);
    };
  }, [live, refresh]);
  const discoveryGames = catalog;
  const shelves = [
    { label: "Gündemde", games: feed?.trending ?? [] },
    { label: "Yeni çıkanlar", games: feed?.recent ?? [] },
    { label: "Yakında", games: feed?.upcoming ?? [] },
  ].filter((s) => s.games.length);
  const features = useMemo(() => {
    if (!live)
      return [previewHero, catalog[1], catalog[0], catalog[2], catalog[8]];
    if (!feed) return [];
    const { trending, recent, upcoming } = feed;
    const top: Game[] = [];
    const take = (games: Game[]) => {
      const g = games.find(
        (x) => x.hero && !top.some((other) => other.id === x.id),
      );
      if (g) top.push(g);
    };
    for (const pool of [trending, trending, recent, trending, upcoming])
      take(pool);
    for (const g of [...trending, ...recent, ...upcoming]) {
      if (top.length >= 5) break;
      take([g]);
    }
    return top;
  }, [live, feed]);
  const gesture = useRef<[number, number] | null>(null);
  const hero =
    features.find((g) => g.id === selectedHero.id) ?? features[0] ?? catalog[0];
  const entries = useMemo(
    () => new Map(library.entries.map((e) => [e.game.id, e])),
    [library.entries],
  );
  useEffect(() => {
    if (!live) return;
    const id = new URLSearchParams(location.search).get("game");
    if (!id) return;
    const game = allEntries(library).find((e) => e.game.id === id)?.game;
    if (game)
      setDetail((current) => (current?.id === game.id ? current : game));
  }, [live, library]);
  const visible = useMemo(() => {
    if (page !== "collection") return [];
    const matches = new Set(
      searchGames(
        library.entries.map((e) => e.game),
        collectionQuery,
      ).map((g) => g.id),
    );
    return library.entries
      .filter(
        (e) =>
          (filter === "all" ||
            (filter === "favorites" && e.favorite) ||
            e.status === filter) &&
          (platform === "all" ||
            effectiveCopies(e).some((c) => c.platform === platform)) &&
          (format === "all" ||
            effectiveCopies(e).some((c) => c.ownership === format)) &&
          matches.has(e.game.id),
      )
      .sort((a, b) =>
        sort === "title"
          ? a.game.title.localeCompare(b.game.title, "tr")
          : sort === "rating"
            ? (b.rating ?? -1) - (a.rating ?? -1)
            : sort === "rank"
              ? library.ranking.indexOf(a.game.id) -
                library.ranking.indexOf(b.game.id)
              : b.updatedAt.localeCompare(a.updatedAt),
      );
  }, [library, filter, platform, format, sort, collectionQuery, page]);
  const playing = library.entries.filter(
    (e) => e.status === "playing" || e.status === "replaying",
  );
  if (mode === "demo") {
    const order = [
      "demo-rdr2",
      "demo-elden",
      "demo-hollow",
      "demo-ori",
      "demo-forza",
    ];
    playing.sort((a, b) => order.indexOf(a.game.id) - order.indexOf(b.game.id));
  }
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(
    () => () => clearTimeout(hoverTimer.current),
    [page, detail, selectedHero],
  );
  function previewArt(game: Game) {
    if (
      appearance.background !== "dynamic" ||
      !matchMedia("(hover: hover) and (pointer: fine)").matches
    )
      return;
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setAmbient(game), 110);
  }
  function navigate(next: Page) {
    setPage(next);
    setFilter("all");
    setSearchOpen(false);
    history.pushState({}, "", `?view=${next}`);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function openGame(game: Game) {
    const same = allEntries(library).find(
      (e) =>
        e.game.id === game.id || (game.igdbId && e.game.igdbId === game.igdbId),
    );
    if (same) game = same.game;
    setDetail(game);
    setAmbient(game);
    setSearchOpen(false);
    history.replaceState({}, "", `?view=${page}&game=${game.id}`);
  }
  function closeGame() {
    setDetail(null);
    history.replaceState({}, "", `?view=${page}`);
  }
  function add(game: Game) {
    const same = allEntries(library).find(
      (e) => game.igdbId && e.game.igdbId === game.igdbId,
    );
    if (same) {
      store.update(upsertEntry(library, same));
      setToast("Mevcut oyun kaydı korundu.");
      return;
    }
    const archived = library.archivedEntries.find((e) => e.game.id === game.id);
    store.update(
      upsertEntry(
        library,
        archived
          ? { ...archived, updatedAt: new Date().toISOString() }
          : newEntry(game),
      ),
    );
    setToast(`${game.title} koleksiyonuna eklendi.`);
  }
  useEffect(() => {
    if (mode === "cloud" && library.preferences)
      setAppearance(library.preferences);
  }, [mode, library.preferences]);
  function changeAppearance(next: Appearance) {
    setAppearance(next);
    if (mode === "cloud") store.update({ ...library, preferences: next });
    try {
      if (!liveOnly)
        localStorage.setItem("gamecol.appearance.v1", JSON.stringify(next));
    } catch {
      setToast("Görünüm tercihi bu oturumda uygulandı.");
    }
  }
  function renderDock(
    active: Page,
    className: string,
    label: string,
    close: () => void = () => {},
  ) {
    const tabs = ["discover", "collection", "podium", "ranking"].map(
      (id) => navigation.find((n) => n.id === id)!,
    );
    return (
      <FluidNav
        className={className}
        label={label}
        active={active}
        motion={appearance.motion}
      >
        {tabs.map(({ id, label: tabLabel, icon: Icon }) => (
          <button
            key={id}
            aria-label={tabLabel}
            aria-current={id === active ? "page" : undefined}
            onClick={() => {
              close();
              navigate(id);
            }}
          >
            {id === "discover" ? <House size={21} /> : <Icon size={21} />}
          </button>
        ))}
        <button
          aria-label="Profil ve ayarlar"
          onClick={() => {
            close();
            setSettings(true);
          }}
        >
          <UserRound size={21} />
        </button>
      </FluidNav>
    );
  }
  const found = searchState === "done" ? remote : [];
  const artworkFor = (g: Game) =>
    displayGame(
      g,
      entries.get(g.id) ??
        library.archivedEntries.find((e) => e.game.id === g.id),
    );
  const focus = detail ?? hero;
  const accent = useSpotlight(
    focus,
    live && !!store.igdb && (page === "discover" || !!detail),
  );
  const sceneFor = (g: Game) => {
    const base = artworkFor(g);
    const custom =
      entries.get(g.id)?.artwork ??
      library.archivedEntries.find((e) => e.game.id === g.id)?.artwork;
    if (!accent || g.id !== focus.id) return base;
    return {
      ...base,
      hero: custom?.hero || accent.hero || base.hero,
      logo: custom?.logo || accent.logo || base.logo,
    };
  };
  const shownHero = sceneFor(hero);
  const subject =
    detail ??
    (live && ambient.id.startsWith("demo-")
      ? (features[0] ?? library.entries[0]?.game)
      : ambient);
  const shownAmbient = subject ? sceneFor(subject) : undefined;
  const headline = feed?.trending.some((g) => g.id === hero.id)
    ? "Gündemde"
    : feed?.upcoming.some((g) => g.id === hero.id)
      ? "Yakında"
      : "Yeni çıkanlar";
  function selectHero(game: Game) {
    setHero(game);
    setAmbient(game);
  }
  if (liveOnly && store.ready && !!store.identity && mode !== "cloud")
    return (
      <main className="sign-scene">
        <section>
          <h1>Ludex</h1>
          <p role="alert">
            Bulut arşivine ulaşılamadı. Kayıtların değiştirilmedi.
          </p>
          <a href="/" className="button primary">
            Tekrar bağlan
          </a>
          <button onClick={() => store.logout()}>Çıkış yap</button>
        </section>
      </main>
    );
  if (liveOnly && (!store.ready || !store.identity))
    return (
      <main className="sign-scene">
        <section>
          <div className="brand">
            <span className="brand-icon">
              <span className="brand-quad">
                <i />
                <i />
                <i />
                <i />
              </span>
            </span>
            Ludex
          </div>
          {store.ready &&
            (store.google ? (
              <>
                {location.origin !== store.origin ? (
                  <a className="button primary" href={store.origin}>
                    Ludex’i aç
                  </a>
                ) : (
                  <form method="post" action="/api/auth/google">
                    <button className="button primary">
                      <b>G</b> Google ile giriş yap
                    </button>
                  </form>
                )}
                {location.search.includes("login=failed") && (
                  <p role="alert">Google bağlantısı kurulamadı. Tekrar dene.</p>
                )}
                {location.search.includes("login=expired") && (
                  <p role="alert">
                    Google dönüşü doğrulanamadı. Aynı tarayıcıda tekrar giriş
                    yap.
                  </p>
                )}
                {location.search.includes("login=complete") && (
                  <p role="alert">
                    Oturum okunamadı. <a href="/">Tekrar bağlan</a>
                  </p>
                )}
                <p>Oyunların, incelemelerin ve ödüllerin tüm cihazlarında.</p>
              </>
            ) : (
              <p>
                {store.error
                  ? "Oturum hizmetine ulaşılamadı."
                  : "Google bağlantısı hazır değil."}{" "}
                <a href="/">Yenile</a>
              </p>
            ))}
        </section>
      </main>
    );
  return (
    <div
      className={`app view-${page} theme-${appearance.background} ${!appearance.motion ? "reduce-motion" : ""} ${appearance.opaque ? "opaque" : ""}`}
      style={
        {
          "--scene-image": shownAmbient
            ? `url("${shownAmbient.hero || shownAmbient.cover}")`
            : "none",
          "--accent": (live && ambient.id.startsWith("demo-") ? hero : ambient)
            .color,
        } as React.CSSProperties
      }
    >
      <a className="skip-link" href="#main">
        İçeriğe geç
      </a>
      <CardGlass />
      <div className="ambient-base" />
      {appearance.background === "dynamic" && shownAmbient && (
        <CrossfadeScene
          src={shownAmbient.hero || shownAmbient.cover}
          fallback={subject?.hero}
          cover={shownAmbient.cover}
          className="ambient-art"
          motion={appearance.motion}
        />
      )}
      <div className="ambient-shade" />
      <svg className="filter-defs" aria-hidden="true">
        <defs>
          <filter
            id="glass-refraction"
            x="-10%"
            y="-10%"
            width="120%"
            height="120%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.009 0.012"
              numOctaves="2"
              seed="7"
              result="noise"
            />
            <feGaussianBlur in="noise" stdDeviation="2" result="smooth" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="smooth"
              scale="13"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>
      {page === "podium" && (
        <aside className="podium-sidebar">
          <button className="brand" onClick={() => navigate("discover")}>
            <Gamepad2 size={25} /> Ludex
          </button>
          <nav aria-label="Podyum yan menüsü">
            {[
              ...navigation.filter((n) => n.id !== "journal"),
              navigation.find((n) => n.id === "journal")!,
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                aria-current={page === id ? "page" : undefined}
                onClick={() => navigate(id)}
              >
                <Icon size={19} />
                {id === "collection"
                  ? "Koleksiyonum"
                  : id === "journal"
                    ? "İncelemeler"
                    : label}
              </button>
            ))}
          </nav>
        </aside>
      )}
      <header className="topbar">
        <button
          className="brand"
          onClick={() => navigate("discover")}
          aria-label="Ludex ana sayfa"
        >
          <span className="brand-icon">
            <span className="brand-quad" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
          </span>
          Ludex
        </button>
        <FluidNav
          className="main-nav"
          label="Ana gezinme"
          active={page}
          motion={appearance.motion}
        >
          {navigation.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={page === id ? "active" : ""}
              onClick={() => navigate(id)}
              aria-current={page === id ? "page" : undefined}
              aria-label={label}
            >
              <span>
                {id === "collection"
                  ? "Koleksiyonum"
                  : id === "podium"
                    ? "Ödüller"
                    : id === "journal"
                      ? "İncelemeler"
                      : label}
              </span>
            </button>
          ))}
        </FluidNav>
        {page === "podium" && (
          <button
            className="podium-search button glass"
            onClick={() => setSearchOpen(true)}
          >
            <Search size={20} /> Oyun, seri, yapımcı veya kategori ara…
          </button>
        )}
        <div className="top-actions">
          <button
            className="icon-button glass search-trigger"
            onClick={() => setSearchOpen(true)}
            aria-label="Oyun ara"
          >
            <Search size={20} />
          </button>
          <button
            className="icon-button glass appearance-trigger"
            onClick={() => setSettings(true)}
            aria-label="Görünümü özelleştir"
          >
            <SlidersHorizontal size={19} />
          </button>
          <button
            className="avatar glass"
            onClick={() => setSettings(true)}
            aria-label="Hesap ve ayarlar"
          >
            {store.account?.[0]?.toUpperCase() || "B"}
            <span />
          </button>
        </div>
      </header>
      <main
        id="main"
        className={`main-content ${page !== "discover" ? "inner-page" : ""}`}
      >
        {page === "discover" && (
          <>
            {features.length > 0 ? (
              <section
                className="hero"
                aria-label="Vitrin"
                onTouchStart={(e) => {
                  const t = e.touches[0];
                  gesture.current =
                    e.touches.length === 1 ? [t.clientX, t.clientY] : null;
                }}
                onTouchCancel={() => (gesture.current = null)}
                onTouchEnd={(e) => {
                  const start = gesture.current;
                  gesture.current = null;
                  if (!start) return;
                  const t = e.changedTouches[0],
                    dx = t.clientX - start[0],
                    dy = t.clientY - start[1];
                  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.6)
                    selectHero(
                      features[
                        (features.indexOf(hero) +
                          (dx < 0 ? 1 : -1) +
                          features.length) %
                          features.length
                      ],
                    );
                }}
              >
                <CrossfadeScene
                  src={shownHero.hero || shownHero.cover}
                  fallback={hero.hero}
                  cover={shownHero.cover}
                  className="hero-art"
                  motion={appearance.motion}
                />
                <div className="hero-scrim" />
                <div className="hero-copy">
                  <span className="hero-eyebrow">
                    <span className="live-dot" />{" "}
                    {live ? headline : "ÖRNEK KATALOG · OYUNLARININ EVİ"}
                  </span>
                  <div className="hero-title">
                    {shownHero.logo ? (
                      <Wordmark src={shownHero.logo} title={hero.title} />
                    ) : (
                      <h1>
                        {hero.id === "demo-valhalla" ? (
                          <span className="valhalla-wordmark">
                            ASSASSIN’S <small>CREED</small>
                            <strong>VALHALLA</strong>
                          </span>
                        ) : (
                          hero.title
                        )}
                      </h1>
                    )}
                  </div>
                  <p className="hero-genres">
                    {hero.genre}{" "}
                    {hero.year && (
                      <>
                        <span>•</span>
                        {hero.year}
                      </>
                    )}{" "}
                    {hero.rating != null && (
                      <b className="igdb-rating" title="IGDB">
                        {Math.round(hero.rating)}
                      </b>
                    )}
                  </p>
                  <p className="hero-description">{hero.summary}</p>
                  <div className="hero-actions">
                    <button
                      className="button primary"
                      aria-label="Oyunu keşfet"
                      onClick={() => openGame(hero)}
                    >
                      <Play size={15} fill="currentColor" /> İncelemeyi Gör
                    </button>
                    <button
                      className="button glass hero-save"
                      aria-label={
                        entries.has(hero.id)
                          ? "Koleksiyonumda"
                          : "Koleksiyonuma ekle"
                      }
                      onClick={() =>
                        entries.has(hero.id) ? openGame(hero) : add(hero)
                      }
                    >
                      <Bookmark
                        size={18}
                        fill={entries.has(hero.id) ? "currentColor" : "none"}
                      />
                    </button>
                  </div>
                </div>
                <div className="hero-selector" aria-label="Vitrin oyunları">
                  {features.map((g) => (
                    <button
                      key={g.id}
                      onClick={() => {
                        selectHero(g);
                      }}
                      className={hero.id === g.id ? "selected" : ""}
                      aria-label={`${g.title} vitrini`}
                      aria-pressed={hero.id === g.id}
                    >
                      <span />
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <section className="hero empty-live">
                <div className="hero-copy">
                  <span className="eyebrow">IGDB · CANLI KATALOG</span>
                  <h1>
                    {liveLoading
                      ? "Oyun dünyan hazırlanıyor."
                      : "Keşfetmeye hazır mısın?"}
                  </h1>
                  <p>
                    {liveError || "Kataloğu keşfet ve koleksiyonunu oluştur."}
                  </p>
                  <button
                    className="button primary"
                    onClick={() => {
                      setQuery("");
                      setSearchOpen(true);
                    }}
                  >
                    <Search size={18} /> Oyun ara
                  </button>
                </div>
              </section>
            )}
            <div className="discovery-body">
              {playing.length > 0 && (
                <section className="continue-section">
                  <SectionTitle
                    title="Devam Et"
                    action="Tümünü Gör"
                    onAction={() => navigate("collection")}
                  />
                  <div className="continue-grid">
                    {playing.slice(0, 5).map((e) => (
                      <button
                        className="continue-card glass"
                        key={e.game.id}
                        onClick={() => openGame(e.game)}
                        onMouseEnter={() => previewArt(e.game)}
                        onFocus={() => previewArt(e.game)}
                      >
                        <Art
                          src={e.artwork?.landscape ?? artworkFor(e.game).hero}
                          alt=""
                        />
                        <div>
                          {artworkFor(e.game).logo ? (
                            <img
                              className="continue-logo"
                              src={artworkFor(e.game).logo}
                              alt={e.game.title}
                            />
                          ) : (
                            <h3>{e.game.title}</h3>
                          )}
                          {e.progress !== null ? (
                            <span className="continue-progress">
                              <progress
                                value={e.progress}
                                max={100}
                                aria-label="Oyun ilerlemesi"
                              />
                              <small>%{e.progress}</small>
                            </span>
                          ) : (
                            <p>
                              {e.platform} · {e.hours} saat
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
              {live && (
                <>
                  {liveError && feed && (
                    <p role="status">
                      Güncelleme yapılamadı. Son yüklenen oyunları görüyorsun.
                    </p>
                  )}
                  {liveError && (
                    <button
                      className="button glass"
                      onClick={() => setRefresh((x) => x + 1)}
                      disabled={liveLoading}
                    >
                      Tekrar dene
                    </button>
                  )}
                  {feed && !feed.trending.length && (
                    <p role="status">Gündem verisi şu an alınamıyor.</p>
                  )}
                  {shelves.map(({ label, games }) => (
                    <Rail title={label} key={label} motion={appearance.motion}>
                      {games.map((g) => (
                        <Cover
                          key={g.id}
                          game={g}
                          entry={entries.get(g.id)}
                          onOpen={openGame}
                          onFocus={previewArt}
                          onAdd={add}
                          date={label !== "Gündemde"}
                        />
                      ))}
                    </Rail>
                  ))}
                </>
              )}
              {!live && (
                <>
                  <section>
                    <SectionTitle
                      title="Bir sonraki dünyanı keşfet."
                      eyebrow="RAFINDA YER AÇ"
                      action="Tüm oyunlar"
                      onAction={() => {
                        setQuery("");
                        setSearchOpen(true);
                      }}
                    />
                    <div className="shelf-toolbar">
                      <div className="mood-chips">
                        {[
                          ["all", live ? "Canlı IGDB" : "Örnek seçki"],
                          ["indie", "Bağımsız ruhlar"],
                          ["world", "Keşfedilecek dünyalar"],
                        ].map(([id, label]) => (
                          <button
                            className={`chip ${filter === id ? "selected" : ""}`}
                            key={id}
                            onClick={() => setFilter(id)}
                          >
                            {id === "all" && <Sparkles size={14} />} {label}
                          </button>
                        ))}
                      </div>
                      <div className="shelf-arrows">
                        <button
                          className="icon-button glass"
                          onClick={() =>
                            shelf.current?.scrollBy({
                              left: -600,
                              behavior: appearance.motion
                                ? "smooth"
                                : "instant",
                            })
                          }
                          aria-label="Önceki oyunlar"
                        >
                          <ChevronLeft size={18} />
                        </button>
                        <button
                          className="icon-button glass"
                          onClick={() =>
                            shelf.current?.scrollBy({
                              left: 600,
                              behavior: appearance.motion
                                ? "smooth"
                                : "instant",
                            })
                          }
                          aria-label="Sonraki oyunlar"
                        >
                          <ChevronRight size={18} />
                        </button>
                      </div>
                    </div>
                    <div className="game-shelf" ref={shelf}>
                      {discoveryGames
                        .filter((g) =>
                          filter === "indie"
                            ? /bağımsız|indie/i.test(g.genre)
                            : filter === "world"
                              ? /dünya|open world|adventure|macera/i.test(
                                  g.genre,
                                ) || g.id === "demo-outer"
                              : true,
                        )
                        .map((g) => (
                          <Cover
                            key={g.id}
                            game={g}
                            entry={entries.get(g.id)}
                            onOpen={openGame}
                            onFocus={previewArt}
                            onAdd={add}
                          />
                        ))}
                    </div>
                  </section>
                  <section className="editorial-row">
                    {!live && (
                      <button
                        className="editorial-card"
                        onClick={() => openGame(catalog[8])}
                        style={{ backgroundImage: `url("${catalog[8].hero}")` }}
                      >
                        <div>
                          <span className="eyebrow">
                            BİR ROTA DEĞİL, BİR MERAK
                          </span>
                          <h2>
                            Biraz kaybolmaya
                            <br />
                            ne dersin?
                          </h2>
                          <p>Keşfetmenin kendisi ödül olduğunda.</p>
                          <span className="button glass">
                            Outer Wilds <ArrowUpRight size={16} />
                          </span>
                        </div>
                      </button>
                    )}
                    <div className="personal-note glass">
                      <BookOpen size={26} />
                      <span className="eyebrow">
                        OYUN BİTER. HİKÂYESİ KALIR.
                      </span>
                      <h2>
                        Bir puandan
                        <br /> çok daha fazlası.
                      </h2>
                      <p>
                        Bir sahne, bir melodi, unutamadığın bir an.
                        <br />
                        Oyunların sende bıraktıklarını kaydet.
                      </p>
                      <button
                        className="text-button"
                        onClick={() => navigate("journal")}
                      >
                        Günlüğünü aç <ArrowRight size={17} />
                      </button>
                    </div>
                  </section>
                </>
              )}
            </div>
          </>
        )}
        {page === "collection" && (
          <>
            <div className="page-heading">
              <div>
                <span className="eyebrow">BİRİKTİRDİĞİN DÜNYALAR</span>
                <h1>
                  Koleksiyonum<span>.</span>
                </h1>
                <p>Her kutunun, her oyunun bir hikâyesi var.</p>
              </div>
              <button
                className="button primary"
                onClick={() => setSearchOpen(true)}
              >
                <Plus size={18} /> Oyun ekle
              </button>
            </div>
            <div className="collection-stats glass">
              {[
                [library.entries.length, "oyun", Layers3],
                [
                  library.entries.filter((e) => e.status === "completed")
                    .length,
                  "tamamlanan",
                  Check,
                ],
                [
                  library.entries
                    .flatMap((e) => effectiveCopies(e))
                    .filter((c) => c.ownership === "physical").length,
                  "fiziksel kopya",
                  Disc3,
                ],
                [
                  Math.round(library.entries.reduce((s, e) => s + e.hours, 0)),
                  "saatlik hikâye",
                  Clock3,
                ],
              ].map(([value, label, Icon]) => {
                const I = Icon as typeof Layers3;
                return (
                  <div key={String(label)}>
                    <I size={20} />
                    <strong>{String(value)}</strong>
                    <span>{String(label)}</span>
                  </div>
                );
              })}
            </div>
            <div className="collection-tools">
              <div className="mood-chips">
                {[
                  ["all", "Tümü"],
                  ...statuses.map((s) => [s, statusLabels[s]]),
                  ["favorites", "Favoriler"],
                ].map(([id, label]) => (
                  <button
                    className={`chip ${filter === id ? "selected" : ""}`}
                    key={id}
                    onClick={() => setFilter(id)}
                  >
                    {id === "favorites" && <Heart size={14} />} {label}
                  </button>
                ))}
              </div>
              <div className="collection-controls">
                <label className="inline-search glass">
                  <Search size={17} />
                  <input
                    aria-label="Koleksiyonunda ara"
                    placeholder="Koleksiyonunda ara"
                    value={collectionQuery}
                    onChange={(e) => setCollectionQuery(e.target.value)}
                  />
                </label>
                <button
                  className={`icon-button glass ${filtersOpen ? "selected" : ""}`}
                  aria-label="Filtreler"
                  aria-expanded={filtersOpen}
                  onClick={() => setFiltersOpen(!filtersOpen)}
                >
                  <SlidersHorizontal size={18} />
                </button>
                <select
                  aria-label="Sıralama"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="recent">Son düzenlenen</option>
                  <option value="title">Ada göre</option>
                  <option value="rating">Puanıma göre</option>
                  <option value="rank">Kendi sıralamam</option>
                </select>
                <button
                  className="icon-button glass"
                  aria-label={
                    layout === "grid" ? "Liste görünümü" : "Izgara görünümü"
                  }
                  onClick={() => setLayout(layout === "grid" ? "list" : "grid")}
                >
                  {layout === "grid" ? (
                    <List size={19} />
                  ) : (
                    <LayoutGrid size={19} />
                  )}
                </button>
              </div>
            </div>
            {filtersOpen && (
              <div className="filter-panel glass">
                <label>
                  Platform
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                  >
                    <option value="all">Tüm platformlar</option>
                    {Array.from(
                      new Set(
                        library.entries.flatMap((e) =>
                          effectiveCopies(e).map((c) => c.platform),
                        ),
                      ),
                    ).map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Sahiplik
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                  >
                    <option value="all">Tüm kopyalar</option>
                    <option value="digital">Dijital</option>
                    <option value="physical">Fiziksel</option>
                    <option value="subscription">Abonelik</option>
                  </select>
                </label>
                <button
                  className="text-button"
                  onClick={() => {
                    setPlatform("all");
                    setFormat("all");
                    setFilter("all");
                    setCollectionQuery("");
                  }}
                >
                  Filtreleri temizle
                </button>
              </div>
            )}
            <p className="result-count">
              {visible.length} oyun <span>•</span>{" "}
              {mode === "demo"
                ? "Örnek koleksiyon"
                : mode === "cloud"
                  ? "Kişisel bulut koleksiyonun"
                  : "Bu cihazdaki koleksiyonun"}
            </p>
            {visible.length ? (
              <div
                className={
                  layout === "grid" ? "collection-grid" : "collection-list"
                }
              >
                {visible.map((e) =>
                  layout === "grid" ? (
                    <Cover
                      key={e.game.id}
                      game={e.game}
                      entry={e}
                      onOpen={openGame}
                      onFocus={previewArt}
                      onAdd={add}
                    />
                  ) : (
                    <button
                      key={e.game.id}
                      className="list-game glass"
                      onClick={() => openGame(e.game)}
                    >
                      <Art src={artworkFor(e.game).cover} alt="" />
                      <div>
                        <h3>{e.game.title}</h3>
                        <p>
                          {e.platform} •{" "}
                          {e.format === "physical"
                            ? "Fiziksel"
                            : e.format === "digital"
                              ? "Dijital"
                              : "Abonelik"}
                        </p>
                      </div>
                      <span className="tag">{statusLabels[e.status]}</span>
                      <span className="rank-rating">
                        <Star size={14} />
                        {e.rating ?? "—"}
                      </span>
                      <ChevronRight size={18} />
                    </button>
                  ),
                )}
              </div>
            ) : (
              <div className="empty-state">
                <Layers3 size={40} />
                <h3>
                  {library.entries.length
                    ? "Bu rafta eşleşme yok."
                    : "İlk oyununa yer aç."}
                </h3>
                <p>
                  {library.entries.length
                    ? "Filtrelerini değiştirerek tekrar bakabilirsin."
                    : "Bir oyun ekle, koleksiyonunun hikâyesi başlasın."}
                </p>
                <button
                  className="button primary"
                  onClick={() => {
                    if (library.entries.length) {
                      setFilter("all");
                      setFormat("all");
                      setPlatform("all");
                      setCollectionQuery("");
                    } else setSearchOpen(true);
                  }}
                >
                  {library.entries.length ? "Filtreleri temizle" : "Oyun bul"}
                </button>
              </div>
            )}
          </>
        )}
        {(page === "podium" || page === "ranking") && (
          <Podium
            key={page}
            library={library}
            onChange={store.update}
            onOpen={openGame}
            rankingOnly={page === "ranking"}
            demo={mode === "demo"}
            waitingForCloud={mode === "cloud" && store.dirty}
            renderDock={(close) =>
              renderDock("podium", "detail-dock", "Tören gezinme", close)
            }
          />
        )}
        {page === "journal" && store.identity && (
          <>
            <div className="button-row social-tabs">
              <button
                className="button glass"
                aria-pressed={!community}
                onClick={() => setCommunity(false)}
              >
                Günlüğüm
              </button>
              <button
                className="button glass"
                aria-pressed={community}
                onClick={() => setCommunity(true)}
              >
                Topluluk
              </button>
            </div>
            {community && (
              <Community
                uid={store.identity}
                games={library.entries.map((e) => e.game.title)}
              />
            )}
          </>
        )}
        {page === "journal" && !community && (
          <>
            <div className="page-heading">
              <div>
                <span className="eyebrow">GERİYE KALAN HİKÂYELER</span>
                <h1>
                  Oyun günlüğüm<span>.</span>
                </h1>
                <p>Deneyimlerin, kendi kelimelerinle.</p>
              </div>
              <button
                className="button primary"
                onClick={() => {
                  navigate("collection");
                  setFilter("all");
                }}
              >
                Bir inceleme yaz <Plus size={17} />
              </button>
            </div>
            <div className="journal-grid">
              {allEntries(library)
                .filter((e) => e.review.trim())
                .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                .map((e) => (
                  <article className="journal-card glass" key={e.game.id}>
                    <button
                      className="journal-image"
                      onClick={() => openGame(e.game)}
                    >
                      <Art src={artworkFor(e.game).hero} alt={e.game.title} />
                    </button>
                    <div className="journal-body">
                      <span className="eyebrow">
                        {new Date(e.updatedAt).toLocaleDateString("tr-TR", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </span>
                      <h2>{e.game.title}</h2>
                      <div className="review-meta">
                        <span>
                          <Star size={16} />
                          {e.rating ?? "—"} / 10
                        </span>
                        <span>{statusLabels[e.status]}</span>
                      </div>
                      {e.spoiler && !journalSpoilers.includes(e.game.id) ? (
                        <button
                          className="spoiler-button glass"
                          onClick={() =>
                            setJournalSpoilers([...journalSpoilers, e.game.id])
                          }
                        >
                          Spoiler içeriyor · İncelemeyi göster
                        </button>
                      ) : (
                        <p className="review-text">{e.review}</p>
                      )}
                      <button
                        className="text-button"
                        onClick={() => openGame(e.game)}
                      >
                        İncelemeyi düzenle <ArrowUpRight size={15} />
                      </button>
                    </div>
                  </article>
                ))}
            </div>
            {allEntries(library).every((e) => !e.review.trim()) && (
              <div className="empty-state">
                <BookOpen size={40} />
                <h3>İlk sayfa seni bekliyor.</h3>
                <p>Bir oyunu aç, Deneyimim sekmesinde kendi incelemeni yaz.</p>
              </div>
            )}
          </>
        )}
        <footer className="footer">
          <span className="footer-brand">Ludex</span>
          <span>Keşfet. Biriktir. İz bırak.</span>
          <button
            className="storage-status"
            onClick={() =>
              mode === "cloud" ? store.sync() : setSettings(true)
            }
            disabled={store.saving}
          >
            {mode === "cloud" ? (
              <Cloud size={13} />
            ) : (
              <span className="status-dot" />
            )}
            {mode === "demo"
              ? "Örnek koleksiyon"
              : mode === "cloud"
                ? store.saving
                  ? "Kaydediliyor…"
                  : store.dirty
                    ? store.syncState === "conflict"
                      ? "Kayıt çatışması"
                      : store.syncState === "offline"
                        ? "Çevrimdışı · taslak var"
                        : store.syncState === "failed"
                          ? "Kayıt başarısız · tekrar dene"
                          : "Kaydedilmemiş değişiklikler"
                    : "Buluta kaydedildi"
                : "Bu cihazda kayıtlı"}
          </button>
        </footer>
      </main>
      {renderDock(page, "bottom-nav", "Mobil gezinme")}
      {detail && (
        <GameDetail
          key={detail.id}
          game={detail}
          motion={appearance.motion}
          suggestion={accent}
          entry={
            entries.get(detail.id) ??
            library.archivedEntries.find((e) => e.game.id === detail.id)
          }
          cloud={mode === "cloud"}
          syncState={store.syncState}
          library={library}
          footerNav={renderDock(
            "collection",
            "detail-dock",
            "Oyun ayrıntısı gezinme",
            closeGame,
          )}
          archived={
            !entries.has(detail.id) &&
            library.archivedEntries.some((e) => e.game.id === detail.id)
          }
          onClose={closeGame}
          onSave={(e) => {
            if (!store.update(upsertEntry(library, e))) return false;
            setToast(
              mode === "cloud"
                ? "Değişiklik yerelde hazır. Bulut kaydı bekleniyor."
                : "Oyun kaydedildi.",
            );
            return true;
          }}
          onRemove={() => {
            if (!store.update(removeEntry(library, detail.id))) return;
            closeGame();
            setToast("Oyun koleksiyonundan kaldırıldı.");
          }}
        />
      )}
      {settings && (
        <Settings
          appearance={appearance}
          onAppearance={changeAppearance}
          onClose={() => setSettings(false)}
          store={store}
        />
      )}
      {searchOpen && (
        <Dialog title="Oyun ara" onClose={() => setSearchOpen(false)} wide>
          <div className="search-modal">
            <div className="search-field">
              <Search size={23} />
              <input
                ref={searchInput}
                autoFocus
                value={query}
                maxLength={80}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSearchPage(0);
                }}
                placeholder="Hangi dünyayı arıyorsun?"
                aria-label="Oyun adı"
              />
              <kbd>ESC</kbd>
            </div>
            <div className="button-row">
              <button
                className={`chip ${searchMode === "live" ? "selected" : ""}`}
                onClick={() => {
                  setSearchMode("live");
                  setSearchPage(0);
                  setSearchState("loading");
                }}
              >
                Canlı IGDB
              </button>
              {!liveOnly && (
                <button
                  className={`chip ${searchMode === "demo" ? "selected" : ""}`}
                  onClick={() => {
                    setSearchMode("demo");
                    setSearchPage(0);
                    setSearchState("loading");
                  }}
                >
                  Örnek katalog
                </button>
              )}
            </div>
            <div className="search-meta">
              <span>
                {query ? "Arama sonuçları" : "Keşfetmeye buradan başla"}
              </span>
              <span>
                {searchMode === "live"
                  ? "IGDB kataloğu"
                  : "Örnek katalog • 12 oyun"}
              </span>
            </div>
            {searchMode === "demo" && (
              <p className="muted small search-notice">
                Tüm oyun kataloğu hesap ve IGDB bağlantısı tamamlandığında
                açılır.
              </p>
            )}
            {searchState === "loading" && (
              <p className="loading" role="status">
                <LoaderCircle className="spin" size={18} /> Oyunlar aranıyor…
              </p>
            )}
            {searchState === "error" ? (
              <p className="error-banner" role="alert">
                {searchError}
              </p>
            ) : (
              <div className="search-results">
                {found.map((g) => (
                  <button
                    key={g.id}
                    className="search-result"
                    onClick={() => openGame(g)}
                  >
                    <Art src={g.cover} alt="" />
                    <div>
                      <h3>{g.title}</h3>
                      <p>
                        {g.year} · {g.genre}
                      </p>
                    </div>
                    {entries.has(g.id) ? (
                      <Check size={18} />
                    ) : (
                      <ArrowUpRight size={18} />
                    )}
                  </button>
                ))}
              </div>
            )}
            {searchMode === "live" &&
              searchState === "done" &&
              (searchPage > 0 || hasMore) && (
                <div className="button-row">
                  <button
                    className="button glass"
                    disabled={searchPage === 0}
                    onClick={() => setSearchPage((p) => p - 1)}
                  >
                    Önceki
                  </button>
                  <span>Sayfa {searchPage + 1}</span>
                  <button
                    className="button glass"
                    disabled={!hasMore}
                    onClick={() => setSearchPage((p) => p + 1)}
                  >
                    Sonraki
                  </button>
                </div>
              )}
            {searchState === "done" && !found.length && (
              <div className="empty-state">
                <Search />
                <h3>Bu isimle oyun bulunamadı.</h3>
                <p>Daha kısa bir isimle tekrar dene.</p>
              </div>
            )}
          </div>
        </Dialog>
      )}
      {toast && (
        <div className="toast glass" role="status">
          <Check size={17} />
          {toast}
        </div>
      )}
      {store.error && !settings && (
        <div className="error-toast" role="alert">
          <span>{store.error}</span>
          <button onClick={() => store.setError("")} aria-label="Uyarıyı kapat">
            <X size={17} />
          </button>
        </div>
      )}
    </div>
  );
}
