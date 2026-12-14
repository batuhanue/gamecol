"use client";
import { useMemo, useState } from "react";
import { BookOpen, Plus, PenLine, Star } from "lucide-react";
import {
  allEntries,
  displayGame,
  Game,
  Library,
  statusLabels,
} from "@/lib/model";
import Community from "./community";
import Dialog from "./dialog";

export default function Reviews({
  identity,
  library,
  open,
  find,
}: {
  identity?: string | null;
  library: Library;
  open: (game: Game, tab?: "journal") => void;
  find: () => void;
}) {
  const [community, setCommunity] = useState(false);
  const [picker, setPicker] = useState(false);
  const [revealed, setRevealed] = useState<string[]>([]);
  const reviews = useMemo(
    () =>
      allEntries(library)
        .filter((e) => e.review.trim())
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [library],
  );
  const social = identity && community;
  return (
    <section className="reviews">
      <div className="review-heading">
        <h1>İncelemeler</h1>
        {!social && (
          <button
            className="button primary"
            onClick={() => (library.entries.length ? setPicker(true) : find())}
          >
            <Plus size={16} />
            {library.entries.length ? "İnceleme yaz" : "Oyun bul"}
          </button>
        )}
      </div>
      {identity && (
        <div className="segments" role="group" aria-label="İnceleme kaynağı">
          <button aria-pressed={!community} onClick={() => setCommunity(false)}>
            Yazdıklarım
          </button>
          <button aria-pressed={community} onClick={() => setCommunity(true)}>
            Topluluk
          </button>
        </div>
      )}
      {social ? (
        <Community
          uid={identity}
          games={library.entries.map((e) => e.game.title)}
        />
      ) : reviews.length ? (
        <div className="journal-grid">
          {reviews.map((e) => (
            <article className="journal-card" key={e.game.id}>
              <button
                className="journal-image"
                onClick={() => open(e.game)}
                aria-label={e.game.title + " ayrıntıları"}
              >
                <BookOpen size={22} />
                {displayGame(e.game, e).cover && (
                  <img
                    loading="lazy"
                    src={displayGame(e.game, e).cover}
                    alt=""
                    onError={(ev) => (ev.currentTarget.hidden = true)}
                  />
                )}
              </button>
              <div>
                <div className="review-meta">
                  <time dateTime={e.updatedAt}>
                    {new Date(e.updatedAt).toLocaleDateString("tr-TR", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </time>
                  <span>{statusLabels[e.status]}</span>
                  {e.rating != null && (
                    <span>
                      <Star size={14} fill="currentColor" />{" "}
                      {e.rating.toLocaleString("tr-TR")} / 10
                    </span>
                  )}
                </div>
                <h2>{e.game.title}</h2>
              </div>
              <div className="journal-body">
                {e.spoiler && !revealed.includes(e.game.id) ? (
                  <button
                    className="button"
                    onClick={() => setRevealed((old) => [...old, e.game.id])}
                  >
                    Spoiler içeriyor · İncelemeyi göster
                  </button>
                ) : (
                  <p>{e.review}</p>
                )}
                <button
                  className="button tertiary"
                  onClick={() => open(e.game, "journal")}
                >
                  <PenLine size={16} />
                  İncelemeyi düzenle
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="review-empty">
          <BookOpen size={28} />
          <h2>Henüz inceleme yazmadın.</h2>
          <p>
            {library.entries.length
              ? "İlk incelemen için koleksiyonundan bir oyun seç."
              : "İnceleme yazmak için önce koleksiyonuna bir oyun ekle."}
          </p>
        </div>
      )}
      {picker && (
        <Dialog title="İnceleme yaz" onClose={() => setPicker(false)}>
          <div className="settings-content review-picker">
            <h2>Oyun seç</h2>
            {library.entries.map((e) => (
              <button
                key={e.game.id}
                onClick={() => {
                  setPicker(false);
                  open(e.game, "journal");
                }}
              >
                {e.game.title}
                {e.review.trim() && <small> Düzenle</small>}
              </button>
            ))}
          </div>
        </Dialog>
      )}
    </section>
  );
}
