"use client";
// Keşfet's second layer: a shelf's full continuation ("Tümünü gör") and the
// filterable catalogue. Both are sub-screens of Keşfet, not new tabs, and
// both page through the same server logic that built the shelf.
import { BrandImage } from "./brand-image";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, RotateCcw, SlidersHorizontal } from "lucide-react";
import type { Game } from "@/lib/model";
import type { ShelfView, CatalogPage, EventView } from "@/lib/discover/engine";
import { shelves as registry, type Shelf } from "@/lib/discover/shelves";
import type { Taxonomy } from "@/lib/discover/taxonomy";
import type { PersonalShelf } from "@/lib/discover/recommend";
import { writeFilter, type Filter } from "@/lib/discover/query";

export type Subview =
  | { kind: "shelf"; id: string; title: string }
  | { kind: "personal"; id: string; title: string }
  | { kind: "library" }
  | { kind: "catalog"; filter?: Partial<Filter>; title?: string };

// Browser history owns the sub-screen, so Back works and the home feed
// returns to where it was left.
export function useSubview() {
  const [sub, setSub] = useState<Subview | null>(null);
  const scroll = useRef(0);
  const restoring = useRef(false);
  useEffect(() => {
    const restore = (e: PopStateEvent) => {
      const next = (e.state?.ludexSub as Subview | undefined) ?? null;
      restoring.current = !next;
      setSub(next);
    };
    addEventListener("popstate", restore);
    return () => removeEventListener("popstate", restore);
  }, []);
  // The feed is back in the document only after this commit; scroll then.
  useEffect(() => {
    if (sub || !restoring.current) return;
    restoring.current = false;
    const y = scroll.current;
    requestAnimationFrame(() =>
      window.scrollTo({ top: y, behavior: "instant" }),
    );
  }, [sub]);
  return {
    sub,
    open(next: Subview) {
      if (!sub) scroll.current = window.scrollY;
      history.pushState({ ...history.state, ludexSub: next }, "");
      setSub(next);
      window.scrollTo({ top: 0, behavior: "instant" });
    },
    back() {
      if (history.state?.ludexSub) history.back();
      else setSub(null);
    },
    // Leaving Keşfet by the main navigation drops the sub-screen.
    reset() {
      setSub(null);
    },
  };
}

type Card = (g: Game, dated?: boolean, note?: string) => React.ReactNode;

function useServerPages<T extends { games: Game[]; hasMore: boolean }>(
  url: (page: number) => string | null,
  read: (body: unknown) => T,
  key: string,
) {
  const [pages, setPages] = useState<T[]>([]);
  const [state, setState] = useState<"loading" | "done" | "error">("loading");
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setPages([]);
    setPage(0);
  }, [key]);
  useEffect(() => {
    const target = url(page);
    if (!target) return;
    const ctrl = new AbortController();
    setState("loading");
    fetch(target, { signal: ctrl.signal, cache: "no-store" })
      .then(async (r) => {
        const b = await r.json();
        if (!r.ok) throw new Error(b.error || "Oyunlar yüklenemedi.");
        if (ctrl.signal.aborted) return;
        const next = read(b);
        setPages((list) => [...list.slice(0, page), next]);
        setState("done");
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return;
        setError((e as Error).message);
        setState("error");
      });
    return () => ctrl.abort();
    // url and read are stable per key; page and retry drive reloads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, page, retry]);
  const seen = new Set<string>();
  const games = pages
    .flatMap((p) => p.games)
    .filter((g) => !seen.has(g.id) && !!seen.add(g.id));
  return {
    pages,
    games,
    state,
    error,
    more: state === "done" && !!pages.at(-1)?.hasMore,
    next: () => setPage((p) => p + 1),
    retry: () => setRetry((x) => x + 1),
  };
}

function Header({
  title,
  description,
  onBack,
}: {
  title: string;
  description?: string;
  onBack: () => void;
}) {
  return (
    <header className="subview-heading">
      <button
        className="button glass"
        onClick={onBack}
        aria-label="Keşfet'e dön"
      >
        <ArrowLeft size={18} /> Keşfet
      </button>
      <div>
        <h1 id="subview-title">{title}</h1>
        {description && <p>{description}</p>}
      </div>
    </header>
  );
}

function Results({
  games,
  card,
  dated,
  state,
  error,
  more,
  next,
  retry,
  empty,
}: {
  games: Game[];
  card: Card;
  dated?: boolean;
  state: "loading" | "done" | "error";
  error: string;
  more: boolean;
  next: () => void;
  retry: () => void;
  empty: string;
}) {
  return (
    <>
      {games.length > 0 && (
        <div className="discover-grid">{games.map((g) => card(g, dated))}</div>
      )}
      {state === "done" && !games.length && (
        <p className="subview-status" role="status">
          {empty}
        </p>
      )}
      {state === "loading" && (
        <p className="subview-status" role="status">
          Oyunlar yükleniyor…
        </p>
      )}
      {state === "error" && (
        <div className="subview-status" role="alert">
          <p>{error}</p>
          <button className="button glass" onClick={retry}>
            <RotateCcw size={16} /> Tekrar dene
          </button>
        </div>
      )}
      {more && (
        <button className="button glass subview-more" onClick={next}>
          Daha fazla göster
        </button>
      )}
    </>
  );
}

export function ShelfPage({
  id,
  title,
  card,
  onBack,
  hide,
}: {
  id: string;
  title: string;
  card: Card;
  onBack: () => void;
  hide?: (g: Game) => boolean;
}) {
  const p = useServerPages(
    (page) => `/api/discover?shelf=${encodeURIComponent(id)}&page=${page}`,
    (b) => (b as { shelf: ShelfView }).shelf,
    id,
  );
  const info = p.pages[0];
  const games =
    info?.unowned && hide ? p.games.filter((g) => !hide(g)) : p.games;
  return (
    <section className="subview" aria-labelledby="subview-title">
      <Header
        title={info?.title ?? title}
        description={info?.description}
        onBack={onBack}
      />
      {info?.state === "stale" && (
        <p className="subview-status" role="status">
          Güncellenemedi. Son kaydedilen liste gösteriliyor.
        </p>
      )}
      {info?.events?.map((e) => (
        <EventFeature key={e.id} event={e} card={card} />
      ))}
      <Results
        {...p}
        games={info?.events ? [] : games}
        card={card}
        dated={info?.dated}
        empty="Bu rafta şu an gösterilecek oyun yok."
      />
    </section>
  );
}

const platforms: [number, string][] = [
  [6, "PC"],
  [167, "PlayStation 5"],
  [48, "PlayStation 4"],
  [169, "Xbox Series X|S"],
  [49, "Xbox One"],
  [130, "Nintendo Switch"],
  [508, "Nintendo Switch 2"],
  [9, "PlayStation 3"],
  [12, "Xbox 360"],
  [8, "PlayStation 2"],
  [11, "Xbox"],
  [5, "Wii"],
  [41, "Wii U"],
  [37, "Nintendo 3DS"],
  [14, "Mac"],
  [3, "Linux"],
  [39, "iOS"],
  [34, "Android"],
];
const periods: [string, string, number, number][] = [
  ["2020", "2020'ler", 2020, 2029],
  ["2010", "2010'lar", 2010, 2019],
  ["2000", "2000'ler", 2000, 2009],
  ["1990", "1990'lar", 1990, 1999],
  ["1980", "1980'ler", 1980, 1989],
];
const sortLabels: Record<Filter["sort"], string> = {
  popular: "Popüler",
  newest: "En yeni",
  oldest: "En eski",
  players: "Oyuncu puanı",
  critics: "Eleştirmen puanı",
  alpha: "A–Z",
  anticipated: "En çok beklenen",
  shortest: "En kısa",
};
const lengthLabels = {
  short: "5 saatten kısa",
  medium: "5–10 saat",
  weekend: "10–20 saat",
  long: "20–50 saat",
  epic: "50 saatten uzun",
};

export function CatalogBrowser({
  initial,
  title,
  card,
  onBack,
}: {
  initial?: Partial<Filter>;
  title?: string;
  card: Card;
  onBack: () => void;
}) {
  const [f, setF] = useState<Partial<Filter>>(initial ?? {});
  const [taxonomy, setTaxonomy] = useState<Taxonomy>();
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/catalog?taxonomy=1", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => b && setTaxonomy(b.taxonomy))
      .catch(() => {});
    return () => ctrl.abort();
  }, []);
  const query = writeFilter(f).toString();
  const p = useServerPages(
    (page) => `/api/catalog?${query}${query ? "&" : ""}page=${page}`,
    (b) => b as CatalogPage,
    query,
  );
  const set = (patch: Partial<Filter>) => setF((x) => ({ ...x, ...patch }));
  const one = (v: string) => (v ? [Number(v)] : []);
  const pick = (
    label: string,
    value: string,
    options: [string | number, string][],
    change: (v: string) => void,
    all = "Tümü",
  ) => (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        <option value="">{all}</option>
        {options.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
  const terms = (kind: keyof Taxonomy) =>
    (
      (taxonomy?.[kind] as { id: number; label: string }[] | undefined) ?? []
    ).map((t) => [t.id, t.label] as [number, string]);
  const period =
    periods.find(([, , a, b]) => f.from === a && f.to === b)?.[0] ?? "";
  const scope = p.pages[0]?.scope;
  // Wide screens open with the panel shown; narrow ones keep results first.
  const [panel, setPanel] = useState(
    () =>
      typeof window !== "undefined" &&
      matchMedia("(min-width: 1120px)").matches,
  );
  // A period is one choice even though it sets two bounds.
  const active = new Set(
    [...writeFilter(f).keys()]
      .filter((k) => k !== "sort" && k !== "genres")
      .map((k) => (k === "to" ? "from" : k)),
  ).size;
  return (
    <section className="subview" aria-labelledby="subview-title">
      <Header
        title={title ?? "Kataloğu keşfet"}
        description="Platform, tür, dönem ve süreye göre tüm IGDB kataloğunu yazmadan gez."
        onBack={onBack}
      />
      {taxonomy && (
        <div className="catalog-entries" aria-label="Türler">
          {taxonomy.genres.slice(0, 24).map((g) => (
            <button
              key={g.id}
              className={`chip ${f.genres?.[0] === g.id ? "selected" : ""}`}
              aria-pressed={f.genres?.[0] === g.id}
              onClick={() =>
                set({ genres: f.genres?.[0] === g.id ? [] : [g.id] })
              }
            >
              {g.label}
            </button>
          ))}
        </div>
      )}
      <div className="catalog-toolbar">
        <button
          className="button glass"
          aria-expanded={panel}
          aria-controls="catalog-filters"
          onClick={() => setPanel((x) => !x)}
        >
          <SlidersHorizontal size={16} /> Filtreler
          {active > 0 && <span className="catalog-count">{active}</span>}
        </button>
        <select
          className="catalog-sort"
          aria-label="Sıralama"
          value={f.sort ?? "popular"}
          onChange={(e) => set({ sort: e.target.value as Filter["sort"] })}
        >
          {Object.entries(sortLabels).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        {query && (
          <button className="text-button" onClick={() => setF({})}>
            Temizle
          </button>
        )}
      </div>
      {panel && (
        <div id="catalog-filters" className="catalog-filters micro-stack">
          {pick("Platform", String(f.platforms?.[0] ?? ""), platforms, (v) =>
            set({ platforms: one(v) }),
          )}
          {pick("Tema", String(f.themes?.[0] ?? ""), terms("themes"), (v) =>
            set({ themes: one(v) }),
          )}
          {pick("Oyun modu", String(f.modes?.[0] ?? ""), terms("modes"), (v) =>
            set({ modes: one(v) }),
          )}
          {pick(
            "Bakış açısı",
            String(f.perspectives?.[0] ?? ""),
            terms("perspectives"),
            (v) => set({ perspectives: one(v) }),
          )}
          {pick(
            "Dönem",
            period,
            periods.map(([id, name]) => [id, name]),
            (v) => {
              const hit = periods.find(([id]) => id === v);
              set({ from: hit?.[2], to: hit?.[3] });
            },
            "Tüm dönemler",
          )}
          {pick(
            "Süre (ana hikâye)",
            f.length ?? "",
            Object.entries(lengthLabels),
            (v) => set({ length: (v || undefined) as Filter["length"] }),
            "Fark etmez",
          )}
          {pick(
            "Türkçe",
            f.turkish ?? "",
            [
              ["interface", "Türkçe arayüz"],
              ["subtitles", "Türkçe altyazı"],
              ["audio", "Türkçe seslendirme"],
            ],
            (v) => set({ turkish: (v || undefined) as Filter["turkish"] }),
            "Fark etmez",
          )}
          {pick(
            "Oyuncu puanı",
            String(f.minRating ?? ""),
            [
              [90, "90 ve üzeri"],
              [80, "80 ve üzeri"],
              [70, "70 ve üzeri"],
            ],
            (v) => set({ minRating: v ? Number(v) : undefined }),
            "Tüm puanlar",
          )}
        </div>
      )}
      {scope && (
        <p className="subview-status" role="note">
          {scope}
        </p>
      )}
      <Results
        {...p}
        card={card}
        dated={f.sort === "newest" || f.sort === "anticipated"}
        empty="Bu filtrelerle eşleşen oyun bulunamadı. Bir filtreyi kaldırmayı dene."
      />
    </section>
  );
}

// A personal shelf in full. Its picks were ranked in this browser, so the
// pages come from memory, not the server.
export function PersonalPage({
  shelf,
  title,
  card,
  onBack,
}: {
  shelf?: PersonalShelf;
  title: string;
  card: Card;
  onBack: () => void;
}) {
  const [shown, setShown] = useState(20);
  const picks = shelf?.picks ?? [];
  return (
    <section className="subview" aria-labelledby="subview-title">
      <Header
        title={shelf?.title ?? title}
        description={shelf?.description}
        onBack={onBack}
      />
      {picks.length > 0 ? (
        <div className="discover-grid">
          {picks.slice(0, shown).map((x) => card(x.game, false, x.reason))}
        </div>
      ) : (
        <p className="subview-status" role="status">
          Bu raf için arşivinde henüz yeterli işaret yok.
        </p>
      )}
      {picks.length > shown && (
        <button
          className="button glass subview-more"
          onClick={() => setShown((n) => n + 20)}
        >
          Daha fazla göster
        </button>
      )}
    </section>
  );
}

const dateRange = (start?: string, end?: string) => {
  const f = (s: string) =>
    new Date(s).toLocaleDateString("tr-TR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  if (!start) return "";
  if (!end || end.slice(0, 10) === start.slice(0, 10)) return f(start);
  return `${f(start)} – ${f(end)}`;
};
const host = (u: string) => new URL(u).hostname.replace(/^www\./, "");

// An IGDB event: its dates, the games it showed and its official links.
// Nothing is inferred: no awards, nominations or sponsors.
export function EventFeature({
  event,
  card,
}: {
  event: EventView;
  card: Card;
}) {
  return (
    <article className="event-feature" aria-label={event.name}>
      <header>
        {event.logo && (
          <BrandImage
            src={event.logo}
            alt=""
            className="event-logo"
            loading="lazy"
          />
        )}
        <div>
          <h3>{event.name}</h3>
          <p>{dateRange(event.start, event.end)}</p>
        </div>
        <div className="event-links">
          {event.videoId && (
            <a
              className="button glass"
              href={`https://www.youtube.com/watch?v=${event.videoId}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Videoyu izle
            </a>
          )}
          {event.live && (
            <a
              className="button glass"
              href={event.live}
              target="_blank"
              rel="noopener noreferrer"
            >
              Yayın
            </a>
          )}
          {event.links.map((u) => (
            <a
              key={u}
              className="text-button"
              href={u}
              target="_blank"
              rel="noopener noreferrer"
            >
              {host(u)}
            </a>
          ))}
        </div>
      </header>
      <div className="game-shelf">{event.games.map((g) => card(g))}</div>
    </article>
  );
}

const families: [Shelf["family"], string][] = [
  ["live", "Canlı"],
  ["editorial", "Seçkiler"],
  ["history", "Oyun tarihi"],
  ["event", "Etkinlikler"],
];
// Every public shelf in the registry, grouped. Shelves that cannot be
// filled today (missing data) are not offered.
export function ShelfLibrary({
  open,
  onBack,
}: {
  open: (s: Subview) => void;
  onBack: () => void;
}) {
  const list = registry.filter((s) => s.id !== "resurging");
  return (
    <section className="subview" aria-labelledby="subview-title">
      <Header
        title="Tüm raflar"
        description={`${list.length} raf: canlı listeler, veri destekli seçkiler, dönemler ve platform klasikleri.`}
        onBack={onBack}
      />
      {families.map(([family, label]) => (
        <section key={family} className="shelf-library">
          <h2>{label}</h2>
          <ul>
            {list
              .filter((s) => s.family === family)
              .map((s) => (
                <li key={s.id}>
                  <button
                    onClick={() =>
                      open({ kind: "shelf", id: s.id, title: s.title })
                    }
                  >
                    <strong>{s.title}</strong>
                    <span>{s.description}</span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
