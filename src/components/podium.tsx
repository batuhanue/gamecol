"use client";
import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Award,
  Crown,
  Plus,
  Star,
  Trash2,
  Trophy,
} from "lucide-react";
import { Game, Library, moveRank } from "@/lib/model";
import Dialog from "./dialog";
export default function Podium({
  library,
  onChange,
  onOpen,
}: {
  library: Library;
  onChange: (l: Library) => void;
  onOpen: (g: Game) => void;
}) {
  const [tab, setTab] = useState("ranking"),
    [adding, setAdding] = useState(false),
    [title, setTitle] = useState(""),
    [gameId, setGameId] = useState(library.entries[0]?.game.id ?? ""),
    [year, setYear] = useState(new Date().getFullYear()),
    [filter, setFilter] = useState("all"),
    [remove, setRemove] = useState<string | null>(null);
  const ranked = library.ranking
    .map((id) => library.entries.find((e) => e.game.id === id))
    .filter((e) => !!e);
  const awards = library.awards.filter(
    (a) => filter === "all" || a.year === Number(filter),
  );
  return (
    <>
      <div className="page-heading podium-heading">
        <div>
          <span className="eyebrow">
            <Trophy size={15} /> SENİN JÜRİN. SENİN SEÇİMİN.
          </span>
          <h1>
            Podyum<span>.</span>
          </h1>
          <p>İz bırakan oyunlar, hak ettikleri yerde.</p>
        </div>
        <button
          className="button primary"
          onClick={() => setAdding(true)}
          disabled={!library.entries.length}
        >
          <Plus size={18} /> Ödül ver
        </button>
      </div>
      <div className="podium-banner glass">
        <div className="trophy-mark">
          <Crown size={48} strokeWidth={1} />
        </div>
        <div>
          <h2>En iyisini sen bilirsin.</h2>
          <p>Popüler puanların ötesinde, sana ait bir oyun hafızası.</p>
        </div>
        <div className="podium-count">
          <strong>{library.awards.length}</strong>
          <span>kişisel ödül</span>
        </div>
      </div>
      <div className="section-toolbar">
        <div className="tab-line" role="tablist" aria-label="Podyum görünümü">
          {[
            ["ranking", "Benim sıralamam"],
            ["awards", "Ödüllerim"],
            ["scores", "Puanlarım"],
          ].map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === "awards" && (
          <select
            aria-label="Ödül yılı"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">Tüm yıllar</option>
            {Array.from(new Set(library.awards.map((a) => a.year)))
              .sort((a, b) => b - a)
              .map((y) => (
                <option key={y}>{y}</option>
              ))}
          </select>
        )}
      </div>
      {!library.entries.length ? (
        <div className="empty-state">
          <Trophy />
          <h3>İlk adayın kim?</h3>
          <p>
            Koleksiyonuna bir oyun eklediğinde kendi sıralamanı
            oluşturabilirsin.
          </p>
        </div>
      ) : tab === "awards" ? (
        <div className="award-grid">
          {awards.map((a) => {
            const g = library.entries.find((e) => e.game.id === a.gameId)!.game;
            return (
              <article className="award-card glass" key={a.id}>
                <img src={g.hero} alt="" loading="lazy" />
                <div className="award-body">
                  <span className="eyebrow">{a.year} • KİŞİSEL SEÇKİ</span>
                  <Award size={34} />
                  <h3>{a.title}</h3>
                  <button className="text-button" onClick={() => onOpen(g)}>
                    {g.title}
                  </button>
                  <button
                    className="icon-button award-delete"
                    onClick={() => setRemove(a.id)}
                    aria-label={`${a.title} ödülünü kaldır`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            );
          })}
          {awards.length === 0 && (
            <div className="empty-state">
              <Award />
              <h3>Bu sahne senin.</h3>
              <p>İlk ödülünü ver, kategorinin adını kendin koy.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="rank-list">
          {(tab === "scores"
            ? [...ranked]
                .filter((e) => e.rating !== null)
                .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
            : ranked
          ).map((e, i) => (
            <article className="rank-row glass" key={e.game.id}>
              <span className={`rank-number rank-${i}`}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <button className="rank-game" onClick={() => onOpen(e.game)}>
                <img src={e.game.cover} alt="" loading="lazy" />
                <div>
                  <h3>{e.game.title}</h3>
                  <span>{e.game.genre}</span>
                </div>
              </button>
              <span className="rank-rating">
                <Star size={15} />
                {e.rating?.toFixed(1) ?? "—"}
              </span>
              {tab === "ranking" && (
                <div className="rank-controls">
                  <button
                    className="icon-button"
                    aria-label={`${e.game.title} yukarı`}
                    disabled={i === 0}
                    onClick={() =>
                      onChange({
                        ...library,
                        ranking: moveRank(library.ranking, e.game.id, -1),
                      })
                    }
                  >
                    <ArrowUp size={17} />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`${e.game.title} aşağı`}
                    disabled={i === ranked.length - 1}
                    onClick={() =>
                      onChange({
                        ...library,
                        ranking: moveRank(library.ranking, e.game.id, 1),
                      })
                    }
                  >
                    <ArrowDown size={17} />
                  </button>
                </div>
              )}
            </article>
          ))}
          {tab === "scores" && ranked.every((e) => e.rating === null) && (
            <div className="empty-state">
              <Star />
              <h3>Henüz puan yok.</h3>
              <p>Bir oyunun Deneyimim sekmesinden puan ver.</p>
            </div>
          )}
        </div>
      )}
      {adding && (
        <Dialog title="Yeni kişisel ödül" onClose={() => setAdding(false)}>
          <form
            className="settings-content"
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim() || !gameId) return;
              onChange({
                ...library,
                awards: [
                  ...library.awards,
                  {
                    id: crypto.randomUUID(),
                    title: title.trim(),
                    gameId,
                    year,
                  },
                ],
              });
              setAdding(false);
              setTitle("");
              setTab("awards");
            }}
          >
            <span className="eyebrow">SAHNE SENİN</span>
            <h2>Bir oyunu taçlandır.</h2>
            <label>
              Ödülün adı
              <input
                required
                maxLength={70}
                placeholder="Örn. En güzel kaybolduğum dünya"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              Kazanan oyun
              <select
                value={gameId}
                required
                onChange={(e) => setGameId(e.target.value)}
              >
                {library.entries.map((e) => (
                  <option key={e.game.id} value={e.game.id}>
                    {e.game.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ödül yılı
              <input
                type="number"
                min="1970"
                max="2100"
                required
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
              />
            </label>
            <button className="button primary" type="submit">
              <Trophy size={18} /> Ödülü ver
            </button>
          </form>
        </Dialog>
      )}
      {remove && (
        <Dialog title="Ödülü kaldır" onClose={() => setRemove(null)}>
          <div className="settings-content">
            <h2>Ödül kaldırılsın mı?</h2>
            <p className="muted">Oyun koleksiyonunda kalmaya devam eder.</p>
            <div className="button-row">
              <button
                className="button primary"
                onClick={() => {
                  onChange({
                    ...library,
                    awards: library.awards.filter((a) => a.id !== remove),
                  });
                  setRemove(null);
                }}
              >
                Ödülü kaldır
              </button>
              <button className="button glass" onClick={() => setRemove(null)}>
                Vazgeç
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
