"use client";
import { MomentPicker, type Moment } from "./post-art";
import { activityFrom, type Me } from "@/lib/community";
import { useCommunity } from "./use-community";
import CoverArt from "./cover-art";
import { BrandImage } from "./brand-image";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowDownWideNarrow,
  ArrowRight,
  Users,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Gamepad2,
  Grid2X2,
  Layers3,
  LoaderCircle,
  Palette,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  X,
  ArrowUpRight,
  Box,
  UserRound,
  Bookmark,
  Play,
  House,
} from "lucide-react";
import { preferCatalog } from "@/lib/catalog-data";
import { catalog } from "@/lib/catalog";
import {
  Entry,
  Game,
  allEntries,
  displayGame,
  newEntry,
  removeEntry,
  upsertEntry,
} from "@/lib/model";
import type { Feed } from "@/lib/discover/engine";
import {
  tasteProfile,
  coldStart,
  seedOf,
  personalShelves,
  type Pools,
  type PersonalShelf,
} from "@/lib/discover/recommend";
import {
  homePlan,
  homeOrder,
  composeHome,
  type HomeShelf,
} from "@/lib/discover/home";
import { useSpotlight, Wordmark } from "./spotlight";
import { useLibrary } from "./use-library";
import { useUiSound } from "./use-ui-sound";
import { playUiSound } from "@/lib/ui-sound";
import QuickAdd from "./quick-add";
import {
  useSubview,
  ShelfPage,
  CatalogBrowser,
  PersonalPage,
  ShelfLibrary,
  EventFeature,
  type Subview,
} from "./discovery-view";
import GameDetail from "./game-detail";
import Collection from "./collection";
import Settings, { Appearance } from "./settings";
import Podium from "./podium";
import Community from "./community";
import { useUnread } from "./use-community";
import Dialog from "./dialog";
import { FluidNav } from "./optical/fluid-nav";

import CrossfadeScene from "./optical/crossfade-scene";
import { useGlassLight } from "./optical/glass-light";
type Page = "discover" | "collection" | "podium" | "journal" | "ranking";
const previewHero = catalog.find((g) => g.id === "demo-valhalla") ?? catalog[0];
const navigation = [
  { id: "discover", label: "Keşfet", icon: House },
  { id: "collection", label: "Koleksiyonum", icon: Layers3 },
  { id: "journal", label: "Topluluk", icon: Users },
  { id: "podium", label: "Podyum", icon: Trophy },
] as const;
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
// A date as precise as the record: a day, a quarter, a year, or none.
function releaseText(game: Game) {
  if (game.releaseDate)
    return new Date(game.releaseDate).toLocaleDateString("tr-TR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  const month = /^(\d{4})-(\d{2})$/.exec(game.releaseLabel ?? "");
  if (month)
    return new Date(Date.UTC(+month[1], +month[2] - 1)).toLocaleDateString(
      "tr-TR",
      { month: "long", year: "numeric", timeZone: "UTC" },
    );
  return (
    game.releaseLabel ?? (game.year ? String(game.year) : "Tarih belirsiz")
  );
}
function Cover({
  game,
  entry,
  onOpen,
  onAdd,
  date = false,
  rank,
  note,
}: {
  date?: boolean;
  rank?: number;
  // A short, truthful reason ("Ori gibi") shown instead of a date.
  note?: string;
  game: Game;
  entry?: Entry;
  onOpen: (g: Game) => void;

  onAdd: (g: Game) => void;
}) {
  return (
    <article className="game-card">
      <button
        className="cover-button"
        onClick={() => onOpen(game)}
        aria-label={`${game.title} ayrıntıları`}
      >
        <CoverArt
          large
          src={displayGame(game, entry).cover}
          fallback={game.cover}
          alt={game.title}
        />
      </button>
      <div className="card-caption">
        <div>
          <h3>
            {rank && <span className="card-rank">{rank}</span>}
            {game.title}
          </h3>
          {note ? <p>{note}</p> : date && <p>{releaseText(game)}</p>}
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
  onMore,
  eyebrow,
  note,
}: {
  eyebrow?: string;
  // The measure behind an editorial shelf, said in one line.
  note?: string;
  title: string;
  children: React.ReactNode;
  motion: boolean;
  onMore?: () => void;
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
        <div>
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
          {note && <p className="rail-note">{note}</p>}
        </div>
        <div className="rail-controls">
          {onMore && (
            <button className="text-button" onClick={onMore}>
              Tümünü gör
              <ArrowRight size={16} />
            </button>
          )}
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
// "Sana özel" leads; the other personal shelves are one tap away.
function PersonalShelves({
  shelves,
  card,
  motion,
  open,
}: {
  shelves: PersonalShelf[];
  card: (g: Game, dated?: boolean, note?: string) => React.ReactNode;
  motion: boolean;
  open: (s: Subview) => void;
}) {
  const lead = shelves[0];
  if (!lead) return null;
  return (
    <>
      <Rail
        title={lead.title}
        motion={motion}
        onMore={() =>
          open({ kind: "personal", id: lead.id, title: lead.title })
        }
      >
        {lead.picks.slice(0, 16).map((x) => card(x.game, false, x.reason))}
      </Rail>
      {shelves.length > 1 && (
        <nav className="catalog-entries" aria-label="Kişisel raflar">
          {shelves.slice(1).map((s) => (
            <button
              key={s.id}
              className="chip"
              onClick={() =>
                open({ kind: "personal", id: s.id, title: s.title })
              }
            >
              {s.title}
            </button>
          ))}
        </nav>
      )}
    </>
  );
}
// Ways into the full catalogue without typing. Filters are IGDB IDs.
const catalogEntries: [string, Subview & { kind: "catalog" }][] = [
  ["Tüm katalog", { kind: "catalog" }],
  ["PC", { kind: "catalog", filter: { platforms: [6] }, title: "PC oyunları" }],
  [
    "PlayStation 5",
    {
      kind: "catalog",
      filter: { platforms: [167] },
      title: "PlayStation 5 oyunları",
    },
  ],
  [
    "Xbox Series X|S",
    {
      kind: "catalog",
      filter: { platforms: [169] },
      title: "Xbox Series X|S oyunları",
    },
  ],
  [
    "Nintendo Switch",
    {
      kind: "catalog",
      filter: { platforms: [130] },
      title: "Nintendo Switch oyunları",
    },
  ],
  [
    "2000'ler",
    {
      kind: "catalog",
      filter: { from: 2000, to: 2009 },
      title: "2000'lerin oyunları",
    },
  ],
  [
    "1990'lar",
    {
      kind: "catalog",
      filter: { from: 1990, to: 1999 },
      title: "1990'ların oyunları",
    },
  ],
  [
    "5 saatten kısa",
    {
      kind: "catalog",
      filter: { length: "short" },
      title: "5 saatten kısa oyunlar",
    },
  ],
  [
    "Türkçe altyazılı",
    {
      kind: "catalog",
      filter: { turkish: "subtitles" },
      title: "Türkçe altyazılı oyunlar",
    },
  ],
];
function CatalogEntry({ open }: { open: (s: Subview) => void }) {
  return (
    <section className="catalog-entry" aria-labelledby="catalog-entry-title">
      <div className="section-heading">
        <h2 id="catalog-entry-title">Kataloğu keşfet</h2>
        <button
          className="text-button"
          onClick={() => open({ kind: "catalog" })}
        >
          Tüm filtreler
          <ArrowRight size={16} />
        </button>
      </div>
      <div className="catalog-entries">
        <button className="chip" onClick={() => open({ kind: "library" })}>
          Tüm raflar
        </button>
        {catalogEntries.map(([label, view]) => (
          <button key={label} className="chip" onClick={() => open(view)}>
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
/** The open game rides on the page's own address, so a page's inner
 *  place (a Topluluk profile, say) survives opening and closing it. */
function withGame(page: string, id: string | null) {
  const q = new URLSearchParams(location.search);
  if (q.get("view") !== page) for (const k of [...q.keys()]) q.delete(k);
  q.set("view", page);
  if (id) q.set("game", id);
  else q.delete("game");
  return "?" + q.toString();
}

export default function Ludex({ liveOnly = false }: { liveOnly?: boolean }) {
  const store = useLibrary(liveOnly);
  const [sound, setSound] = useUiSound();
  const { library, mode } = store;
  // Unread Topluluk notices for the dock; Topluluk itself clears them.
  const notices = useUnread(store.identity, store.ready && mode === "cloud");
  const socialApi = useCommunity(store.identity);
  const [share, setShare] = useState(false),
    [moments, promptArt] = useState<Moment[]>([]);
  useEffect(() => {
    let active = true;
    setShare(false);
    if (mode === "cloud")
      socialApi<{ me: Me }>("me")
        .then((r) => {
          if (active) setShare(!!r.me?.shareActivity);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [mode, socialApi]);
  function saveMoment(next: typeof library) {
    if (!store.update(next)) return false;
    if (mode === "cloud" && share) {
      const batch: Moment[] = [];
      for (const e of activityFrom(library, next, 6, true)) {
        if (e.kind === "bulk") continue;
        const entry = [...next.entries, ...next.archivedEntries].find(
          (x) => x.game.id === e.game.id,
        );
        if (entry) batch.push({ entry, kind: e.kind });
      }
      if (batch.length) {
        store.waitForImage();
        promptArt(batch);
      }
    }
    return true;
  }
  const live = mode === "cloud" || (liveOnly && !!store.identity);
  const [page, setPage] = useState<Page>("discover"),
    [selectedHero, setHero] = useState(previewHero),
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
    [quick, setQuick] = useState<Entry | null>(null),
    [toast, setToast] = useState(""),
    [feed, setFeed] = useState<HomeShelf[]>(),
    [refresh, setRefresh] = useState(0),
    [liveError, setLiveError] = useState(""),
    [liveLoading, setLiveLoading] = useState(false);
  const [filter, setFilter] = useState("all"),
    [detailTab, setDetailTab] = useState<"overview" | "journal" | "ownership">(
      "overview",
    );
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
      if (view === "ranking" || navigation.some((n) => n.id === view))
        setPage(view);
      else setPage("discover");
      const g = liveOnly
        ? undefined
        : catalog.find((g) => g.id === params.get("game"));
      setDetailTab("overview");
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
    if (store.error) playUiSound("error");
  }, [store.error]);
  // The success sound follows the result, not the message. A save on this
  // device is final once storage accepts it; a cloud save only once the
  // server has verified the new version. A draft waiting for the cloud,
  // a removal or a preference fallback stays silent.
  const awaitingCloud = useRef(false);
  function settled() {
    if (mode === "cloud") awaitingCloud.current = true;
    else playUiSound("confirm");
  }
  useEffect(() => {
    if (!awaitingCloud.current) return;
    if (store.syncState === "saved") {
      awaitingCloud.current = false;
      playUiSound("confirm");
    } else if (
      store.syncState === "failed" ||
      store.syncState === "conflict" ||
      store.syncState === "offline"
    )
      // A save that resumes later, without the person's action, reports in
      // the status line instead of ringing out of context.
      awaitingCloud.current = false;
  }, [store.syncState]);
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
          `/api/games?q=${encodeURIComponent(query)}&mode=${searchMode}&page=${searchPage}${query.trim() ? "" : "&browse=1"}`,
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
      // Two batches in priority order: what opens the page, then the rest.
      const plan = homePlan();
      const batch = async (slots: typeof plan.first) => {
        const r = await fetch(
          "/api/discover?shelves=" + slots.map((x) => x.id).join(","),
          { signal, cache: "no-store" },
        );
        const b = (await r.json()) as Feed & { error?: string };
        if (!r.ok) throw new Error(b.error || "Keşfet yüklenemedi.");
        if (b.version !== 2 || !Array.isArray(b.shelves))
          throw new Error("Keşfet akışı alınamadı.");
        return b.shelves.map((v) => ({
          ...v,
          eyebrow: slots.find((x) => x.id === v.id)?.eyebrow,
        }));
      };
      try {
        const head = await batch(plan.first);
        if (signal.aborted) return;
        setFeed((old) => [
          ...head,
          ...(old ?? []).filter((v) => !head.some((h) => h.id === v.id)),
        ]);
        setLiveError("");
        const tail = await batch(plan.second).catch(() => []);
        if (!signal.aborted && tail.length)
          setFeed((old) => [
            ...(old ?? []).filter((v) => !tail.some((t) => t.id === v.id)),
            ...tail,
          ]);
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
  const subview = useSubview();
  const card = (g: Game, dated?: boolean, note?: string) => (
    <Cover
      key={g.id}
      game={g}
      entry={entries.get(g.id)}
      onOpen={openGame}
      onAdd={add}
      date={dated}
      note={note}
    />
  );
  const features = useMemo(() => {
    if (!live)
      return [previewHero, catalog[1], catalog[0], catalog[2], catalog[8]];
    if (!feed) return [];
    const pool = (id: string) => feed.find((v) => v.id === id)?.games ?? [];
    const [trending, recent, upcoming] = [
      pool("trending"),
      pool("recent"),
      pool("anticipated"),
    ];
    const top: Game[] = [];
    const take = (games: Game[]) => {
      const g = games.find(
        (x) => x.hero && !top.some((other) => other.id === x.id),
      );
      if (g) top.push(g);
    };
    // A data-backed editorial pick may lead too, when it carries artwork.
    const editorial =
      feed.find((v) => v.eyebrow && v.variant === "feature")?.games ?? [];
    for (const pool of [trending, trending, recent, editorial, upcoming])
      take(pool);
    for (const g of [...trending, ...recent, ...upcoming]) {
      if (top.length >= 5) break;
      take([g]);
    }
    return top;
  }, [live, feed]);
  const detailPool = useMemo(
    () => (live ? (feed?.flatMap((row) => row.games) ?? []) : catalog),
    [live, feed],
  );
  const gesture = useRef<[number, number] | null>(null);
  const hero =
    features.find((g) => g.id === selectedHero.id) ?? features[0] ?? catalog[0];
  const entries = useMemo(
    () => new Map(library.entries.map((e) => [e.game.id, e])),
    [library.entries],
  );
  // Personal discovery: the profile is built here, in the browser. Only
  // catalogue IDs and genre/theme names go to the server (seedOf).
  const profile = useMemo(
    () => (live ? tasteProfile(library) : null),
    [live, library],
  );
  const seedKey = useMemo(
    () =>
      profile && !coldStart(profile) ? JSON.stringify(seedOf(profile)) : "",
    [profile],
  );
  const [pools, setPools] = useState<Pools>();
  useEffect(() => {
    if (!seedKey) return setPools(undefined);
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await fetch("/api/discover/personal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: seedKey,
          signal: ctrl.signal,
          cache: "no-store",
        });
        const b = await r.json();
        if (r.ok && !ctrl.signal.aborted) setPools(b.pools);
      } catch {
        // Personal shelves stay hidden; the public feed is unaffected.
      }
    }, 800);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [seedKey]);
  const personal = useMemo(
    () => (profile && pools ? personalShelves(profile, pools) : []),
    [profile, pools],
  );
  const shelves = useMemo(() => {
    if (!feed) return [];
    const owned = new Set(
      allEntries(library).flatMap((e) => [e.game.id, e.game.igdbId]),
    );
    const slot = (v: HomeShelf) =>
      homeOrder.indexOf(
        v.eyebrow === "Haftanın seçkisi"
          ? "@weekly"
          : v.eyebrow === "Dönem seçkisi"
            ? "@era"
            : v.id,
      );
    const sorted = [...feed].sort((a, b) => slot(a) - slot(b));
    return composeHome(sorted, (g) => owned.has(g.id) || owned.has(g.igdbId));
  }, [feed, library]);
  useEffect(() => {
    if (!live) return;
    const id = new URLSearchParams(location.search).get("game");
    if (!id) return;
    const game = allEntries(library).find((e) => e.game.id === id)?.game;
    if (game)
      setDetail((current) => (current?.id === game.id ? current : game));
  }, [live, library]);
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
  function navigate(next: Page) {
    setPage(next);
    subview.reset();
    setFilter("all");
    setSearchOpen(false);
    if (next !== page) history.pushState({}, "", `?view=${next}`);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  const openGame = useCallback(
    (game: Game, tab: "overview" | "ownership" | "journal" = "overview") => {
      const same = allEntries(library).find(
        (e) =>
          e.game.id === game.id ||
          (game.igdbId && e.game.igdbId === game.igdbId),
      );
      if (same) game = preferCatalog(same.game, game);
      setDetailTab(tab);
      setDetail(game);

      setSearchOpen(false);
      history.replaceState(history.state, "", withGame(page, game.id));
    },
    [library, page],
  );
  function closeGame() {
    setDetail(null);
    history.replaceState(history.state, "", withGame(page, null));
  }
  function add(game: Game) {
    const previous = allEntries(library).find(
      (e) =>
        e.game.id === game.id || (game.igdbId && e.game.igdbId === game.igdbId),
    );
    if (previous && entries.has(previous.game.id)) {
      openGame(game, "ownership");
      return;
    }
    setQuick(
      previous
        ? { ...previous, game: preferCatalog(previous.game, game) }
        : newEntry(game),
    );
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
    return (
      <FluidNav
        className={className}
        label={label}
        active={active}
        motion={appearance.motion}
        opaque={appearance.opaque}
      >
        {navigation.map(({ id, label: tabLabel, icon: Icon }) => (
          <button
            key={id}
            aria-label={tabLabel}
            aria-current={id === active ? "page" : undefined}
            onClick={() => {
              close();
              navigate(id);
            }}
          >
            <Icon size={21} />
            {id === "journal" && notices.unread > 0 && (
              <span className="nav-notice" aria-hidden />
            )}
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
  const navPage = page === "ranking" ? "collection" : page;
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
  const subject = detail ?? hero;
  const shownAmbient = subject ? sceneFor(subject) : undefined;
  const headline =
    feed?.find((v) => v.games.some((g) => g.id === hero.id))?.title ??
    "Gündemde";
  function selectHero(game: Game) {
    setHero(game);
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
          <h1 className="brand">Ludex</h1>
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
          "--accent": subject?.color,
        } as React.CSSProperties
      }
    >
      <a className="skip-link" href="#main">
        İçeriğe geç
      </a>

      <div className="ambient-base" />
      {appearance.background === "dynamic" &&
        page === "discover" &&
        shownAmbient && (
          <CrossfadeScene
            src={shownAmbient.hero || shownAmbient.cover}
            fallback={subject?.hero}
            cover={shownAmbient.cover}
            className="ambient-art"
            motion={appearance.motion}
          />
        )}
      <div className="ambient-shade" />
      <header className="topbar">
        <button
          className="brand"
          onClick={() => navigate("discover")}
          aria-label="Ludex ana sayfa"
        >
          Ludex
        </button>
        <FluidNav
          className="main-nav"
          label="Ana gezinme"
          active={navPage}
          motion={appearance.motion}
          opaque={appearance.opaque}
        >
          {navigation.map(({ id, label }) => (
            <button
              key={id}
              className={navPage === id ? "active" : ""}
              onClick={() => navigate(id)}
              aria-current={navPage === id ? "page" : undefined}
              aria-label={label}
            >
              {label}
              {id === "journal" && notices.unread > 0 && (
                <span className="nav-notice" aria-hidden />
              )}
            </button>
          ))}
        </FluidNav>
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
            {store.account?.[0]?.toUpperCase() || <UserRound size={18} />}
            <span />
          </button>
        </div>
      </header>
      <main
        id="main"
        className={`main-content ${page !== "discover" ? "inner-page" : ""}`}
      >
        {page === "discover" && subview.sub && (
          <div className="discovery-body subview-body">
            {subview.sub.kind === "personal" ? (
              <PersonalPage
                key={subview.sub.id}
                shelf={personal.find(
                  (x) =>
                    subview.sub?.kind === "personal" && x.id === subview.sub.id,
                )}
                title={subview.sub.title}
                card={card}
                onBack={subview.back}
              />
            ) : subview.sub.kind === "shelf" ? (
              <ShelfPage
                id={subview.sub.id}
                title={subview.sub.title}
                card={card}
                onBack={subview.back}
                hide={(g) => entries.has(g.id)}
              />
            ) : subview.sub.kind === "library" ? (
              <ShelfLibrary open={subview.open} onBack={subview.back} />
            ) : (
              <CatalogBrowser
                key={JSON.stringify(subview.sub.filter ?? {})}
                initial={subview.sub.filter}
                title={subview.sub.title}
                card={card}
                onBack={subview.back}
              />
            )}
          </div>
        )}
        {page === "discover" && !subview.sub && (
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
                  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.6) {
                    playUiSound("move", { pan: dx < 0 ? 0.12 : -0.12 });
                    selectHero(
                      features[
                        (features.indexOf(hero) +
                          (dx < 0 ? 1 : -1) +
                          features.length) %
                          features.length
                      ],
                    );
                  }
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
                    {live ? headline : "Örnek katalog"}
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
                      <b className="catalog-rating" title="Oyuncu puanı">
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
                      <Play size={15} fill="currentColor" /> Oyunu keşfet
                    </button>
                    <button
                      className="icon-button hero-save"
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
                  <span className="eyebrow">CANLI KATALOG</span>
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
                        className="continue-card"
                        key={e.game.id}
                        onClick={() => openGame(e.game)}
                      >
                        <Art
                          src={e.artwork?.landscape ?? artworkFor(e.game).hero}
                          alt=""
                        />
                        <div>
                          {artworkFor(e.game).logo ? (
                            <BrandImage
                              className="continue-logo"
                              src={artworkFor(e.game).logo!}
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
                            <p>{e.hours} saat</p>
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
                  {feed && !shelves.some((v) => v.id === "trending") && (
                    <p role="status">Gündem verisi şu an alınamıyor.</p>
                  )}
                  {shelves.some((v) => v.state === "stale") && (
                    <p role="status">
                      Bazı raflar güncellenemedi; son kaydedilen listeler
                      gösteriliyor.
                    </p>
                  )}
                  {!shelves.some((v) => v.id === "trending") && (
                    <CatalogEntry open={subview.open} />
                  )}
                  {shelves.map((v) => (
                    <Fragment key={v.id}>
                      {v.variant === "event" && v.events?.length ? (
                        <section className="live-rail" aria-label={v.title}>
                          <div className="section-heading">
                            <h2>{v.title}</h2>
                            <button
                              className="text-button"
                              onClick={() =>
                                subview.open({
                                  kind: "shelf",
                                  id: v.id,
                                  title: v.title,
                                })
                              }
                            >
                              Tümünü gör
                              <ArrowRight size={16} />
                            </button>
                          </div>
                          <EventFeature event={v.events[0]} card={card} />
                        </section>
                      ) : (
                        <Rail
                          title={v.title}
                          eyebrow={v.eyebrow}
                          note={v.eyebrow ? v.description : undefined}
                          motion={appearance.motion}
                          onMore={() =>
                            subview.open({
                              kind: "shelf",
                              id: v.id,
                              title: v.title,
                            })
                          }
                        >
                          {v.games.slice(0, 16).map((g, i) => (
                            <Cover
                              key={g.id}
                              game={g}
                              entry={entries.get(g.id)}
                              onOpen={openGame}
                              onAdd={add}
                              date={v.dated}
                              rank={v.variant === "ranked" ? i + 1 : undefined}
                            />
                          ))}
                        </Rail>
                      )}
                      {v.id === "trending" && (
                        <>
                          <PersonalShelves
                            shelves={personal}
                            card={card}
                            motion={appearance.motion}
                            open={subview.open}
                          />
                          <CatalogEntry open={subview.open} />
                        </>
                      )}
                    </Fragment>
                  ))}
                </>
              )}
              {!live && (
                <>
                  <section>
                    <SectionTitle
                      title="Öne çıkanlar"
                      action="Tüm oyunlar"
                      onAction={() => {
                        setQuery("");
                        setSearchOpen(true);
                      }}
                    />
                    <div className="shelf-toolbar">
                      <div className="mood-chips">
                        {[
                          ["all", "Örnek seçki"],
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
                            onAdd={add}
                          />
                        ))}
                    </div>
                  </section>
                </>
              )}
            </div>
          </>
        )}
        {page === "collection" && (
          <Collection
            library={library}
            open={openGame}
            add={() => setSearchOpen(true)}
            rank={() => navigate("ranking")}
          />
        )}
        {page === "ranking" && (
          <button
            className="vault-tool vault-back"
            onClick={() => navigate("collection")}
          >
            <ChevronLeft size={18} />
            Koleksiyonum
          </button>
        )}
        {(page === "podium" || page === "ranking") && (
          <Podium
            key={page}
            library={library}
            onChange={saveMoment}
            onOpen={openGame}
            rankingOnly={page === "ranking"}
            waitingForCloud={mode === "cloud" && store.dirty}
            renderDock={(close) =>
              renderDock("podium", "detail-dock", "Tören gezinme", close)
            }
          />
        )}
        {page === "journal" && (
          <Community
            onShare={setShare}
            navigate={navigate}
            unread={notices.unread}
            onUnread={notices.setUnread}
            key={store.identity}
            identity={store.identity}
            signedIn={mode === "cloud"}
            checked={store.ready}
            library={library}
            open={openGame}
            find={() => setSearchOpen(true)}
            signIn={() => setSettings(true)}
          />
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
      {renderDock(navPage, "bottom-nav", "Mobil gezinme")}
      {detail && (
        <GameDetail
          key={detail.id}
          initialTab={detailTab}
          writing={page === "journal" && detailTab === "journal"}
          game={detail}
          pool={detailPool}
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
            navPage,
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
            if (!saveMoment(upsertEntry(library, e))) return false;
            settled();
            setToast(
              mode === "cloud"
                ? "Değişiklik yerelde hazır. Bulut kaydı bekleniyor."
                : "Oyun kaydedildi.",
            );
            return true;
          }}
          onRemove={(id) => {
            if (!store.update(removeEntry(library, id))) return;
            if (id === detail.id) closeGame();
            setToast("Oyun koleksiyonundan kaldırıldı.");
          }}
        />
      )}
      {quick && (
        <QuickAdd
          entry={quick}
          cloud={live}
          onClose={() => setQuick(null)}
          onConfirm={(e) => {
            if (entries.has(e.game.id) || !saveMoment(upsertEntry(library, e)))
              return false;
            settled();
            setSearchOpen(false);
            setToast(
              live
                ? "Yerel taslak · Bulut kaydı bekleniyor"
                : e.game.title + " koleksiyonuna eklendi.",
            );
            return true;
          }}
        />
      )}
      {!!moments.length && (
        <MomentPicker
          moments={moments}
          finish={(images) => {
            promptArt([]);
            store.selectImages(images);
          }}
        />
      )}
      {settings && (
        <Settings
          appearance={appearance}
          onAppearance={changeAppearance}
          sound={sound}
          onSound={setSound}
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
            {!liveOnly && (
              <div className="button-row">
                <button
                  className={`chip ${searchMode === "live" ? "selected" : ""}`}
                  onClick={() => {
                    setSearchMode("live");
                    setSearchPage(0);
                    setSearchState("loading");
                  }}
                >
                  Oyun kataloğu
                </button>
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
              </div>
            )}
            <div className="search-meta">
              <span>
                {query ? "Arama sonuçları" : "Keşfetmeye buradan başla"}
              </span>
              <span>
                {searchMode === "live"
                  ? "Tüm oyunlar"
                  : "Örnek katalog • 12 oyun"}
              </span>
            </div>
            {searchMode === "demo" && (
              <p className="muted small search-notice">
                Tüm oyunlarda arama yapmak için giriş yap.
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
                  <div className="search-line" key={g.id}>
                    <button
                      className="search-result"
                      onClick={() => openGame(g)}
                    >
                      <CoverArt src={g.cover} />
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
                    {!entries.has(g.id) && (
                      <button
                        className="quick-add"
                        aria-label={g.title + " ekle"}
                        onClick={() => add(g)}
                      >
                        <Plus size={18} />
                      </button>
                    )}
                  </div>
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
