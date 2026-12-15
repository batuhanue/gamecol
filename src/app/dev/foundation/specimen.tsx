"use client";
import { useState, type CSSProperties } from "react";
import { Search, House, Layers3, BookOpen, Trophy } from "lucide-react";
import { FluidNav } from "@/components/optical/fluid-nav";
import Dialog from "@/components/dialog";
import { catalog } from "@/lib/catalog";
import { useTabs } from "@/components/use-tabs";
import { BrandIcon } from "@/components/brand-icon";
import { platformBrand, stores } from "@/lib/brands";
export default function Specimen() {
  const [active, set] = useState("Keşfet"),
    [show, toggle] = useState(false),
    [list, setList] = useState(false),
    [on, flip] = useState(false),
    [rating, rate] = useState<number | null>(null),
    [tab, setTab] = useState<"a" | "b" | "c">("a"),
    tabs = useTabs(tab, setTab);
  const game = catalog[1];
  return (
    <main className="sample">
      <h1>Ludex · Temel öğeler</h1>
      <FluidNav
        className="sample-nav segments"
        label="Örnek gezinme"
        active={active}
      >
        {["Keşfet", "Koleksiyonum", "İncelemeler", "Podyum"].map((n, i) => {
          const Icon = [House, Layers3, BookOpen, Trophy][i];
          return (
            <button
              key={n}
              aria-current={active === n ? "page" : undefined}
              onClick={() => set(n)}
            >
              <Icon aria-label={n} size={20} />
            </button>
          );
        })}
      </FluidNav>
      <h2>{active}</h2>
      <div className="sample-row">
        {["primary", "secondary", "tertiary", "destructive", "gold-button"].map(
          (v, i) => (
            <button
              className={"button " + v}
              key={v}
              onClick={() => toggle(true)}
            >
              {["Ekle", "Ayrıntılar", "Düzenle", "Kaldır", "Töreni başlat"][i]}
            </button>
          ),
        )}
        <button className="button" disabled>
          Kaydediliyor
        </button>
      </div>
      <div className="segments">
        {["Izgara", "Liste"].map((v, i) => (
          <button
            key={v}
            aria-pressed={list === !!i}
            onClick={() => setList(!!i)}
          >
            {v}
          </button>
        ))}
      </div>
      <label className="field">
        <Search size={18} />
        <input
          type="search"
          aria-label="Örnek arama"
          placeholder="Koleksiyonumda ara"
        />
      </label>
      <div className="panel sample-row">
        <button
          onClick={() => toggle(true)}
          className={list ? "sample-row" : "game-card"}
        >
          <img
            src={game.cover}
            alt=""
            width={list ? 44 : 144}
            style={{ borderRadius: "var(--r-media)" }}
          />
          {game.title}
        </button>
        <p>Xbox · Fiziksel</p>
      </div>
      {/* Micro Craft Lab: each control in its data states, side by side.
          Hover, focus and pressed are forced per cell by the capture
          tool (CDP forcePseudoState on [data-cell]); nothing here is
          wired to the archive. */}
      <section className="sample-matrix" aria-label="Durum matrisi">
        <h2>Durum matrisi</h2>
        <div className="sample-row">
          <button data-cell className="button primary">
            Kaydet
          </button>
          <button data-cell className="button">
            Ayrıntılar
          </button>
          <button data-cell className="button" aria-disabled="true">
            Kaydedildi
          </button>
          <button data-cell className="button" disabled>
            Kaydediliyor
          </button>
          <button data-cell className="icon-button glass" aria-label="Favori">
            <Trophy size={18} />
          </button>
        </div>
        <div className="sample-row">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              data-cell
              className={`switch ${v ? "on" : ""}`}
              role="switch"
              aria-checked={v}
              aria-label={v ? "Açık örnek" : "Kapalı örnek"}
            >
              <span />
            </button>
          ))}
          <button
            data-cell
            className={`switch ${on ? "on" : ""}`}
            role="switch"
            aria-checked={on}
            aria-label="Canlı anahtar"
            onClick={() => flip(!on)}
          >
            <span />
          </button>
          <button
            className="switch"
            role="switch"
            aria-checked={false}
            aria-label="Kapalı anahtar"
            disabled
          >
            <span />
          </button>
        </div>
        <div className="sample-row">
          {[null, 0, 7.5].map((v) => (
            <input
              key={String(v)}
              data-cell
              className="slider"
              type="range"
              min={0}
              max={10}
              step={0.1}
              readOnly
              value={v ?? 0}
              data-unset={v === null || undefined}
              aria-label={v === null ? "Puanlanmadı" : `Puan ${v}`}
              style={{ "--p": (v ?? 0) / 10 } as CSSProperties}
            />
          ))}
          <input
            data-cell
            className="slider"
            type="range"
            min={0}
            max={10}
            step={0.1}
            value={rating ?? 0}
            data-unset={rating === null || undefined}
            aria-label="Canlı puan"
            aria-valuetext={
              rating === null ? "Puanlanmadı" : rating.toLocaleString("tr-TR")
            }
            onChange={(e) => rate(Number(e.target.value))}
            style={{ "--p": (rating ?? 0) / 10 } as CSSProperties}
          />
          <input
            className="slider"
            type="range"
            disabled
            aria-label="Kapalı puan"
            style={{ "--p": 0.5 } as CSSProperties}
          />
        </div>
        <div className="tab-line" aria-label="Örnek sekmeler" {...tabs.list}>
          {(["a", "b", "c"] as const).map((id, i) => (
            <button key={id} data-cell {...tabs.tab(id)}>
              {["Genel", "Deneyimim", "Çok uzun bir sekme adı örneği"][i]}
            </button>
          ))}
        </div>
        <div {...tabs.panel}>Seçili sekme: {tab}</div>
      </section>
      <section className="sample-matrix" aria-label="Marka kimlikleri">
        <h2>Marka kimlikleri</h2>
        {([1, 2, 3] as const).map((level) => (
          <div className="sample-row" key={level}>
            {[49, 169, 48, 167, 130, 6].map((id) => (
              <span className="sample-row" key={id}>
                <BrandIcon
                  brand={platformBrand({ id })}
                  level={level}
                  fallback="mark"
                />
                {level > 1 && platformBrand({ id })?.name}
              </span>
            ))}
            <span className="sample-row">
              <BrandIcon brand={stores[0]} level={level} fallback="mark" />
              {level > 1 && stores[0].name}
            </span>
            <span className="sample-row">
              <BrandIcon level={level} fallback="mark" />
              {level > 1 && "Atari Jaguar"}
            </span>
          </div>
        ))}
      </section>
      {show && (
        <Dialog title="Örnek panel" onClose={() => toggle(false)}>
          <h2>{game.title}</h2>
          <p>Bu örnek arşivde değişiklik yapmaz.</p>
          <button className="button primary" onClick={() => toggle(false)}>
            Bitti
          </button>
        </Dialog>
      )}
    </main>
  );
}
