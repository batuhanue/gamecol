"use client";
import { useState, useRef, useId } from "react";
import { Check, ChevronDown, Search, Plus } from "lucide-react";
import Dialog from "./dialog";
import { useCatalog } from "./use-catalog";
import { ownershipLabels } from "@/lib/collection";
import {
  copySchema,
  Entry,
  Game,
  OwnedCopy,
  statusLabels,
  statuses,
  ownershipAudit,
  withCopies,
} from "@/lib/model";
import { platformName } from "@/lib/catalog-data";
export function blankCopy() {
  return copySchema.parse({
    id: crypto.randomUUID(),
    platform: "",
    ownership: "none",
  });
}
export function PlatformPicker({
  game,
  copy,
  onChange,
}: {
  game: Game;
  copy: OwnedCopy;
  onChange: (c: OwnedCopy) => void;
}) {
  const [open, set] = useState(false),
    [q, search] = useState(""),
    trigger = useRef<HTMLButtonElement>(null),
    id = useId();
  const options = game.platformInfo?.length
    ? game.platformInfo
    : game.platforms.map((name) => ({
        name: platformName(name),
        id: undefined,
        aliases: [name],
        retired: false,
      }));
  const rows = options
    .filter((p) =>
      [p.name, ...p.aliases]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(a.retired) - Number(b.retired) ||
        a.name.localeCompare(b.name, "tr"),
    );
  function close() {
    set(false);
    search("");
    trigger.current?.focus({ preventScroll: true });
  }
  return (
    <div
      className="choose"
      onKeyDown={(e) => {
        if (!open) return;
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
        if (["ArrowUp", "ArrowDown"].includes(e.key)) {
          e.preventDefault();
          const a = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>(
              "input,button[data-option]",
            ),
          );
          a[
            (a.indexOf(document.activeElement as HTMLElement) +
              (e.key === "ArrowDown" ? 1 : a.length - 1)) %
              a.length
          ]?.focus();
        }
      }}
    >
      <button
        type="button"
        className="button picker-trigger"
        aria-label="Çıkış platformu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        ref={trigger}
        onClick={() => (open ? close() : set(true))}
      >
        <span>{copy.platform || "Çıkış platformu seç"}</span>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div
          id={id}
          className="picker-list"
          role="group"
          aria-label="Çıkış platformları"
        >
          <label className="field">
            <Search size={16} />
            <input
              autoFocus
              type="search"
              aria-label="Platform ara"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          {rows.map((p) => (
            <button
              key={p.id ?? p.name}
              type="button"
              data-option=""
              aria-pressed={copy.platform === p.name}
              onClick={() => {
                if (p.name !== copy.platform || copy.platformId !== p.id)
                  onChange({
                    ...copy,
                    platform: p.name,
                    platformId: p.id,
                    edition: "",
                    editionId: undefined,
                  });
                close();
              }}
            >
              {p.name}
              {p.retired ? " · Tarihsel" : ""}
              {copy.platform === p.name && <Check size={16} />}
            </button>
          ))}
          {!rows.length && (
            <small role="status">Eşleşen çıkış platformu yok.</small>
          )}
        </div>
      )}
    </div>
  );
}
export function CopyFields({
  copy,
  game,
  onChange,
}: {
  copy: OwnedCopy;
  game: Game;
  onChange: (c: OwnedCopy) => void;
}) {
  const [custom, setCustom] = useState(!!copy.edition && !copy.editionId);
  const editions =
    game.editions?.filter(
      (e) => copy.platformId && e.platforms.includes(copy.platformId),
    ) ?? [];
  const update = (patch: Partial<OwnedCopy>) => onChange({ ...copy, ...patch });
  const physical = copy.ownership === "physical";
  return (
    <>
      <label>
        Sahiplik türü
        <select
          value={copy.ownership}
          onChange={(e) =>
            update({ ownership: e.target.value as OwnedCopy["ownership"] })
          }
        >
          <option value="none" disabled>
            Tür seç
          </option>
          {(["physical", "digital", "subscription", "borrowed"] as const).map(
            (v) => (
              <option key={v} value={v}>
                {ownershipLabels[v]}
              </option>
            ),
          )}
        </select>
      </label>
      <PlatformPicker
        game={game}
        copy={copy}
        onChange={(c) => {
          setCustom(false);
          onChange(c);
        }}
      />
      {copy.platform && (
        <label>
          Baskı
          <select
            value={copy.editionId ?? (custom ? "custom" : "")}
            onChange={(e) => {
              const key = e.target.value,
                opt = editions.find((x) => String(x.id) === key);
              setCustom(key === "custom");
              update({ editionId: opt?.id, edition: opt?.title ?? "" });
            }}
          >
            <option value="">Belirtilmedi</option>
            {editions.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
            {copy.editionId &&
              !editions.some((e) => e.id === copy.editionId) && (
                <option value={copy.editionId} disabled>
                  {copy.edition} · Kayıtlı
                </option>
              )}
            {(physical || custom) && <option value="custom">Özel baskı</option>}
          </select>
        </label>
      )}
      {custom && copy.platform && (
        <label>
          Özel baskı adı
          <input
            maxLength={150}
            value={copy.edition}
            onChange={(e) => update({ edition: e.target.value })}
          />
        </label>
      )}
    </>
  );
}
export function validCopy(c: OwnedCopy) {
  return (
    !!c.platform.trim() &&
    c.ownership !== "none" &&
    c.ownership !== "wishlist" &&
    copySchema.safeParse(c).success
  );
}
export default function QuickAdd({
  entry,
  cloud,
  onClose,
  onConfirm,
}: {
  entry: Entry;
  cloud: boolean;
  onClose: () => void;
  onConfirm: (e: Entry) => boolean;
}) {
  const { game, state, refresh } = useCatalog(
    entry.game,
    cloud && entry.game.profile !== "detail",
  );
  const [copy, setCopy] = useState(blankCopy),
    [tracking, track] = useState(true),
    [status, change] = useState(entry.status),
    [failed, fail] = useState(false);
  return (
    <Dialog title="Hızlı ekle" variant="micro-sheet" onClose={onClose}>
      <div className="micro-stack">
        <header>
          {game.cover && <img src={game.cover} alt="" />}
          <div>
            <small>Hızlı ekle</small>
            <h2>{game.title}</h2>
          </div>
        </header>
        <div
          className="segments"
          role="group"
          aria-label="Koleksiyona ekleme biçimi"
        >
          {["Takip et", "Kopya ekle"].map((v, i) => (
            <button
              type="button"
              key={v}
              aria-pressed={tracking === (i === 0)}
              onClick={() => track(i === 0)}
            >
              {v}
            </button>
          ))}
        </div>
        {tracking ? (
          <p className="muted">
            Yeni sahiplik kaydı oluşturmadan koleksiyonuna ekle.
          </p>
        ) : (
          <>
            <CopyFields game={game} copy={copy} onChange={setCopy} />
            {state === "loading" ? (
              <small role="status">Platformlar ve baskılar yükleniyor…</small>
            ) : !game.platforms.length ||
              ["partial", "unavailable", "stale"].includes(state) ? (
              <small role="status">
                Katalog bilgisi eksik.{" "}
                {game.igdbId && (
                  <button className="text-button" onClick={refresh}>
                    Yenile
                  </button>
                )}
              </small>
            ) : null}
          </>
        )}
        <label>
          Oyun durumu
          <select
            value={status}
            onChange={(e) => change(e.target.value as Entry["status"])}
          >
            {statuses.map((v) => (
              <option key={v} value={v}>
                {statusLabels[v]}
              </option>
            ))}
          </select>
        </label>
        {failed && (
          <p role="alert">Kayıt alınamadı. Senkronizasyonu kontrol et.</p>
        )}
        <button
          className="button primary"
          disabled={!tracking && (!validCopy(copy) || state === "loading")}
          onClick={() => {
            const e = {
              ...entry,
              game,
              status,
              updatedAt: new Date().toISOString(),
            };
            const next = tracking ? e : withCopies(e, [...e.copies, copy]);
            const prior = ownershipAudit(e);
            if (prior && !tracking) {
              next.unverifiedOwnership = {
                platform: prior.platform,
                ownership: prior.ownership,
              };
              next.ownershipReviewed = false;
            }
            if (onConfirm(next)) onClose();
            else fail(true);
          }}
        >
          <Plus size={17} />
          Ekle
        </button>
      </div>
    </Dialog>
  );
}
