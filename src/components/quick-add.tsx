"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search, Plus } from "lucide-react";
import { BrandIcon, hasLogo, useBrandLogos } from "./brand-icon";
import { platformBrand } from "@/lib/brands";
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
type PlatformOption = {
  name: string;
  id?: number;
  aliases: string[];
  retired: boolean;
};
// Identity before spelling: a catalog platform is the chosen one by its ID;
// a copy saved before IDs existed still matches by name.
export function isChosen(p: PlatformOption, copy: OwnedCopy) {
  return copy.platformId != null && p.id != null
    ? p.id === copy.platformId
    : p.name === copy.platform;
}
// A searchable listbox in a popover anchored to its trigger. It floats over
// the fields below instead of pushing them, so nothing moves when it opens;
// it opens upward when the sheet has no room below. Arrow keys travel the
// rows, Enter or a click chooses, Escape closes only the picker and returns
// focus to the trigger, leaving the sheet open.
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
    [above, setAbove] = useState(false),
    trigger = useRef<HTMLButtonElement>(null),
    popover = useRef<HTMLDivElement>(null),
    field = useRef<HTMLInputElement>(null),
    id = useId(),
    listId = id + "list",
    labelId = id + "label",
    valueId = id + "value";
  const options: PlatformOption[] = game.platformInfo?.length
    ? game.platformInfo
    : game.platforms.map((name) => ({
        name: platformName(name),
        id: undefined,
        aliases: [name],
        retired: false,
      }));
  const logos = useBrandLogos();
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
  // One column for identities once any row has a logo; none otherwise.
  const aligned = rows.some((p) => hasLogo(platformBrand(p), logos));
  const chosen = rows.findIndex((p) => isChosen(p, copy)),
    current = options.find((p) => isChosen(p, copy));
  // Measure before paint: open on the side with room, then make sure the
  // whole list is in view without moving the trigger more than needed.
  useLayoutEffect(() => {
    const el = popover.current,
      anchor = trigger.current;
    if (!open || !el || !anchor) return;
    const sheet = anchor.closest("dialog") ?? document.documentElement,
      bounds = sheet.getBoundingClientRect(),
      box = anchor.getBoundingClientRect(),
      below = Math.min(bounds.bottom, innerHeight) - box.bottom,
      over = box.top - Math.max(bounds.top, 0);
    setAbove(below < el.offsetHeight + 8 && over > below);
  }, [open]);
  useEffect(() => {
    if (open) popover.current?.scrollIntoView({ block: "nearest" });
  }, [open, above]);
  function close(refocus = true) {
    set(false);
    search("");
    if (refocus) trigger.current?.focus({ preventScroll: true });
  }
  function pick(p: PlatformOption) {
    if (p.name !== copy.platform || copy.platformId !== p.id)
      onChange({
        ...copy,
        platform: p.name,
        platformId: p.id,
        edition: "",
        editionId: undefined,
      });
    close();
  }
  function row(i: number) {
    const list =
      popover.current?.querySelectorAll<HTMLElement>('[role="option"]');
    if (!list?.length) return;
    list[(i + list.length) % list.length].focus();
  }
  return (
    <div
      className="choose"
      onBlur={(e) => {
        if (open && !e.currentTarget.contains(e.relatedTarget as Node))
          close(false);
      }}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
      }}
    >
      <span className="picker-label" id={labelId}>
        Çıkış platformu
      </span>
      <div className="picker-anchor">
        <button
          type="button"
          className="button picker-trigger"
          aria-labelledby={`${labelId} ${valueId}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          ref={trigger}
          onClick={() => (open ? close() : set(true))}
        >
          {(current || copy.platform) && (
            <BrandIcon
              brand={platformBrand(current ?? { name: copy.platform })}
              level={2}
            />
          )}
          <span id={valueId} data-empty={!current && !copy.platform}>
            {current?.name || copy.platform || "Seç"}
            {current?.retired && <small> · Tarihsel</small>}
          </span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        {open && (
          <div
            ref={popover}
            className="picker-popover"
            data-side={above ? "above" : "below"}
            // Presses on the panel's own padding keep focus where it is.
            onMouseDown={(e) => {
              if (!(e.target as Element).closest("input, [role=option]"))
                e.preventDefault();
            }}
            onKeyDown={(e) => {
              const target = e.target as HTMLElement,
                onRow = target.getAttribute("role") === "option",
                at = onRow ? Number(target.dataset.index) : -1;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                row(onRow ? at + 1 : Math.max(0, chosen));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                if (onRow && at === 0) field.current?.focus();
                else row(onRow ? at - 1 : -1);
              } else if (onRow && (e.key === "Home" || e.key === "End")) {
                e.preventDefault();
                row(e.key === "Home" ? 0 : -1);
              } else if (onRow && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                // A real click, so the press sounds like a pointer press.
                target.click();
              } else if (
                onRow &&
                e.key.length === 1 &&
                !e.metaKey &&
                !e.ctrlKey &&
                !e.altKey
              )
                // Typing on a row goes on searching.
                field.current?.focus();
            }}
          >
            <label className="field">
              <Search size={16} aria-hidden="true" />
              <input
                ref={field}
                autoFocus
                type="search"
                aria-label="Platform ara"
                aria-controls={listId}
                value={q}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <div
              className="picker-options"
              role="listbox"
              id={listId}
              aria-labelledby={labelId}
            >
              {rows.map((p, i) => (
                <div
                  key={p.id ?? p.name}
                  role="option"
                  className="picker-option"
                  aria-selected={i === chosen}
                  tabIndex={i === Math.max(0, chosen) ? 0 : -1}
                  data-index={i}
                  onClick={() => pick(p)}
                >
                  <BrandIcon
                    brand={platformBrand(p)}
                    level={2}
                    fallback={aligned ? "space" : "none"}
                  />
                  <span>{p.name}</span>
                  {p.retired ? <small>Tarihsel</small> : <span />}
                  {i === chosen ? (
                    <Check size={16} aria-hidden="true" />
                  ) : (
                    <span />
                  )}
                </div>
              ))}
            </div>
            <p className="picker-status" role="status">
              {rows.length ? "" : "Eşleşen çıkış platformu yok."}
            </p>
          </div>
        )}
      </div>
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
