"use client";
import { useState } from "react";
import { Disc3, Plus, Trash2 } from "lucide-react";
import {
  Entry,
  OwnedCopy,
  copySchema,
  effectiveCopies,
  Game,
} from "@/lib/model";
const ownershipLabels: Record<OwnedCopy["ownership"], string> = {
  digital: "Dijital",
  physical: "Fiziksel",
  subscription: "Abonelik",
  borrowed: "Ödünç",
  none: "Sahip değilim",
  wishlist: "İstek listesinde",
};
const standard = [
  ["box", "Orijinal kutu"],
  ["disc", "Oyun diski"],
  ["manual", "Kılavuz"],
  ["map", "Harita / ek materyal"],
] as const;
export default function OwnedCopies({
  entry,
  game,
  onChange,
}: {
  entry: Entry;
  game: Game;
  onChange: (copies: OwnedCopy[]) => void;
}) {
  const copies = effectiveCopies(entry),
    [selected, setSelected] = useState(copies[0]?.id ?? ""),
    [custom, setCustom] = useState("");
  const active = copies.find((c) => c.id === selected) ?? copies[0];
  const change = (patch: Partial<OwnedCopy>) => {
    if (active)
      onChange(
        copies.map((c) => (c.id === active.id ? { ...c, ...patch } : c)),
      );
  };
  function add() {
    const c = copySchema.parse({
      id: crypto.randomUUID(),
      platform: game.platforms[0] ?? "",
      ownership: "none",
    });
    onChange([...copies, c]);
    setSelected(c.id);
  }
  return (
    <section className="copy-editor">
      <div className="section-heading">
        <div>
          <h3>Oyun kopyalarım</h3>
          <p className="muted small">
            Oyun deneyimin tek, sahip olduğun kopyalar ayrı.
          </p>
        </div>
        <button type="button" className="button glass" onClick={add}>
          <Plus size={17} />
          Kopya ekle
        </button>
      </div>
      <div className="copy-tabs">
        {copies.map((c, i) => (
          <button
            className={`chip ${active?.id === c.id ? "selected" : ""}`}
            key={c.id}
            onClick={() => setSelected(c.id)}
          >
            {i + 1}. {c.platform || "Platform"} · {ownershipLabels[c.ownership]}
          </button>
        ))}
      </div>
      {active && (
        <div className="form-grid">
          <label>
            Sahiplik türü
            <select
              value={active.ownership}
              onChange={(e) =>
                change({ ownership: e.target.value as OwnedCopy["ownership"] })
              }
            >
              {Object.entries(ownershipLabels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Platform
            <input
              list="copy-platforms"
              value={active.platform}
              maxLength={100}
              onChange={(e) => change({ platform: e.target.value })}
            />
            <datalist id="copy-platforms">
              {game.platforms.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </label>
          <label>
            Baskı / Edition
            <input
              value={active.edition}
              maxLength={150}
              onChange={(e) => change({ edition: e.target.value })}
            />
          </label>
          <label>
            Bölge
            <input
              value={active.region}
              maxLength={80}
              onChange={(e) => change({ region: e.target.value })}
            />
          </label>
          <label>
            Satın alma tarihi
            <input
              type="date"
              value={active.purchasedAt}
              onChange={(e) => change({ purchasedAt: e.target.value })}
            />
          </label>
          <label>
            Fiyat
            <input
              type="number"
              min={0}
              max={100000000}
              step="0.01"
              value={active.price ?? ""}
              onChange={(e) =>
                change({
                  price: e.target.value === "" ? null : Number(e.target.value),
                })
              }
            />
          </label>
          <label>
            Para birimi
            <input
              value={active.currency}
              maxLength={3}
              onChange={(e) =>
                change({ currency: e.target.value.toUpperCase() })
              }
            />
          </label>
          <label>
            Kondisyon
            <input
              value={active.condition}
              maxLength={200}
              onChange={(e) => change({ condition: e.target.value })}
            />
          </label>
          <label className="check-label">
            <input
              type="checkbox"
              checked={active.originalRelease}
              onChange={(e) => change({ originalRelease: e.target.checked })}
            />
            Orijinal çıkış baskısı
          </label>
          <label className="check-label">
            <input
              type="checkbox"
              checked={active.steelbook}
              onChange={(e) => change({ steelbook: e.target.checked })}
            />
            Steelbook
          </label>
          {active.ownership === "physical" && (
            <div className="physical full">
              <h3>
                <Disc3 size={19} /> Kutunun içindekiler
              </h3>
              <div className="physical-checks">
                {standard.map(([id, name]) => (
                  <label className="check-label" key={id}>
                    <input
                      type="checkbox"
                      checked={
                        active.items.find((i) => i.id === id)?.present ?? false
                      }
                      onChange={(e) =>
                        change({
                          items: [
                            ...active.items.filter((i) => i.id !== id),
                            {
                              id,
                              name,
                              present: e.target.checked,
                              condition:
                                active.items.find((i) => i.id === id)
                                  ?.condition ?? "",
                            },
                          ],
                        })
                      }
                    />
                    {name}
                  </label>
                ))}
                {active.items
                  .filter((i) => !standard.some(([id]) => id === i.id))
                  .map((i) => (
                    <label className="check-label" key={i.id}>
                      <input
                        type="checkbox"
                        checked={i.present}
                        onChange={(e) =>
                          change({
                            items: active.items.map((x) =>
                              x.id === i.id
                                ? { ...x, present: e.target.checked }
                                : x,
                            ),
                          })
                        }
                      />
                      {i.name}
                    </label>
                  ))}
              </div>
              <div className="inline-form">
                <input
                  aria-label="Özel kutu içeriği"
                  value={custom}
                  maxLength={100}
                  onChange={(e) => setCustom(e.target.value)}
                />
                <button
                  className="button glass"
                  disabled={!custom.trim()}
                  onClick={() => {
                    change({
                      items: [
                        ...active.items,
                        {
                          id: crypto.randomUUID(),
                          name: custom.trim(),
                          present: true,
                          condition: "",
                        },
                      ],
                    });
                    setCustom("");
                  }}
                >
                  İçerik ekle
                </button>
              </div>
              {active.items.map((i) => (
                <label key={i.id}>
                  {i.name} kondisyonu
                  <input
                    value={i.condition}
                    maxLength={200}
                    onChange={(e) =>
                      change({
                        items: active.items.map((x) =>
                          x.id === i.id
                            ? { ...x, condition: e.target.value }
                            : x,
                        ),
                      })
                    }
                  />
                </label>
              ))}
            </div>
          )}
          <label className="full">
            Koleksiyoner notu
            <textarea
              maxLength={2000}
              value={active.notes}
              onChange={(e) => change({ notes: e.target.value })}
            />
          </label>
          <button
            className="text-button danger"
            onClick={() => {
              if (
                confirm(
                  "Yalnızca bu kopya kaydı kaldırılsın mı? Oyun geçmişin korunur.",
                )
              ) {
                const rest = copies.filter((c) => c.id !== active.id);
                onChange(
                  rest.length
                    ? rest
                    : [
                        copySchema.parse({
                          id: crypto.randomUUID(),
                          platform: active.platform,
                          ownership: "none",
                        }),
                      ],
                );
                setSelected("");
              }
            }}
          >
            <Trash2 size={15} />
            Bu kopyayı kaldır
          </button>
        </div>
      )}
    </section>
  );
}
