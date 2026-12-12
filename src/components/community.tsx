"use client";
import { useCallback, useEffect, useState, useRef } from "react";
import { Heart, RefreshCw, Send, Trash2 } from "lucide-react";
type Post = {
  id: string;
  title: string;
  body: string;
  nickname: string;
  mine: boolean;
  likes: number;
  liked: boolean;
  created_at: string;
};
export default function Community({
  uid,
  games,
}: {
  uid: string;
  games: string[];
}) {
  const [posts, setPosts] = useState<Post[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const load = useCallback(
    async (body?: object) => {
      const op = ++seq.current;
      setBusy(true);
      setError("");
      try {
        const r = await fetch("/api/community", {
          method: body ? "POST" : "GET",
          headers: {
            "x-ludex-account": uid,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
          cache: "no-store",
        });
        if (!r.ok)
          throw new Error(
            r.status === 429
              ? "Biraz bekleyip yeniden dene."
              : r.status === 401
                ? "Oturum değişti. Sayfayı yenile."
                : "İşlem tamamlanamadı. Tekrar dene.",
          );
        const data = await r.json();
        if (seq.current === op) setPosts(data);
        return true;
      } catch (e) {
        if (seq.current === op) setError((e as Error).message);
        return false;
      } finally {
        if (seq.current === op) setBusy(false);
      }
    },
    [uid],
  );
  useEffect(() => {
    void load();
    return () => {
      seq.current++;
    };
  }, [load]);
  return (
    <section className="community">
      <form
        className="info-card glass"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const data = new FormData(f);
          if (await load({ type: "publish", ...Object.fromEntries(data) }))
            f.reset();
        }}
      >
        <h2>Topluluk</h2>
        <p className="muted">
          Burada paylaştıklarını tüm Ludex üyeleri görebilir. Günlüğün sana özel
          kalır.
        </p>
        <input
          required
          name="nickname"
          placeholder="Takma adın"
          aria-label="Takma adın"
          minLength={2}
          maxLength={28}
        />
        <input
          required
          name="title"
          list="titles"
          placeholder="Oyun adı"
          aria-label="Oyun adı"
          maxLength={160}
        />
        <datalist id="titles">
          {games.map((g, i) => (
            <option key={i} value={g} />
          ))}
        </datalist>
        <textarea
          required
          name="body"
          aria-label="Gönderi"
          placeholder="Bu oyunda aklında kalan neydi?"
          maxLength={1400}
          disabled={busy}
        />
        <button disabled={busy} className="button primary">
          <Send size={16} />
          Toplulukta paylaş
        </button>
      </form>
      <div className="feed">
        <button className="button glass" disabled={busy} onClick={() => load()}>
          <RefreshCw size={15} /> Akışı yenile
        </button>
        {error && <p role="alert">{error}</p>}
        {!busy && !posts.length && !error && (
          <p>İlk oyun yorumunu sen paylaş.</p>
        )}
        {posts.map((p) => (
          <article className="info-card glass" key={p.id}>
            <small>
              {p.nickname} ·{" "}
              {new Date(p.created_at).toLocaleDateString("tr-TR")}
            </small>
            <h3>{p.title}</h3>
            <p>{p.body}</p>
            <div className="button-row">
              <button
                className="button glass"
                disabled={busy}
                aria-label="Beğen"
                aria-pressed={p.liked}
                onClick={() =>
                  load({ type: "like", id: p.id, liked: !p.liked })
                }
              >
                <Heart size={17} fill={p.liked ? "#fb938f" : "none"} />
                {p.likes}
              </button>
              {p.mine && (
                <button
                  className="button glass"
                  disabled={busy}
                  onClick={() =>
                    confirm("Gönderin kaldırılsın mı?") &&
                    load({ type: "remove", id: p.id })
                  }
                >
                  <Trash2 size={15} />
                  Kaldır
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
