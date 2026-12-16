"use client";
import { useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import CoverArt from "./cover-art";
import { canonical, seriesOf, spread } from "@/lib/discover/quality";
import {
  Entry,
  Game,
  effectiveCopies,
  Library,
  displayGame,
} from "@/lib/model";
import { timeLabel } from "@/lib/catalog-data";
import { lookup } from "./use-catalog";
import { BrandIcon, StoreTile } from "./brand-icon";
import {
  byFamily,
  companyBrand,
  platformBrand,
  showsLogo,
  storeOf,
} from "@/lib/brands";
const labels = {
  similar: "Benzer",
  dlc: "DLC",
  expansion: "Genişleme",
  remake: "Yeniden yapım",
  remaster: "Yenilenmiş",
  standalone: "Bağımsız",
  port: "Uyarlama",
  parent: "Ana oyun",
  edition: "Ana sürüm",
};
export function Related({
  game,
  pool,
  library,
  open,
  has,
}: {
  game: Game;
  pool: Game[];
  library?: Library;
  open: (g: Game, add: boolean) => void;
  has: (id: number) => boolean;
}) {
  const [busy, set] = useState(0),
    [failed, error] = useState(false);
  async function choose(id: number, add: boolean) {
    set(id);
    error(false);
    try {
      const g = await lookup(id);
      if (!g) throw Error();
      open(g, add);
    } catch {
      error(true);
    } finally {
      set(0);
    }
  }
  const records = canonical(
    [
      ...(library?.entries.map((e) => displayGame(e.game, e)) ?? []),
      ...pool,
    ].filter((g) => g.igdbId && g.igdbId !== game.igdbId),
  );
  const available = new Map(records.map((g) => [g.igdbId!, g]));
  const series = seriesOf(game);
  const siblings = series ? records.filter((g) => seriesOf(g) === series) : [];
  const links = game.relations ?? [];
  const ids = new Set(
    links.filter((l) => l.type === "similar").map((l) => l.id),
  );
  const similar = spread(
    records.filter((g) => ids.has(g.igdbId!) && !siblings.includes(g)),
  );
  const pictured = new Set([...siblings, ...similar].map((g) => g.igdbId!));
  const other = links.filter(
    (l) => l.type !== "similar" || !pictured.has(l.id),
  );
  function rail(title: string, games: Game[]) {
    if (!games.length) return null;
    return (
      <section className="related-shelf" aria-label={title}>
        <h3>{title}</h3>
        <div>
          {games.map((g) => (
            <article key={g.id}>
              <button
                disabled={!!busy}
                onClick={() => choose(g.igdbId!, false)}
              >
                <CoverArt src={g.cover} />
                <span>{g.title}</span>
              </button>
              {!has(g.igdbId!) && (
                <button
                  className="icon-button"
                  aria-label={g.title + " ekle"}
                  disabled={!!busy}
                  onClick={() => choose(g.igdbId!, true)}
                >
                  <Plus size={15} />
                </button>
              )}
            </article>
          ))}
        </div>
      </section>
    );
  }
  return (
    <>
      {rail("Aynı seriden", siblings)}
      {rail("Benzer oyunlar", similar)}
      {!!other.length && (
        <details className="other-games">
          <summary>İlişkili oyunlar · {other.length}</summary>
          {other.map((r) => (
            <div className="search-line" key={r.type + r.id}>
              <button
                className="related-link"
                disabled={!!busy}
                onClick={() => choose(r.id, false)}
              >
                {available.get(r.id)?.cover && (
                  <CoverArt src={available.get(r.id)?.cover} />
                )}
                <span>
                  {r.title}
                  <small>{labels[r.type]}</small>
                </span>
              </button>
              {!has(r.id) && (
                <button
                  className="icon-button"
                  aria-label={r.title + " ekle"}
                  disabled={!!busy}
                  onClick={() => choose(r.id, true)}
                >
                  <Plus size={17} />
                </button>
              )}
            </div>
          ))}
        </details>
      )}
      {!!busy && <p role="status">Açılıyor…</p>}
      {failed && <p role="alert">Oyun şu an açılamadı. Tekrar dene.</p>}
    </>
  );
}
export function Durations({ game: g }: { game: Game }) {
  const t = g.playTime;
  const longest = Math.max(
    t?.hastily ?? 0,
    t?.normally ?? 0,
    t?.completely ?? 0,
  );
  return (
    <div className="duration-block">
      <h3>Tahmini oynama süresi</h3>
      {t && (t.hastily || t.normally || t.completely) ? (
        <>
          <div className="duration-grid">
            {(
              [
                ["Ana hikâye", t.hastily],
                ["Dengeli", t.normally],
                ["Tamamlama", t.completely],
              ] as const
            ).map(([label, v]) => (
              <div key={label}>
                <small>{label}</small>
                <b>{timeLabel(v)}</b>
                <span className="duration-track" aria-hidden="true">
                  {!!v && <i style={{ width: (100 * v) / longest + "%" }} />}
                </span>
              </div>
            ))}
          </div>
          <small>
            Topluluk tahmini
            {t.count != null ? " · " + t.count + " gönderim" : ""}
            {g.missingServices?.includes("playTime") ? " · Önceki veri" : ""}
          </small>
        </>
      ) : (
        <small>
          {g.missingServices?.includes("playTime")
            ? "Süre servisine ulaşılamadı."
            : "Henüz süre verisi yok."}
        </small>
      )}
    </div>
  );
}
export function CatalogFacts({ game: g, entry }: { game: Game; entry: Entry }) {
  const copies = effectiveCopies(entry);
  const lang =
    g.languages
      ?.filter((l) => /turkish|türkçe/i.test(l.language))
      .map((l) => l.type.toLowerCase()) ?? [];
  const turkish = [
    ["interface", "Arayüz"],
    ["subtitles", "Altyazı"],
    ["audio", "Seslendirme"],
  ]
    .map(
      ([type, label]) => label + " " + (lang.includes(type) ? "✓" : "belirsiz"),
    )
    .join(" · ");
  const unique = (s: (string | undefined)[]) =>
    Array.from(new Set(s.filter(Boolean))).join(" · ");
  const score = (n?: number | null, count?: number) =>
    n == null
      ? null
      : n.toLocaleString("tr-TR", { maximumFractionDigits: 1 }) +
        " / 100" +
        (count != null ? " · " + count + " oy" : "");
  // Credits keep the catalogue's company IDs: a logo only from IGDB, the
  // name always. Older records without IDs stay plain text.
  const credits = (role: "developer" | "publisher", text?: string) => {
    const list = g.companies?.filter((c) => c.roles.includes(role));
    if (!list?.length) return text;
    return (
      <span className="brand-credits">
        {list.map((c, i) => (
          <span className="brand-credit" key={c.id ?? c.name}>
            {i > 0 && <span className="sr-only">, </span>}
            <BrandIcon brand={companyBrand(c)} level={2} label={c.name} />
          </span>
        ))}
      </span>
    );
  };
  const fields = [
    ["Çıkış", g.releaseLabel ?? g.releaseDate ?? g.year],
    ["Geliştirici", credits("developer", g.developer)],
    ["Yayıncı", credits("publisher", g.publisher)],
    ["Sürüm", g.versionTitle],
    ["Türler", g.genres?.join(" · ") || g.genre],
    ["Temalar", g.themes?.join(" · ")],
    ["Oyun modları", g.modes?.join(" · ")],
    ["Bakış açısı", g.perspectives?.join(" · ")],
    ["Oyun motoru", g.engines?.join(" · ")],
    ["Seriler", unique([...(g.collections ?? []), ...(g.franchises ?? [])])],
    ["Türkçe", turkish],
    [
      "Yaş sınıfları",
      g.ages?.map((a) => a.organization + " " + a.rating).join(" · "),
    ],
    ["Toplam puan", score(g.totalRating, g.totalCount)],
    ["Oyuncu oyu", g.ratingCount],
    ["Eleştirmen oyu", g.criticCount],
    ["Diğer adlar", g.alternativeNames?.join(" · ")],
  ];
  // A store appears only for a link the catalogue holds for this game:
  // never inferred from a platform, no price or region.
  const links = (g.websites ?? [])
    .map((url) => ({ url, store: storeOf(url) }))
    .map((l) => ({ ...l, tile: !!l.store && showsLogo(l.store) }));
  const tiles = links.filter((l) => l.tile);
  // Release platforms as one grid of equal cells, grouped by family.
  const platforms = (g.platformInfo ?? [])
    .filter((p, i, all) => all.findIndex((q) => q.name === p.name) === i)
    .map((p) => ({ p, brand: platformBrand(p) }))
    .sort((a, b) => byFamily(a.brand, b.brand));
  return (
    <div className="catalog-facts">
      <dl>
        {[
          [
            "Çıkış platformları",
            !g.platformInfo?.length && (unique(g.platforms) || "Belirtilmedi"),
          ],
          [
            "Sahip olduklarım",
            unique(
              copies
                .filter((c) => ["digital", "physical"].includes(c.ownership))
                .map((c) => c.platform),
            ) || "Kayıt yok",
          ],
          [
            "Oynadığım cihazlar",
            unique(entry.playSessions.map((p) => p.platform)) || "Kayıt yok",
          ],
          ["Uyumlu cihazlarım", unique(copies.map((c) => c.compatibleDevice))],
        ].map(
          ([k, v]) =>
            v && (
              <div key={String(k)}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ),
        )}
      </dl>
      {platforms.length > 0 && (
        <section className="platform-grid" aria-label="Çıkış platformları">
          <h3>Çıkış platformları</h3>
          <ul>
            {platforms.map(({ p, brand }) => (
              <li key={p.id ?? p.name}>
                <BrandIcon brand={brand} level="cell" label={p.name} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {tiles.length > 0 && (
        <section className="store-tiles" aria-label="Mağazalar">
          <h3>Mağazalar</h3>
          <div>
            {tiles.map(({ url, store }) => (
              <StoreTile key={url} store={store!} href={url} />
            ))}
          </div>
        </section>
      )}
      <details>
        <summary>Oyun künyesi</summary>
        <dl>
          {fields.map(([k, v]) =>
            v != null && v !== "" ? (
              <div key={String(k)}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ) : null,
          )}
        </dl>
        {g.storyline && (
          <details>
            <summary>Hikâye · Spoiler içerebilir</summary>
            <p>{g.storyline}</p>
          </details>
        )}
        {g.releases?.length ? (
          <details>
            <summary>Çıkış takvimi</summary>
            {g.releases.map((r, i) => (
              <p key={i}>
                {[r.platform, r.territory, r.label ?? r.date, r.status]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ))}
          </details>
        ) : null}
        {g.igdbId && (
          <a
            target="_blank"
            rel="noopener noreferrer"
            href={
              "https://www.igdb.com/search?type=1&q=" +
              encodeURIComponent(g.title)
            }
          >
            Katalog kaynağı <ArrowUpRight size={14} />
          </a>
        )}
        {links
          .filter((l) => !l.tile)
          .map(({ url, store }, i) => (
            <a key={i} href={url} target="_blank" rel="noopener noreferrer">
              {store && <BrandIcon brand={store} level={2} fallback="mark" />}
              {store ? store.name : new URL(url).hostname}{" "}
              <ArrowUpRight size={14} />
            </a>
          ))}
      </details>
    </div>
  );
}
