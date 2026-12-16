"use client";
import { memo, useState } from "react";
import {
  Heart,
  MessageCircle,
  Send,
  Star,
  MoreHorizontal,
  Trophy,
} from "lucide-react";
import Dialog from "./dialog";
import CoverArt from "./cover-art";
import {
  publicArt,
  relativeTime,
  score,
  type Author,
  type Comment,
  type GameRef,
  type Post,
} from "@/lib/community";
import { statusLabels } from "@/lib/model";

export function hue(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}
export function Avatar({
  author,
  size = "md",
  onOpen,
}: {
  author: Author;
  size?: "sm" | "md" | "lg";
  onOpen?: () => void;
}) {
  const initials = author.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toLocaleUpperCase("tr-TR"))
    .join("");
  const face = (
    <span
      className="person"
      data-size={size}
      style={
        { "--hue": hue(author.handle ?? author.name) } as React.CSSProperties
      }
      aria-hidden
    >
      {initials || "L"}
    </span>
  );
  return onOpen && author.handle ? (
    <button
      className="person-button"
      onClick={onOpen}
      aria-label={author.name + " profili"}
    >
      {face}
    </button>
  ) : (
    face
  );
}

export function Scene({ game }: { game: GameRef }) {
  const cover = publicArt(game.cover);
  const hero =
    publicArt(game.hero) ??
    (cover?.startsWith("/art/")
      ? cover.replace("-cover.", "-hero.")
      : undefined);
  return <CoverArt src={hero ?? cover} fallback={cover} large />;
}
export function GameCard({
  game,
  meta,
  aside,
  large = false,
  onOpen,
}: {
  game: GameRef;
  meta?: string;
  aside?: React.ReactNode;
  large?: boolean;
  onOpen?: () => void;
}) {
  const framing = { "--crop": (game.focus ?? 50) + "%" } as React.CSSProperties;
  const body = (
    <>
      {large ? <Scene game={game} /> : <CoverArt src={publicArt(game.cover)} />}
      <span className="post-game-text">
        <b>{game.title}</b>
        {(meta || game.year) && <small>{meta ?? game.year}</small>}
      </span>
      {aside}
    </>
  );
  return onOpen ? (
    <button
      className="post-game"
      style={framing}
      data-large={large || undefined}
      onClick={onOpen}
      aria-label={game.title + " ayrıntıları"}
    >
      {body}
    </button>
  ) : (
    <div className="post-game" style={framing} data-large={large || undefined}>
      {body}
    </div>
  );
}

function lead(p: Post) {
  switch (p.kind) {
    case "add":
      return p.payload.status === "wishlist"
        ? "İstek listesine ekledi"
        : "Koleksiyonuna ekledi";
    case "rating":
      return "Puan verdi";
    case "bulk":
      return `Koleksiyonuna ${p.payload.count} oyun ekledi`;
    case "best":
      return "Best for Me seçimini yaptı";
    default:
      return null;
  }
}

type Props = {
  post: Post;
  canWrite: boolean;
  onAuthor: (handle: string) => void;
  onGame: (game: GameRef) => (() => void) | undefined;
  onLike: (post: Post) => void;
  onRemove: (post: Post) => void;
  loadComments: (post: Post) => Promise<Comment[]>;
  sendComment: (post: Post, body: string) => Promise<Comment[]>;
  removeComment: (post: Post, c: Comment) => Promise<void>;
};

export const PostCard = memo(function PostCard({
  post: p,
  canWrite,
  onAuthor,
  onGame,
  onLike,
  onRemove,
  loadComments,
  sendComment,
  removeComment,
}: Props) {
  const [detail, showDetail] = useState(false);
  const [thread, setThread] = useState<Comment[] | null>(null),
    [open, setOpen] = useState(false),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [options, menu] = useState(false),
    [confirm, setConfirm] = useState(false),
    [error, setError] = useState("");
  const toAuthor = p.author.handle
    ? () => onAuthor(p.author.handle!)
    : undefined;
  const label = lead(p);
  const count = thread?.length ?? p.comments;
  async function toggleThread() {
    const next = !open;
    setOpen(next);
    setError("");
    if (next && !thread)
      try {
        setThread(await loadComments(p));
      } catch (e) {
        setError((e as Error).message);
      }
  }
  const content = (
    <>
      {" "}
      {label && <p className="post-lead">{label}</p>}
      {p.body && (
        <p className={p.game ? "post-text" : "post-text text-square"}>
          {p.body}
        </p>
      )}
      {p.kind === "bulk" && p.payload.games?.length ? (
        <ul className="post-strip" aria-label="Eklenen oyunlar">
          {p.payload.games.map((g) => (
            <li key={g.id} title={g.title}>
              {onGame(g) ? (
                <button onClick={onGame(g)}>
                  <CoverArt src={publicArt(g.cover)} alt={g.title} />
                </button>
              ) : (
                <CoverArt src={publicArt(g.cover)} alt={g.title} />
              )}
            </li>
          ))}
        </ul>
      ) : p.game ? (
        <GameCard
          game={p.game}
          large
          onOpen={detail ? undefined : onGame(p.game)}
          meta={
            p.kind === "add" && p.payload.status
              ? statusLabels[p.payload.status]
              : undefined
          }
          aside={
            p.kind === "rating" && p.payload.rating != null ? (
              <span className="post-score" aria-label="Puan">
                <Star size={16} fill="currentColor" aria-hidden />
                {score(p.payload.rating)}
              </span>
            ) : p.kind === "best" ? (
              <Trophy className="post-trophy" size={20} aria-hidden />
            ) : undefined
          }
        />
      ) : null}
      {p.kind === "best" && p.payload.reason && (
        <blockquote className="post-quote">{p.payload.reason}</blockquote>
      )}
    </>
  );
  const discussion = (
    <div className="post-thread">
      <h3>Yorumlar</h3>
      {thread?.length === 0 && <p>Henüz yorum yok.</p>}
      {error && <p role="alert">{error}</p>}
      {thread === null && !error && (
        <p className="muted small">Yorumlar yükleniyor…</p>
      )}
      {thread?.map((c) => (
        <div className="comment" key={c.id}>
          <Avatar
            author={c.author}
            size="sm"
            onOpen={
              c.author.handle ? () => onAuthor(c.author.handle!) : undefined
            }
          />
          <p>
            <b>{c.author.name}</b> {c.body}
            <small>
              {relativeTime(c.createdAt)}
              {c.mine && (
                <button
                  className="text-button"
                  onClick={async () => {
                    try {
                      await removeComment(p, c);
                    } catch (e) {
                      setError((e as Error).message);
                      return;
                    }
                    setThread((t) => t?.filter((x) => x.id !== c.id) ?? t);
                  }}
                >
                  Sil
                </button>
              )}
            </small>
          </p>
        </div>
      ))}
      {canWrite && (
        <form
          className="comment-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!draft.trim() || busy) return;
            setBusy(true);
            setError("");
            try {
              setThread(await sendComment(p, draft.trim()));
              setDraft("");
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <input
            value={draft}
            maxLength={600}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Yorum yaz…"
            aria-label="Yorum yaz"
          />
          <button
            className="icon-button"
            aria-label="Yorumu gönder"
            disabled={busy || !draft.trim()}
          >
            <Send size={17} />
          </button>
        </form>
      )}
    </div>
  );
  return (
    <article className="post" data-kind={p.kind}>
      <Avatar author={p.author} onOpen={toAuthor} />
      <div className="post-main">
        <header className="post-head">
          {toAuthor ? (
            <button className="post-name" onClick={toAuthor}>
              {p.author.name}
            </button>
          ) : (
            <b className="post-name">{p.author.name}</b>
          )}
          {p.author.handle && <span>@{p.author.handle}</span>}
          <span aria-hidden>·</span>
          <button
            className="post-time"
            aria-label="Gönderi ayrıntıları"
            aria-haspopup="dialog"
            onClick={() => {
              showDetail(true);
              if (!open) void toggleThread();
            }}
          >
            <time
              dateTime={p.createdAt}
              title={new Date(p.createdAt).toLocaleString("tr-TR")}
            >
              {relativeTime(p.createdAt)}
            </time>
          </button>
        </header>
        {content}{" "}
        <footer className="post-actions">
          <button
            aria-pressed={p.liked}
            aria-label={`Beğen, ${p.likes} beğeni`}
            onClick={() => onLike(p)}
            disabled={!canWrite}
          >
            <Heart size={18} fill={p.liked ? "currentColor" : "none"} />
            <span>{p.likes || ""}</span>
          </button>
          <button
            aria-expanded={open}
            aria-label={`Yorumlar, ${count} yorum`}
            onClick={toggleThread}
          >
            <MessageCircle size={18} />
            <span>{count || ""}</span>
          </button>
          {p.mine &&
            (confirm ? (
              <span className="post-confirm">
                Silinsin mi?
                <button className="text-button" onClick={() => onRemove(p)}>
                  Sil
                </button>
                <button
                  className="text-button"
                  onClick={() => setConfirm(false)}
                >
                  Vazgeç
                </button>
              </span>
            ) : (
              <button
                aria-label="Gönderi seçenekleri"
                aria-expanded={options}
                onClick={() => menu(!options)}
              >
                <MoreHorizontal size={17} />
              </button>
            ))}
        </footer>
        {options && !confirm && p.mine && (
          <div className="post-menu">
            <button
              onClick={() => {
                menu(false);
                setConfirm(true);
              }}
            >
              Gönderiyi sil
            </button>
            <button onClick={() => menu(false)}>Vazgeç</button>
          </div>
        )}
        {open &&
          (detail ? (
            <Dialog
              title="Gönderi"
              onClose={() => {
                showDetail(false);
                setOpen(false);
              }}
            >
              <div className="settings-content social-detail">
                <h2>{p.author.name}</h2>
                <small>{new Date(p.createdAt).toLocaleString("tr-TR")}</small>
                {content}
                {discussion}
              </div>
            </Dialog>
          ) : (
            discussion
          ))}
      </div>
    </article>
  );
});
