"use client";
import { useState, useRef, useLayoutEffect } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowRight,
  Check,
  Crown,
  Plus,
  Star,
  Trophy,
  Play,
  LockKeyhole,
  RotateCcw,
  Layers3,
  BookOpen,
  Palette,
  Music2,
  Gamepad2,
  Mountain,
  Heart,
  ChevronRight,
  Award,
  ChartNoAxesColumnIncreasing,
} from "lucide-react";
import {
  allEntries,
  displayGame,
  Ceremony,
  CeremonyCategory,
  Game,
  Library,
  moveRank,
} from "@/lib/model";
import {
  chooseBest,
  createCategory,
  createCeremony,
  nominate,
  removeNominee,
  reopenCategory,
  sealWinner,
  setCeremony,
  weightedScore,
  categoryTemplates,
} from "@/lib/ceremonies";
import { awardAssets, AwardType } from "@/lib/award-assets";
import Dialog from "./dialog";
export function TrophyArt({ type = "category" }: { type?: AwardType }) {
  const a = awardAssets[type];
  return (
    <img
      className={`trophy-art ${type}`}
      src={a.poster}
      decoding="async"
      alt={a.label + " — geçici kupa görseli"}
      loading="lazy"
    />
  );
}
export default function Podium({
  library,
  onChange,
  onOpen,
  rankingOnly = false,
  demo = false,
  waitingForCloud = false,
  renderDock,
}: {
  library: Library;
  onChange: (l: Library) => void;
  onOpen: (g: Game) => void;
  rankingOnly?: boolean;
  demo?: boolean;
  waitingForCloud?: boolean;
  renderDock?: (onClose: () => void) => React.ReactNode;
}) {
  const [year, setYear] = useState(new Date().getFullYear()),
    [view, setView] = useState(rankingOnly ? "ranking" : "ceremony"),
    [opened, setOpened] = useState<string | null>(null),
    [step, setStep] = useState("nomination"),
    [newTitle, setNewTitle] = useState(""),
    [criterion, setCriterion] = useState(""),
    [weight, setWeight] = useState(1),
    [candidate, setCandidate] = useState(""),
    [selected, setSelected] = useState(""),
    [reason, setReason] = useState(""),
    [bestOpen, setBestOpen] = useState(false),
    [bestGame, setBestGame] = useState(""),
    [bestReason, setBestReason] = useState(""),
    [message, setMessage] = useState("");
  const ceremony = library.ceremonies.find((c) => c.year === year),
    category = ceremony?.categories.find((c) => c.id === opened);
  const sheet = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (opened)
      sheet.current
        ?.closest("dialog")
        ?.scrollTo({ top: 0, behavior: "instant" });
  }, [opened, step]);
  const entries = allEntries(library),
    game = (id: string) => {
      const e = entries.find((e) => e.game.id === id);
      return e ? displayGame(e.game, e) : undefined;
    };
  const activeBest = library.bestHistory.find((b) => !b.endedAt),
    best = activeBest && game(activeBest.gameId);
  const winners = ceremony?.categories.filter((c) => c.winner) ?? [];
  const bestExample = demo && !best;
  function commit(c: Ceremony) {
    onChange(setCeremony(library, c));
  }
  function patch(k: CeremonyCategory) {
    if (ceremony)
      commit({
        ...ceremony,
        categories: ceremony.categories.map((c) => (c.id === k.id ? k : c)),
      });
  }
  function openCategory(k: CeremonyCategory) {
    setOpened(k.id);
    const resume =
      ceremony?.currentCategory === k.id &&
      ["nomination", "evaluation", "decision"].includes(ceremony.stage)
        ? ceremony.stage
        : "nomination";
    const nextStep = k.winner ? "reveal" : resume;
    setStep(nextStep);
    setSelected("");
    setReason(k.reason);
    if (ceremony)
      commit({
        ...ceremony,
        currentCategory: k.id,
        stage: ceremony.categories.every((c) => c.winner)
          ? "complete"
          : nextStep,
      });
  }
  function transitionStep(next: string) {
    setStep(next);
    if (
      ceremony &&
      category &&
      ["nomination", "evaluation", "decision", "reveal"].includes(next)
    ) {
      commit({
        ...ceremony,
        currentCategory: category.id,
        stage: ceremony.categories.every((c) => c.winner)
          ? "complete"
          : (next as Ceremony["stage"]),
      });
    }
  }
  function start(index?: number) {
    if (!ceremony) {
      const c = createCeremony(year);
      const target = c.categories[index ?? 0];
      c.currentCategory = target.id;
      commit(c);
      setOpened(target.id);
      setStep("nomination");
    } else {
      const k =
        (index === undefined ? undefined : ceremony.categories[index]) ??
        (ceremony.categories.find((c) => c.id === ceremony.currentCategory) ||
          ceremony.categories.find((c) => !c.winner) ||
          ceremony.categories[0]);
      if (k) openCategory(k);
    }
  }
  const nominated =
    ceremony?.categories.reduce((sum, c) => sum + c.nominees.length, 0) ?? 0;
  const evaluated =
    ceremony?.categories.reduce((sum, c) => sum + c.evaluations.length, 0) ?? 0;
  const total = ceremony?.categories.length ?? categoryTemplates.length;
  const categories =
    ceremony?.categories ??
    categoryTemplates.map((title, index) => ({
      id: "template-" + index,
      title,
      nominees: [] as string[],
      winner: null,
    }));
  const scored = library.entries.filter((e) => e.rating !== null);
  const average = scored.length
    ? (scored.reduce((sum, e) => sum + e.rating!, 0) / scored.length).toFixed(1)
    : "—";
  const icons = [
    Trophy,
    BookOpen,
    Palette,
    Music2,
    Music2,
    Gamepad2,
    Mountain,
    Heart,
  ];
  const recentAwards = winners
    .map((k) => ({
      id: k.id,
      title: k.title,
      game: game(k.winner!),
      open: () => openCategory(k),
    }))
    .concat(
      library.awards.map((a) => ({
        id: a.id,
        title: a.title,
        game: game(a.gameId),
        open: () => {
          const g = game(a.gameId);
          if (g) onOpen(g);
        },
      })),
    )
    .slice(0, 3);
  return (
    <div
      className={`podium-world ${rankingOnly ? "ranking-only" : ""} ${view === "ceremony" ? "podium-dashboard" : ""}`}
    >
      {rankingOnly ? (
        <div className="rank-overview">
          <h1>Sıralamam</h1>
          <div className="rank-level glass">
            <span>
              <Trophy size={25} />
            </span>
            <div>
              <strong>{library.ranking.length}</strong>
              <small>Sıraladığım oyun</small>
            </div>
            <progress
              value={library.ranking.length}
              max={Math.max(1, library.entries.length)}
              aria-label="Sıralanan oyunlar"
            />
          </div>
          <div className="rank-metrics">
            <div className="glass">
              <Trophy size={21} />
              <span>
                Puanladığım oyun <strong>{scored.length}</strong>
              </span>
            </div>
            <div className="glass">
              <Star size={21} />
              <span>
                Ortalama puan <strong>{average} / 10</strong>
              </span>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="ceremony-hero">
            <div className="podium-title">
              <span className="eyebrow">L U D E X</span>
              {["left", "right"].map((side) => (
                <svg
                  key={side}
                  className={"laurel " + side}
                  viewBox="0 0 60 112"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path
                    stroke="currentColor"
                    fill="none"
                    d="M50 107Q-10 62 34 5"
                  />
                  {Array.from({ length: 8 }, (_, i) => {
                    const t = (i + 0.5) / 9;
                    return (
                      <g
                        key={i}
                        transform={`translate(${50 - 120 * t + 104 * t * t} ${107 - 90 * t - 12 * t * t}) rotate(${-50 + 90 * t})`}
                      >
                        <path d="M0 0Q-10 -5 -9 -16Q-1 -11 0 0" />
                        <path d="M0 -3Q1 -10 11 -14Q8 -6 0 -3" />
                      </g>
                    );
                  })}
                </svg>
              ))}
              <h1>PODYUM</h1>
              <label className="ceremony-year">
                <span className="sr-only">Tören yılı</span>
                <input
                  aria-label="Tören yılı"
                  type="number"
                  min={1970}
                  max={2100}
                  value={year}
                  onChange={(e) =>
                    setYear(
                      Math.max(1970, Math.min(2100, Number(e.target.value))),
                    )
                  }
                />
              </label>
              <p>Senin oyun dünyanın ödül töreni.</p>
            </div>
            <img
              className="podium-stage-art"
              src={awardAssets.goty.poster}
              decoding="async"
              alt="Kristal Podyum kupası"
              fetchPriority="high"
            />
            <button
              className="button gold-button ceremony-start"
              onClick={() => start()}
            >
              <Play size={16} fill="currentColor" />
              {ceremony ? "Törene devam et" : "Töreni başlat"}
            </button>
          </div>
          {view === "ceremony" && (
            <aside className="podium-side">
              <section className="ceremony-progress glass">
                <h2>Tören İlerlemesi</h2>
                <div
                  className="ceremony-ring"
                  style={
                    {
                      "--completion": `${(winners.length / Math.max(total, 1)) * 360}deg`,
                    } as React.CSSProperties
                  }
                >
                  <strong>
                    {winners.length} <small>/ {total}</small>
                  </strong>
                  <span>Ödül verildi</span>
                </div>
                <progress
                  aria-label="Verilen ödüller"
                  value={winners.length}
                  max={Math.max(total, 1)}
                />
                <div className="ceremony-counts">
                  <span>
                    <Layers3 size={16} /> Adaylar <b>{nominated}</b>
                  </span>
                  <span>
                    <Star size={16} /> Değerlendirmeler <b>{evaluated}</b>
                  </span>
                  <span>
                    <Award size={16} /> Verilen Ödüller <b>{winners.length}</b>
                  </span>
                </div>
              </section>
              <section className="recent-podium glass">
                <button
                  className="text-button"
                  onClick={() => setView("archive")}
                >
                  Son Ödüller <ArrowRight size={16} />
                </button>
                {recentAwards.length ? (
                  recentAwards.map((a) => (
                    <button
                      className="recent-award"
                      key={a.id}
                      onClick={a.open}
                    >
                      {a.game?.cover && (
                        <img src={a.game.cover} alt="" loading="lazy" />
                      )}
                      <span>
                        <strong>{a.title}</strong>
                        <small>{a.game?.title}</small>
                      </span>
                      <Trophy size={16} />
                    </button>
                  ))
                ) : (
                  <p className="muted small">Henüz ödül verilmedi.</p>
                )}
              </section>
            </aside>
          )}
          {view === "ceremony" && (
            <div className="podium-workflow">
              {[
                {
                  title: "Adayları Belirle",
                  hint: "Oyunlarını seç",
                  icon: Layers3,
                  step: "nomination",
                },
                {
                  title: "Değerlendir",
                  hint: "Kriterlerine göre puan ver",
                  icon: Star,
                  step: "evaluation",
                },
                {
                  title: "Ödülleri Ver",
                  hint: "Kazananlarını açıkla",
                  icon: Trophy,
                  step: "decision",
                },
              ].map(({ title, hint, icon: Icon, step: next }) => (
                <button
                  key={next}
                  className="glass"
                  onClick={() => {
                    const k =
                      ceremony?.categories.find(
                        (c) => c.id === ceremony.currentCategory,
                      ) ?? ceremony?.categories[0];
                    if (!ceremony || !k) {
                      start();
                      return;
                    }
                    setOpened(k.id);
                    setSelected("");
                    setReason(k.reason);
                    setStep(next);
                    commit({
                      ...ceremony,
                      currentCategory: k.id,
                      stage:
                        ceremony.stage === "complete"
                          ? "complete"
                          : (next as Ceremony["stage"]),
                    });
                  }}
                >
                  <Icon size={22} />
                  <span>
                    <strong>{title}</strong>
                    <small>{hint}</small>
                  </span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <div className="tab-line" role="tablist" aria-label="Podyum görünümü">
        {[
          ["ceremony", "Törenim"],
          ["ranking", "Benim sıralamam"],
          ["scores", "Puanlarım"],
          ["archive", "Ödül arşivi"],
        ]
          .filter(([id]) => !rankingOnly || id === "ranking" || id === "scores")
          .map(([id, label]) => (
            <button
              role="tab"
              key={id}
              aria-selected={view === id}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
      </div>
      {view === "ceremony" && (
        <>
          <section
            className={`best-card glass ${best || bestExample ? "has-best-art" : ""}`}
          >
            <div>
              <span className="eyebrow">
                B E S T F O R M E {bestExample && " · ÖRNEK"}
              </span>
              <h2>
                {best?.title ||
                  (bestExample
                    ? "Grand Theft Auto: San Andreas"
                    : "Bazı oyunların yeri başkadır.")}
              </h2>
              <p>
                {activeBest?.reason ||
                  (bestExample
                    ? "Tüm zamanların en iyisi."
                    : "Yıllardan ve puanlardan bağımsız, yalnızca senin seçimin.")}
              </p>
              <button
                className="button glass"
                onClick={() => setBestOpen(true)}
              >
                {best ? "Seçimimi değiştir" : "Kendi efsaneni seç"}
                <ArrowRight size={16} />
              </button>
              {best && (
                <button className="text-button" onClick={() => onOpen(best)}>
                  Oyuna git
                </button>
              )}
            </div>
            {(best || bestExample) && (
              <img
                className="best-game-art"
                src={
                  best
                    ? best.hero || best.cover
                    : "/awards/podium-best-example.webp"
                }
                alt=""
                loading="lazy"
              />
            )}
            {!best && !bestExample && <TrophyArt type="best-for-me" />}
          </section>
          <div className="section-heading">
            <h2>Ödül kategorileri</h2>
            <span>{total} kategori</span>
          </div>
          <div className="category-grid">
            {categories.map((k, index) => {
              const Icon = icons[index % icons.length];
              const nomineeId = k.winner ?? k.nominees[0];
              const artwork = nomineeId ? game(nomineeId)?.hero : undefined;
              return (
                <button
                  key={k.id}
                  className={`category-tile glass ${index === 0 ? "first-category" : ""} ${k.winner ? "sealed" : ""}`}
                  onClick={() => start(index)}
                >
                  {artwork && (
                    <img
                      className="category-art"
                      src={artwork}
                      alt=""
                      loading="lazy"
                    />
                  )}
                  <Icon size={24} />
                  <strong>{k.title}</strong>
                  <small>
                    {k.winner
                      ? "Ödül verildi"
                      : k.nominees.length
                        ? `${k.nominees.length} aday`
                        : "Aday belirle"}
                  </small>
                </button>
              );
            })}
          </div>
          {ceremony && (
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (newTitle.trim()) {
                  commit({
                    ...ceremony,
                    categories: [
                      ...ceremony.categories,
                      createCategory(newTitle),
                    ],
                  });
                  setNewTitle("");
                }
              }}
            >
              <input
                aria-label="Yeni kategori adı"
                placeholder="Sana özel bir kategori…"
                maxLength={70}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
              />
              <button className="button glass">
                <Plus size={18} />
                Kategori ekle
              </button>
            </form>
          )}
        </>
      )}
      {(view === "ranking" || view === "scores") && (
        <div className="rank-list">
          {(view === "scores"
            ? [...library.entries]
                .filter((e) => e.rating !== null)
                .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
            : library.ranking.map(
                (id) => library.entries.find((e) => e.game.id === id)!,
              )
          ).map((e, i) => (
            <article className="rank-row glass" key={e.game.id}>
              <span className="rank-number">
                {String(i + 1).padStart(2, "0")}
              </span>
              <button className="rank-game" onClick={() => onOpen(e.game)}>
                <img src={displayGame(e.game, e).cover} alt="" loading="lazy" />
                <div>
                  <h3>{e.game.title}</h3>
                  <span>{e.game.genre}</span>
                </div>
              </button>
              <span className="rank-rating">
                <Star size={15} />
                {e.rating?.toFixed(1) ?? "—"}
              </span>
              {view === "ranking" && (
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
                    disabled={i === library.ranking.length - 1}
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
        </div>
      )}
      {view === "archive" && (
        <div className="award-archive">
          <h2>Yıllar geçer. Hikâyeler kalır.</h2>
          {[...library.ceremonies]
            .sort((a, b) => b.year - a.year)
            .map((c) => (
              <section key={c.id}>
                <button
                  className="text-button"
                  onClick={() => {
                    setYear(c.year);
                    setView("ceremony");
                  }}
                >
                  <h3>Podyum {c.year} ↗</h3>
                </button>
                {c.categories
                  .filter((k) => k.winner)
                  .map((k) => (
                    <article className="archive-row glass" key={k.id}>
                      <TrophyArt type={k.type} />
                      <div>
                        <span>{k.title}</span>
                        <button
                          className="text-button"
                          onClick={() => {
                            const g = game(k.winner!);
                            if (g) onOpen(g);
                          }}
                        >
                          {game(k.winner!)?.title}
                        </button>
                        <p>{k.reason}</p>
                        <small>
                          {k.sealedAt?.slice(0, 10)} · {k.revisions.length}{" "}
                          önceki karar
                        </small>
                        {k.revisions.map((r, i) => (
                          <p key={i} className="muted small">
                            Önceki: {game(r.gameId)?.title} ·{" "}
                            {r.sealedAt.slice(0, 10)} · {r.reason}
                          </p>
                        ))}
                      </div>
                    </article>
                  ))}
              </section>
            ))}
          <h3>Best for Me geçmişi</h3>
          {library.bestHistory.length === 0 && (
            <p className="muted">Henüz bir seçim yapmadın.</p>
          )}
          {[...library.bestHistory].reverse().map((b) => (
            <article className="info-card glass" key={b.id}>
              <h3>{game(b.gameId)?.title}</h3>
              <p>{b.reason}</p>
              <small>
                {b.selectedAt.slice(0, 10)} —{" "}
                {b.endedAt?.slice(0, 10) || "Güncel seçim"}
              </small>
            </article>
          ))}
          {library.awards.length > 0 && (
            <>
              <h3>Önceki sürümden korunan ödüller</h3>
              {library.awards.map((a) => (
                <p key={a.id}>
                  {a.year} · {a.title} — {game(a.gameId)?.title}
                </p>
              ))}
            </>
          )}
        </div>
      )}
      {category && ceremony && (
        <Dialog
          title={`${category.title} — Podyum ${year}`}
          variant="ceremony-dialog"
          back
          onClose={() => setOpened(null)}
          wide
        >
          <div ref={sheet} className={`ceremony-sheet step-${step}`}>
            <div className="ceremony-mobile-title">Podyum {year}</div>
            <div className="ceremony-segments" aria-hidden="true">
              {ceremony.categories.map((k, i) => (
                <i
                  key={k.id}
                  className={
                    i <= ceremony.categories.indexOf(category) ? "current" : ""
                  }
                />
              ))}
            </div>
            <span className="eyebrow">
              PODYUM {year} · KATEGORİ{" "}
              {ceremony.categories.indexOf(category) + 1} /{" "}
              {ceremony.categories.length}
            </span>
            <h2>{category.title}</h2>
            <div
              className="tab-line"
              role="tablist"
              aria-label="Tören adımları"
            >
              {[
                ["nomination", "Adaylar"],
                ["evaluation", "Değerlendir"],
                ["decision", "Karar"],
                ["reveal", "Ödül"],
              ].map(([id, title]) => (
                <button
                  role="tab"
                  key={id}
                  aria-selected={step === id}
                  disabled={id === "reveal" && !category.winner}
                  onClick={() => transitionStep(id)}
                >
                  {title}
                </button>
              ))}
            </div>
            {step === "nomination" && (
              <>
                <p className="muted">
                  Çıkış yılı önemli değil; bu yıl sende iz bırakan oyunları seç.
                </p>
                <label>
                  Kategori adı
                  <input
                    value={category.title}
                    maxLength={70}
                    disabled={!!category.sealedAt}
                    onChange={(e) => {
                      if (e.target.value.trim())
                        patch({ ...category, title: e.target.value });
                    }}
                  />
                </label>
                <h3>Adaylar ({category.nominees.length})</h3>
                <div className="nominee-list">
                  {category.nominees.map((id, i) => {
                    const g = game(id);
                    return (
                      <article className="nominee glass" key={id}>
                        {g && <img src={g.hero || g.cover} alt="" />}
                        <strong>{g?.title}</strong>
                        <button
                          className="icon-button"
                          aria-label={`${g?.title} adayını yukarı taşı`}
                          disabled={!!category.sealedAt || i === 0}
                          onClick={() =>
                            patch({
                              ...category,
                              nominees: moveRank(category.nominees, id, -1),
                            })
                          }
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button
                          className="text-button"
                          disabled={!!category.sealedAt}
                          onClick={() => patch(removeNominee(category, id))}
                        >
                          Çıkar
                        </button>
                      </article>
                    );
                  })}
                </div>
                <form
                  className="inline-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (candidate) {
                      patch(nominate(category, candidate));
                      setCandidate("");
                    }
                  }}
                >
                  <select
                    aria-label="Aday oyun"
                    required
                    value={candidate}
                    disabled={!!category.sealedAt}
                    onChange={(e) => setCandidate(e.target.value)}
                  >
                    <option value="">Koleksiyonundan seç</option>
                    {library.entries
                      .filter((e) => !category.nominees.includes(e.game.id))
                      .map((e) => (
                        <option key={e.game.id} value={e.game.id}>
                          {e.game.title}
                        </option>
                      ))}
                  </select>
                  <button
                    className="button glass"
                    disabled={!candidate || !!category.sealedAt}
                  >
                    <Plus size={16} />
                    Aday ekle
                  </button>
                </form>
                <button
                  className="button gold-button"
                  onClick={() => transitionStep("evaluation")}
                >
                  Değerlendirmeye geç
                  <ArrowRight size={17} />
                </button>
              </>
            )}
            {step === "evaluation" && (
              <>
                <p className="muted">
                  Kriterler isteğe bağlı. Ağırlıklı puan = puan × ağırlık
                  toplamı / ağırlık toplamı. Puanlar kazananı otomatik seçmez.
                </p>
                {category.criteria.map((r) => (
                  <div className="setting-row" key={r.id}>
                    <span>
                      {r.name} · ağırlık {r.weight}
                    </span>
                    <button
                      className="text-button"
                      disabled={!!category.sealedAt}
                      onClick={() =>
                        patch({
                          ...category,
                          criteria: category.criteria.filter(
                            (c) => c.id !== r.id,
                          ),
                          evaluations: category.evaluations.filter(
                            (e) => e.criterionId !== r.id,
                          ),
                        })
                      }
                    >
                      Kriteri kaldır
                    </button>
                  </div>
                ))}
                <form
                  className="inline-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (criterion.trim()) {
                      patch({
                        ...category,
                        criteria: [
                          ...category.criteria,
                          {
                            id: crypto.randomUUID(),
                            name: criterion.trim(),
                            weight,
                          },
                        ],
                      });
                      setCriterion("");
                    }
                  }}
                >
                  <input
                    aria-label="Kriter adı"
                    placeholder="Örn. Dünya tasarımı"
                    maxLength={100}
                    required
                    value={criterion}
                    disabled={!!category.sealedAt}
                    onChange={(e) => setCriterion(e.target.value)}
                  />
                  <input
                    aria-label="Kriter ağırlığı"
                    type="number"
                    min={1}
                    max={100}
                    value={weight}
                    onChange={(e) => setWeight(Number(e.target.value))}
                  />
                  <button
                    className="button glass"
                    disabled={!!category.sealedAt}
                  >
                    Kriter ekle
                  </button>
                </form>
                {category.nominees.map((id) => (
                  <div className="info-card glass" key={id}>
                    <h3>
                      {game(id)?.title}
                      <span className="muted">
                        {" "}
                        ·{" "}
                        {weightedScore(category, id)?.toFixed(2) ??
                          "Puanlanmadı"}
                      </span>
                    </h3>
                    <div className="form-grid">
                      {category.criteria.map((r) => (
                        <label key={r.id}>
                          {r.name}
                          <input
                            type="number"
                            min={0}
                            max={10}
                            step={0.1}
                            disabled={!!category.sealedAt}
                            value={
                              category.evaluations.find(
                                (e) =>
                                  e.gameId === id && e.criterionId === r.id,
                              )?.score ?? ""
                            }
                            onChange={(e) =>
                              patch({
                                ...category,
                                evaluations: [
                                  ...category.evaluations.filter(
                                    (v) =>
                                      !(
                                        v.gameId === id &&
                                        v.criterionId === r.id
                                      ),
                                  ),
                                  ...(e.target.value === ""
                                    ? []
                                    : [
                                        {
                                          gameId: id,
                                          criterionId: r.id,
                                          score: Math.max(
                                            0,
                                            Math.min(
                                              10,
                                              Number(e.target.value),
                                            ),
                                          ),
                                        },
                                      ]),
                                ],
                              })
                            }
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
                <label>
                  Jüri notlarım
                  <textarea
                    maxLength={5000}
                    value={category.notes}
                    disabled={!!category.sealedAt}
                    onChange={(e) =>
                      patch({ ...category, notes: e.target.value })
                    }
                  />
                </label>
                <button
                  className="button gold-button"
                  onClick={() => transitionStep("decision")}
                >
                  Kararımı ver
                  <ArrowRight size={17} />
                </button>
              </>
            )}
            {step === "decision" &&
              (category.winner ? (
                <div className="info-card glass">
                  <LockKeyhole />
                  <h3>Kararın mühürlendi.</h3>
                  <p>{game(category.winner)?.title}</p>
                  <button
                    className="button glass"
                    onClick={() => {
                      if (
                        confirm(
                          "Önceki karar arşivde korunarak düzenleme açılsın mı?",
                        )
                      ) {
                        commit({
                          ...ceremony,
                          stage: "nomination",
                          currentCategory: category.id,
                          categories: ceremony.categories.map((c) =>
                            c.id === category.id ? reopenCategory(category) : c,
                          ),
                        });
                        setSelected("");
                        setStep("nomination");
                      }
                    }}
                  >
                    <RotateCcw size={16} />
                    Kararı düzelt
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!selected) return;
                    const k = sealWinner(category, selected, reason);
                    const categories = ceremony.categories.map((c) =>
                      c.id === k.id ? k : c,
                    );
                    commit({
                      ...ceremony,
                      categories,
                      stage: categories.every((c) => c.winner)
                        ? "complete"
                        : "reveal",
                    });
                    setStep("reveal");
                  }}
                >
                  <label>
                    Kazanan oyun
                    <select
                      required
                      value={selected}
                      onChange={(e) => setSelected(e.target.value)}
                    >
                      <option value="">Nihai seçimini yap</option>
                      {category.nominees.map((id) => (
                        <option key={id} value={id}>
                          {game(id)?.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Kararımın gerekçesi
                    <textarea
                      maxLength={5000}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <p className="muted">
                    Mühürlediğinde kararın, gerekçen ve tarih arşive kaydedilir.
                  </p>
                  <button className="button gold-button" disabled={!selected}>
                    <LockKeyhole size={16} />
                    Kararı mühürle ve açıkla
                  </button>
                </form>
              ))}
            {step === "reveal" && category.winner && (
              <div className="winner-stage">
                {game(category.winner)?.hero && (
                  <img
                    className="winner-stage-bg"
                    src={game(category.winner)!.hero}
                    alt=""
                  />
                )}
                <span className="eyebrow winner-label">KAZANAN</span>
                <h2>{game(category.winner)?.title}</h2>
                <TrophyArt type={category.type} />
                <p>{category.reason}</p>
                <span className="tag">
                  <Check size={14} />{" "}
                  {waitingForCloud ? "Ödül taslağı" : "Ödül kaydedildi"}
                </span>
                <button
                  className="button gold-button"
                  onClick={() => {
                    const next = ceremony.categories.find((c) => !c.winner);
                    if (next) openCategory(next);
                    else setOpened(null);
                  }}
                >
                  Sonraki kategori
                  <ArrowRight size={17} />
                </button>
              </div>
            )}
            <button className="text-button" onClick={() => setOpened(null)}>
              Törene sonra devam et
            </button>
          </div>
          {renderDock?.(() => setOpened(null))}
        </Dialog>
      )}
      {bestOpen && (
        <Dialog
          title="Best for Me"
          variant="best-sheet"
          onClose={() => {
            setBestOpen(false);
            setMessage("");
          }}
        >
          <form
            className="settings-content best-dialog"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                onChange(chooseBest(library, bestGame, bestReason));
                setBestOpen(false);
                setBestReason("");
                setMessage("");
              } catch (err) {
                setMessage((err as Error).message);
              }
            }}
          >
            <TrophyArt type="best-for-me" />
            <span className="eyebrow">TÜM ZAMANLARIN EN İYİSİ</span>
            <h2>Best for Me</h2>
            <p>
              Tek bir oyun. Sana ait bir hikâye. Seçimini değiştirirsen önceki
              oyun ve gerekçen geçmişte korunur.
            </p>
            <label>
              Hayatımda yeri ayrı olan oyun
              <select
                required
                value={bestGame}
                onChange={(e) => setBestGame(e.target.value)}
              >
                <option value="">Oyununu seç</option>
                {library.entries.map((e) => (
                  <option key={e.game.id} value={e.game.id}>
                    {e.game.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Neden bu oyun?
              <textarea
                maxLength={5000}
                value={bestReason}
                onChange={(e) => setBestReason(e.target.value)}
              />
            </label>
            <button className="button gold-button" disabled={!bestGame}>
              <Crown size={18} />
              Seçimimi onayla
            </button>
            {message && <p role="alert">{message}</p>}
          </form>
        </Dialog>
      )}
    </div>
  );
}
