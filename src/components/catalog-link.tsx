"use client";
import CoverArt from "./cover-art";
import { useState } from "react";
import type { Game } from "@/lib/model";
export default function CatalogLink({
  game,
  onSelect,
}: {
  game: Game;
  onSelect: (g: Game) => void;
}) {
  const [query, setQuery] = useState(game.title),
    [results, setResults] = useState<Game[]>([]),
    [selection, setSelection] = useState<Game | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function search() {
    setBusy(true);
    setError("");
    setSelection(null);
    try {
      const r = await fetch(
          "/api/games?mode=live&q=" + encodeURIComponent(query),
        ),
        b = await r.json();
      if (!r.ok) throw Error(b.error);
      setResults(b.games);
      if (!b.games.length) setError("Eşleşme bulunamadı.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="info-card glass">
      <h3>Katalogdaki oyunla eşleştir</h3>
      <p className="muted small">
        Eski kayıt kimliği, inceleme, ödüller ve kopyalar korunur. Doğru oyunu
        ve sürümü sen seç.
      </p>
      <div className="inline-form">
        <input
          aria-label="Katalogda eşleşme ara"
          value={query}
          maxLength={80}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          className="button glass"
          disabled={busy || !query.trim()}
          onClick={search}
        >
          Katalogda ara
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {results.map((g) => (
        <button
          className="search-result"
          key={g.id}
          aria-pressed={selection?.id === g.id}
          onClick={() => setSelection(g)}
        >
          <CoverArt src={g.cover} />
          <div>
            <h3>{g.title}</h3>
            <p>
              {g.year ?? "Yıl bilinmiyor"} ·{" "}
              {g.platforms.slice(0, 3).join(", ")}
            </p>
          </div>
        </button>
      ))}
      {selection && (
        <button className="button primary" onClick={() => onSelect(selection)}>
          Bu sürümü eşleştir: {selection.title} ({selection.year})
        </button>
      )}
    </div>
  );
}
