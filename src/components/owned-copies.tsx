"use client";
import CoverArt from "./cover-art";
import { useState } from "react";
import { ChevronRight, Disc3, Plus, Trash2 } from "lucide-react";
import { BrandIcon } from "./brand-icon";
import { platformBrand } from "@/lib/brands";
import {
  Entry,
  Game,
  OwnedCopy,
  copySchema,
  displayGame,
  ownershipAudit,
  withCopies,
} from "@/lib/model";
import { ownershipLabels } from "@/lib/collection";
import { CopyFields, blankCopy, validCopy } from "./quick-add";
import Dialog from "./dialog";

const standard = [
  ["box", "Orijinal kutu"],
  ["disc", "Oyun diski"],
  ["manual", "Kılavuz"],
  ["map", "Harita"],
] as const;
const states = {
  unknown: "Belirtilmedi",
  present: "Mevcut",
  missing: "Eksik",
  na: "Uygulanamaz",
};
type Item = OwnedCopy["items"][number];
function legacyCopy(entry: Entry) {
  const prior = ownershipAudit(entry);
  if (!prior) return blankCopy();
  if ("id" in prior) return copySchema.parse(prior);
  return copySchema.parse({
    ...prior,
    id: crypto.randomUUID(),
    notes: entry.physical?.notes,
    items: entry.physical
      ? standard.map(([id, name]) => ({
          id,
          name,
          present: entry.physical![id],
        }))
      : [],
  });
}
export default function OwnedCopies({
  entry,
  game,
  onCommit,
}: {
  entry: Entry;
  game: Game;
  onCommit: (next: Entry) => boolean;
}) {
  const [copy, set] = useState<OwnedCopy | null>(null),
    [extra, custom] = useState(""),
    [confirm, ask] = useState(false),
    [failed, fail] = useState(false),
    [reviewing, review] = useState(false);
  const prior = ownershipAudit(entry);
  function edit(next: OwnedCopy, legacy = false) {
    set(next);
    review(legacy);
    custom("");
    ask(false);
    fail(false);
  }
  function patch(p: Partial<OwnedCopy>) {
    if (copy) set({ ...copy, ...p });
  }
  function apply(remove = false) {
    if (!copy) return;
    const found = entry.copies.some((c) => c.id === copy.id);
    const next = remove
      ? entry.copies.filter((c) => c.id !== copy.id)
      : found
        ? entry.copies.map((c) => (c.id === copy.id ? copy : c))
        : [...entry.copies, copy];
    const updated = withCopies(entry, next);
    if (prior && !reviewing) {
      updated.unverifiedOwnership = {
        platform: prior.platform,
        ownership: prior.ownership,
      };
      updated.ownershipReviewed = false;
    } else if (reviewing) delete updated.unverifiedOwnership;
    if (onCommit(updated)) set(null);
    else fail(true);
  }
  const items: Item[] = copy
    ? [
        ...copy.items,
        ...standard
          .filter(([key]) => !copy.items.some((i) => i.id === key))
          .map(([id, name]) => ({ id, name, present: false, condition: "" })),
      ]
    : [];
  function change(
    item: Item,
    fields: Partial<Item>,
    state?: keyof typeof states,
  ) {
    if (!copy) return;
    const next = copy.items.filter((i) => i.id !== item.id);
    const prev = copy.items.find((i) => i.id === item.id);
    const status =
      state ??
      copy.itemStates?.[item.id] ??
      (prev ? (prev.present ? "present" : "missing") : "unknown");
    patch({
      items: [...next, { ...item, ...fields, present: status === "present" }],
      itemStates: { ...copy.itemStates, [item.id]: status },
    });
  }
  return (
    <section className="inventory">
      <div className="section-heading">
        <h3>Kopyalarım</h3>
        <button className="button" onClick={() => edit(blankCopy())}>
          <Plus size={16} /> Kopya ekle
        </button>
      </div>
      {prior && (
        <button
          className="inventory-row"
          onClick={() => edit(legacyCopy(entry), true)}
        >
          <Disc3 />
          <span>
            <b>Eski kaydı doğrula</b>
            <small>
              {prior.platform} · {ownershipLabels[prior.ownership]} · Sayımlara
              dahil değil
            </small>
          </span>
          <ChevronRight size={18} />
        </button>
      )}
      {!entry.copies.length && !prior && (
        <p className="muted">
          Henüz kopya yok. Oyun geçmişin ve ödüllerin burada korunur.
        </p>
      )}
      <div className="copy-tabs">
        {entry.copies
          .filter((c) => entry.ownershipReviewed || !c.id.startsWith("legacy-"))
          .map((c) => {
            const cover =
              game.editions?.find((e) => e.id === c.editionId)?.cover ||
              displayGame(game, entry).cover;
            return (
              <button
                className="inventory-row"
                key={c.id}
                onClick={() => edit(c)}
              >
                <CoverArt
                  src={cover}
                  fallback={game.cover}
                  alt="Katalog kapağı"
                />
                <span>
                  <b>
                    <BrandIcon
                      brand={platformBrand({
                        id: c.platformId,
                        name: c.platform,
                      })}
                      level={1}
                      label={c.platform || "Platform belirtilmedi"}
                    />{" "}
                    · {ownershipLabels[c.ownership]}
                  </b>
                  <small>
                    {[
                      c.edition,
                      c.ownership === "physical"
                        ? [c.steelbook ? "Steelbook" : "", c.condition]
                            .filter(Boolean)
                            .join(" · ")
                        : c.service,
                      c.region,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Baskı belirtilmedi"}
                  </small>
                  {(c.purchasedAt || c.price != null) && (
                    <small>
                      {[
                        c.purchasedAt,
                        c.price != null
                          ? c.price.toLocaleString("tr-TR") + " " + c.currency
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  )}
                </span>
                <ChevronRight size={18} />
              </button>
            );
          })}
      </div>
      {copy && (
        <Dialog
          variant="micro-sheet"
          title="Kopya düzenleyici"
          onClose={() => set(null)}
        >
          <div className="micro-stack">
            <header>
              <div>
                <small>{game.title}</small>
                <h2>
                  {reviewing
                    ? "Eski kaydı incele"
                    : entry.copies.some((c) => c.id === copy.id)
                      ? "Kopyayı düzenle"
                      : "Kopya ekle"}
                </h2>
              </div>
            </header>
            <CopyFields copy={copy} game={game} onChange={set} />
            {copy.ownership === "physical" ? (
              <details>
                <summary>Kutu içeriği ve kondisyon</summary>
                <div className="micro-stack">
                  <label>
                    Kondisyon
                    <input
                      value={copy.condition}
                      maxLength={200}
                      onChange={(e) => patch({ condition: e.target.value })}
                    />
                  </label>
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={copy.steelbook}
                      onChange={(e) => patch({ steelbook: e.target.checked })}
                    />{" "}
                    Steelbook
                  </label>
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={copy.originalRelease}
                      onChange={(e) =>
                        patch({ originalRelease: e.target.checked })
                      }
                    />{" "}
                    İlk baskı
                  </label>
                  {items.map((i) => {
                    const known = copy.items.find((x) => x.id === i.id);
                    return (
                      <div key={i.id}>
                        <label>
                          {i.name}
                          <select
                            value={
                              copy.itemStates?.[i.id] ??
                              (known
                                ? known.present
                                  ? "present"
                                  : "missing"
                                : "unknown")
                            }
                            onChange={(e) =>
                              change(
                                i,
                                {},
                                e.target.value as keyof typeof states,
                              )
                            }
                          >
                            {Object.entries(states).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </label>
                        {(known?.present || i.condition) && (
                          <label>
                            {i.name} durumu
                            <input
                              maxLength={200}
                              value={i.condition}
                              onChange={(e) =>
                                change(i, { condition: e.target.value })
                              }
                            />
                          </label>
                        )}
                      </div>
                    );
                  })}
                  <label>
                    Özel kutu içeriği
                    <input
                      maxLength={100}
                      value={extra}
                      onChange={(e) => custom(e.target.value)}
                    />
                  </label>
                  <button
                    className="button"
                    disabled={!extra.trim() || items.length >= 100}
                    onClick={() => {
                      change(
                        {
                          id: crypto.randomUUID(),
                          name: extra.trim(),
                          present: false,
                          condition: "",
                        },
                        {},
                        "unknown",
                      );
                      custom("");
                    }}
                  >
                    Materyal ekle
                  </button>
                </div>
              </details>
            ) : (
              copy.ownership !== "none" && (
                <label>
                  {copy.ownership === "subscription"
                    ? "Abonelik hizmeti"
                    : copy.ownership === "borrowed"
                      ? "Ödünç aldığım yer"
                      : "Dijital mağaza"}
                  <input
                    maxLength={120}
                    value={copy.service ?? ""}
                    onChange={(e) => patch({ service: e.target.value })}
                  />
                </label>
              )
            )}
            <details>
              <summary>Edinme bilgileri ve notlar</summary>
              <div className="micro-stack">
                <label>
                  Bölge
                  <input
                    maxLength={80}
                    value={copy.region}
                    onChange={(e) => patch({ region: e.target.value })}
                  />
                </label>
                <label>
                  Edinme tarihi
                  <input
                    type="date"
                    value={copy.purchasedAt}
                    onChange={(e) => patch({ purchasedAt: e.target.value })}
                  />
                </label>
                <label>
                  Fiyat
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={copy.price ?? ""}
                    onChange={(e) =>
                      patch({
                        price:
                          e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  Para birimi
                  <input
                    maxLength={3}
                    value={copy.currency}
                    onChange={(e) =>
                      patch({ currency: e.target.value.toUpperCase() })
                    }
                  />
                </label>
                <label>
                  Uyumlu cihaz · kendi doğrulamam
                  <input
                    maxLength={100}
                    value={copy.compatibleDevice ?? ""}
                    onChange={(e) =>
                      patch({ compatibleDevice: e.target.value })
                    }
                  />
                </label>
                <label>
                  Koleksiyoner notu
                  <textarea
                    maxLength={2000}
                    value={copy.notes}
                    onChange={(e) => patch({ notes: e.target.value })}
                  />
                </label>
              </div>
            </details>
            {failed && (
              <p role="alert">
                Değişiklik kaydedilemedi. Alanları ve kayıt durumunu kontrol et.
              </p>
            )}
            <button
              className="button primary"
              disabled={!validCopy(copy)}
              onClick={() => apply()}
            >
              {reviewing ? "Sahipliği doğrula" : "Kopyayı kaydet"}
            </button>
            {(reviewing || entry.copies.some((c) => c.id === copy.id)) &&
              (confirm ? (
                <>
                  <p>Yalnız bu kayıt kaldırılacak. Oyun geçmişi korunacak.</p>
                  <button className="button danger" onClick={() => apply(true)}>
                    Kaldırmayı onayla
                  </button>
                  <button className="button" onClick={() => ask(false)}>
                    Vazgeç
                  </button>
                </>
              ) : (
                <button
                  className="text-button danger"
                  onClick={() => ask(true)}
                >
                  <Trash2 size={16} />{" "}
                  {reviewing ? "Bu kaydı kullanmıyorum" : "Bu kopyayı kaldır"}
                </button>
              ))}
          </div>
        </Dialog>
      )}
    </section>
  );
}
