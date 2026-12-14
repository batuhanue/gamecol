"use client";
import { useState } from "react";
import { Search, House, Layers3, BookOpen, Trophy } from "lucide-react";
import { FluidNav } from "@/components/optical/fluid-nav";
import Dialog from "@/components/dialog";
import { catalog } from "@/lib/catalog";
export default function Specimen() {
  const [active, set] = useState("Keşfet"),
    [show, toggle] = useState(false),
    [list, setList] = useState(false);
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
