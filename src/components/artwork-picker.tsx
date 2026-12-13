"use client";
import { useState } from "react";
import type { Artwork, Game } from "@/lib/model";
import type {
  ArtworkImage,
  ArtworkCandidate,
  ArtKind,
} from "@/lib/steamgriddb-client";
const labels: Record<ArtKind, string> = {
  hero: "Hero",
  logo: "Logo",
  cover: "Dikey kapak",
  landscape: "Yatay kapak",
  icon: "Simge",
};
export default function ArtworkPicker({
  game,
  value,
  onChange,
}: {
  game: Game;
  value?: Artwork;
  onChange: (a: Artwork | undefined) => void;
}) {
  const [candidates, setCandidates] = useState<ArtworkCandidate[]>([]),
    [match, setMatch] = useState<number | null>(value?.steamGridId ?? null),
    [images, setImages] = useState<ArtworkImage[]>([]),
    [kind, setKind] = useState<ArtKind>("hero"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [searched, setSearched] = useState(false);
  async function request(params: URLSearchParams) {
    const r = await fetch("/api/artwork?" + params);
    const b = await r.json();
    if (!r.ok) throw new Error(b.error);
    return b;
  }
  async function search() {
    setBusy(true);
    setError("");
    setImages([]);
    try {
      const b = await request(
        new URLSearchParams(
          game.igdbId ? { igdb: String(game.igdbId) } : { title: game.title },
        ),
      );
      const list: ArtworkCandidate[] = b.candidates ?? [];
      if (b.match && !list.some((c) => c.id === b.match.id))
        list.unshift(b.match);
      setCandidates(list);
      setSearched(true);
      if (b.match) setMatch(b.match.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function load(id: number, k: ArtKind) {
    setBusy(true);
    setError("");
    setImages([]);
    try {
      const b = await request(new URLSearchParams({ id: String(id), kind: k }));
      setImages(b.images);
      setKind(k);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="artwork-picker">
      <h3>Görsel kimlik</h3>
      <p className="muted">
        SteamGridDB görsellerini seç. Katalogdaki orijinal bilgilerin değişmez.
        Seçimler oyunla birlikte kaydedilir.
      </p>
      <div className="button-row">
        <button className="button glass" disabled={busy} onClick={search}>
          Görsel sağlayıcısında eşleştir
        </button>
        {value && (
          <button
            className="text-button"
            onClick={() => {
              onChange(undefined);
              setMatch(null);
              setImages([]);
            }}
          >
            Varsayılan görsellere dön
          </button>
        )}
      </div>
      {searched && (
        <label>
          Doğru oyunu ve sürümü seç
          <select
            value={match ?? ""}
            disabled={busy}
            onChange={(e) => {
              setMatch(Number(e.target.value) || null);
              setImages([]);
            }}
          >
            <option value="">Eşleşme seç</option>
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.release_date
                  ? ` · ${new Date(c.release_date * 1000).getUTCFullYear()}`
                  : ""}
              </option>
            ))}
          </select>
        </label>
      )}
      {match && (
        <>
          <div className="button-row">
            {(Object.keys(labels) as ArtKind[]).map((k) => (
              <button
                key={k}
                className={`chip ${kind === k ? "selected" : ""}`}
                disabled={busy}
                onClick={() => load(match, k)}
              >
                {labels[k]}
              </button>
            ))}
          </div>
          {value && value.steamGridId !== match && (
            <p className="muted small">
              Yeni eşleşmeden bir görsel seçersen önceki sağlayıcı seçimi
              değiştirilir.
            </p>
          )}
        </>
      )}
      {busy && <p role="status">SteamGridDB yükleniyor…</p>}
      {error && (
        <p role="alert">{error} · Katalog görsellerini kullanabilirsin.</p>
      )}
      <div className="artwork-options">
        {images.map((i) => (
          <button
            key={i.id}
            aria-label={`${labels[kind]} ${i.id} seç`}
            aria-pressed={value?.[kind] === i.url}
            onClick={() => {
              if (!match) return;
              onChange({
                ...(value?.steamGridId === match ? value : undefined),
                steamGridId: match,
                [kind]: i.url,
              });
            }}
          >
            <img
              src={i.thumb ?? i.url}
              alt={`${labels[kind]} ${i.width}×${i.height}`}
              loading="lazy"
            />
            <small>
              {i.style ?? "Alternatif"} · {i.width}×{i.height}
            </small>
          </button>
        ))}
      </div>
      <p className="muted small">
        <a href="https://www.steamgriddb.com/" target="_blank" rel="noreferrer">
          Görsel kaynağı: SteamGridDB ↗
        </a>
      </p>
    </div>
  );
}
