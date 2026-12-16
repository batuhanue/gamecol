"use client";
import { useState, type CSSProperties } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import { Entry, Game, effectiveCopies } from "@/lib/model";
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
  open,
  has,
}: {
  game: Game;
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
  if (!game.relations?.length) return null;
  return (
    <details>
      <summary>İlişkili oyunlar · {game.relations.length}</summary>
      {game.relations.map((r) => (
        <div key={r.type + r.id} className="search-line">
          <button
            className="related-link"
            onClick={() => choose(r.id, false)}
            disabled={!!busy}
          >
            {r.title}
            <small>{busy === r.id ? "Açılıyor…" : labels[r.type]}</small>
          </button>
          {!has(r.id) && (
            <button
              className="icon-button"
              disabled={!!busy}
              aria-label={r.title + " ekle"}
              onClick={() => choose(r.id, true)}
            >
              <Plus size={17} />
            </button>
          )}
        </div>
      ))}
      {failed && <p role="alert">Oyun şu an açılamadı. Tekrar dene.</p>}
    </details>
  );
}
// Estimates side by side: each bar is a share of the longest estimate, so
// the difference between a story run and full completion is seen at once.
// It is not progress. Missing estimates are left out, never drawn as zero;
// the source and its number of submissions stay with the figures.
export function Durations({ game: g }: { game: Game }) {
  const t = g.playTime;
  const all: [string, number | undefined][] = [
    ["Ana hikâye", t?.hastily],
    ["Dengeli", t?.normally],
    ["Tamamlama", t?.completely],
  ];
  const rows = all.filter((r): r is [string, number] => !!r[1]);
  const unreachable = g.missingServices?.includes("playTime");
  if (!rows.length && !unreachable) return null;
  const max = Math.max(...rows.map((r) => r[1]));
  return (
    <section className="duration-block" aria-labelledby="durations">
      <h3 id="durations">Tahmini oynama süresi</h3>
      {rows.length ? (
        <>
          <ul className="duration-bars">
            {rows.map(([label, v]) => (
              <li key={label}>
                <span>{label}</span>
                <b>{timeLabel(v)}</b>
                <i
                  aria-hidden="true"
                  style={{ "--share": v / max } as CSSProperties}
                />
              </li>
            ))}
          </ul>
          <small>
            Topluluk tahmini
            {t?.count != null
              ? " · " + t.count.toLocaleString("tr-TR") + " gönderim"
              : ""}
            {unreachable ? " · Önceki veri" : ""}
          </small>
        </>
      ) : (
        <small>Süre servisine ulaşılamadı.</small>
      )}
    </section>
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
