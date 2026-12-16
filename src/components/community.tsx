"use client";
import { PostArt } from "./post-art";
import DevicePush from "./device-push";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Bell,
  Check,
  Lock,
  Gamepad2,
  Layers3,
  Trophy,
  UserPlus,
  ArrowUp,
  LogIn,
  Search,
  Send,
  Users,
  X,
} from "lucide-react";
import Dialog from "./dialog";
import { lookup } from "./use-catalog";
import CoverArt from "./cover-art";
import Reviews from "./reviews";
import { Avatar, GameCard, PostCard } from "./community-post";
import { ProfileForm, ProfilePage } from "./community-profile";
import { CommunityError, useCommunity } from "./use-community";
import {
  postImages,
  gameRefOf,
  libraryItems,
  libraryStats,
  noticeText,
  relativeTime,
  type FollowState,
  type Inbox,
  type Notice,
  type Comment,
  type GameRef,
  type Me,
  type MemberSummary,
  type Post,
  type ProfileInput,
  type ProfileView,
} from "@/lib/community";
import { allEntries, type Game, type Library } from "@/lib/model";

type View =
  | { kind: "feed"; scope: "all" | "following" }
  | { kind: "me" }
  | { kind: "user"; handle: string }
  | { kind: "notifications" }
  | { kind: "post"; id: string };
type Api = ReturnType<typeof useCommunity>;
type Status = "loading" | "anon" | "ready" | "unavailable";

function readView(): View {
  const p = new URLSearchParams(location.search);
  const u = p.get("u");
  if (p.has("bildirim")) return { kind: "notifications" };
  const post = p.get("p");
  if (post) return { kind: "post", id: post };
  if (u === "me") return { kind: "me" };
  if (u) return { kind: "user", handle: u };
  return {
    kind: "feed",
    scope: p.get("akis") === "takip" ? "following" : "all",
  };
}
function viewUrl(v: View) {
  const p = new URLSearchParams({ view: "journal" });
  if (v.kind === "me") p.set("u", "me");
  if (v.kind === "user") p.set("u", v.handle);
  if (v.kind === "feed" && v.scope === "following") p.set("akis", "takip");
  if (v.kind === "notifications") p.set("bildirim", "1");
  if (v.kind === "post") p.set("p", v.id);
  return "?" + p.toString();
}

export default function Community({
  onShare,
  navigate,
  identity,
  signedIn,
  checked,
  library,
  open,
  find,
  signIn,
  unread = 0,
  onUnread,
}: {
  /** Unread notices, owned by the app shell so the dock can show them too. */
  onShare: (enabled: boolean) => void;
  unread?: number;
  onUnread?: (n: number) => void;
  navigate: (p: "collection" | "podium") => void;
  identity: string | null;
  signedIn: boolean;
  /** Whether the session check has answered; until then nothing is asked. */
  checked: boolean;
  library: Library;
  open: (game: Game, tab?: "journal") => void;
  find: () => void;
  signIn: () => void;
}) {
  const api = useCommunity(identity);
  const [talk, setTalk] = useState<GameRef[]>([]);
  const [view, setView] = useState<View>({ kind: "feed", scope: "all" });
  const [me, setMe] = useState<Me>(null),
    [status, setStatus] = useState<Status>("loading"),
    [editing, setEditing] = useState(false),
    [saving, setSaving] = useState(false),
    [formError, setFormError] = useState("");
  const top = useRef<HTMLElement>(null);

  useEffect(() => {
    const sync = () => setView(readView());
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  const go = useCallback((next: View) => {
    history.pushState(history.state, "", viewUrl(next));
    setView(next);
    top.current?.scrollIntoView({ block: "start" });
  }, []);

  useEffect(() => {
    if (!checked) return;
    if (!signedIn) {
      setStatus("anon");
      return;
    }
    let live = true;
    setStatus("loading");
    api<{ me: Me }>("me")
      .then((r) => {
        if (!live) return;
        setMe(r.me);
        setStatus("ready");
      })
      .catch((e: CommunityError) => {
        if (!live) return;
        setStatus(e.status === 401 ? "anon" : "unavailable");
      });
    return () => {
      live = false;
    };
  }, [api, signedIn, checked]);

  const byId = useMemo(
    () => new Map(allEntries(library).map((e) => [e.game.id, e.game])),
    [library],
  );
  const [message, notify] = useState("");
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
    },
    [view],
  );
  const onGame = useCallback(
    (g: GameRef) => {
      const game = byId.get(g.id);
      const id = /^igdb-([1-9]\d{0,9})$/.exec(g.id)?.[1];
      if (!game && !id) return undefined;
      return async () => {
        const token = ++request.current;
        notify(game ? "" : "Oyun açılıyor…");
        const resolved = game ?? (await lookup(Number(id)).catch(() => null));
        if (token !== request.current) return;
        notify(resolved ? "" : "Oyun bilgileri alınamadı.");
        if (resolved) open(resolved);
      };
    },
    [byId, open],
  );
  const saveProfile = async (p: ProfileInput) => {
    setSaving(true);
    setFormError("");
    try {
      const r = await api<{ me: Me }>(null, { type: "profile", profile: p });
      setMe(r.me);
      onShare(!!r.me?.shareActivity);
      setEditing(false);
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const self = useCallback(() => go({ kind: "me" }), [go]);
  const ready = status === "ready";
  const canWrite = ready && !!me;

  const join =
    status === "anon" ? (
      <div className="community-note">
        <Users size={22} aria-hidden />
        <div>
          <h2>Topluluğa katıl</h2>
          <p className="muted">
            Giriş yaptığında oyuncuların paylaşımlarını görür, puanlarını ve
            koleksiyonlarını incelersin. Kendi profilin bu cihazdaki arşivden
            okunur.
          </p>
        </div>
        <button className="button primary" onClick={signIn}>
          <LogIn size={16} /> Giriş yap
        </button>
      </div>
    ) : status === "unavailable" ? (
      <div className="community-note" role="status">
        <Users size={22} aria-hidden />
        <div>
          <h2>Topluluk şu an açılamıyor</h2>
          <p className="muted">
            Bağlantı kurulamadı ya da topluluk henüz hazırlanıyor. Profilin ve
            incelemelerin bu cihazda kullanılabilir.
          </p>
        </div>
      </div>
    ) : null;

  const onboarding =
    ready && !me ? (
      <div className="community-onboard">
        <ProfileForm
          me={null}
          intro
          busy={saving}
          error={formError}
          onSave={saveProfile}
        />
      </div>
    ) : null;

  return (
    <section
      data-profile={view.kind !== "feed" || undefined}
      className="community-page"
      ref={top}
    >
      <div className="community-layout">
        <nav className="social-nav" aria-label="Oyuncu menüsü">
          <button
            className="mini-self"
            aria-label="Profilim"
            onClick={() => go({ kind: "me" })}
          >
            <Avatar
              author={{
                name: me?.name ?? "Profilim",
                handle: me?.handle ?? null,
              }}
            />
            <span>
              {me?.name ?? "Profilim"}
              <small>{me && "@" + me.handle}</small>
            </span>
          </button>
          <button onClick={() => navigate("collection")}>
            <Layers3 size={18} /> Koleksiyonum
          </button>
          <button onClick={() => navigate("podium")}>
            <Trophy size={18} /> Podyumum
          </button>
        </nav>
        {ready && (
          <MemberSearch
            api={api}
            onOpen={(handle) => go({ kind: "user", handle })}
          />
        )}
        <div className="community-main">
          <header className="community-head">
            {view.kind === "feed" ? (
              <h1>Topluluk</h1>
            ) : (
              <button
                className="back-social"
                onClick={() => go({ kind: "feed", scope: "all" })}
              >
                ‹ Topluluk
              </button>
            )}
            <div
              className="segments community-tabs"
              role="group"
              aria-label="Topluluk"
            >
              <button
                aria-pressed={view.kind === "feed" && view.scope === "all"}
                onClick={() => go({ kind: "feed", scope: "all" })}
              >
                <Users size={16} /> Herkes
              </button>
              <button
                aria-pressed={
                  view.kind === "feed" && view.scope === "following"
                }
                onClick={() => go({ kind: "feed", scope: "following" })}
              >
                <UserPlus size={16} /> Takip
              </button>
            </div>
            {canWrite && (
              <button
                className="icon-button notice-bell"
                aria-pressed={view.kind === "notifications"}
                aria-label={
                  unread ? `Bildirimler, ${unread} yeni` : "Bildirimler"
                }
                onClick={() => go({ kind: "notifications" })}
              >
                <Bell size={18} />
                {unread > 0 && (
                  <span className="notice-count" aria-hidden>
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </button>
            )}
          </header>
          {message && <p role="status">{message}</p>}
          {view.kind === "feed" &&
            (ready ? (
              <>
                {onboarding}
                <Feed
                  key={view.scope}
                  reportGames={setTalk}
                  api={api}
                  scope={view.scope}
                  me={me}
                  canWrite={canWrite}
                  library={library}
                  onAuthor={(h) => go({ kind: "user", handle: h })}
                  onGame={onGame}
                  empty={
                    view.scope === "following"
                      ? "Takip ettiğin oyuncuların paylaşımları burada akar."
                      : "Akış henüz sessiz. İlk paylaşımı sen yap."
                  }
                />
              </>
            ) : status === "loading" ? (
              <FeedSkeleton />
            ) : (
              join
            ))}
          {view.kind === "me" && (
            <SelfProfile
              api={api}
              me={me}
              ready={ready}
              library={library}
              onGame={onGame}
              onEdit={() => setEditing(true)}
              posts={
                me && ready ? (
                  <Feed
                    api={api}
                    scope={"user:" + me.handle}
                    me={me}
                    canWrite={canWrite}
                    library={library}
                    onAuthor={(h) => go({ kind: "user", handle: h })}
                    onGame={onGame}
                    empty="Henüz paylaşımın yok."
                  />
                ) : undefined
              }
              reviews={<Reviews library={library} open={open} find={find} />}
              invite={onboarding ?? join}
            />
          )}
          {(view.kind === "notifications" || view.kind === "post") &&
            !canWrite &&
            (status === "loading" ? <FeedSkeleton /> : (join ?? onboarding))}
          {view.kind === "notifications" && canWrite && (
            <Notifications
              identity={identity}
              api={api}
              onUnread={onUnread}
              onAuthor={(h) => go({ kind: "user", handle: h })}
              onPost={(id) => go({ kind: "post", id })}
            />
          )}
          {view.kind === "post" && canWrite && (
            <Feed
              key={view.id}
              api={api}
              scope={"post:" + view.id}
              me={me}
              canWrite={canWrite}
              library={library}
              onAuthor={(h) => go({ kind: "user", handle: h })}
              onGame={onGame}
              empty="Bu gönderi kaldırılmış ya da artık görünmüyor."
            />
          )}
          {view.kind === "user" &&
            !ready &&
            (status === "loading" ? <FeedSkeleton /> : join)}
          {view.kind === "user" && ready && (
            <OtherProfile
              key={view.handle}
              api={api}
              handle={view.handle}
              canWrite={canWrite}
              me={me}
              library={library}
              onAuthor={(h) =>
                go(
                  h === me?.handle
                    ? { kind: "me" }
                    : { kind: "user", handle: h },
                )
              }
              onGame={onGame}
              onSelf={self}
            />
          )}
        </div>
        {ready && (
          <aside className="community-aside" aria-label="Oyuncular">
            <Members
              api={api}
              me={me}
              onOpen={(h) => go({ kind: "user", handle: h })}
            />
            {view.kind === "feed" && view.scope === "all" && !!talk.length && (
              <section className="members">
                <h2>Akışta konuşulanlar</h2>
                {talk.map((g) => (
                  <GameCard key={g.id} game={g} onOpen={onGame(g)} />
                ))}
              </section>
            )}
          </aside>
        )}
      </div>
      {editing && me && (
        <Dialog title="Profili düzenle" onClose={() => setEditing(false)}>
          <div className="settings-content">
            <h2>Profili düzenle</h2>
            <ProfileForm
              me={me}
              items={libraryItems(library)}
              busy={saving}
              error={formError}
              onSave={saveProfile}
              onCancel={() => setEditing(false)}
            />
          </div>
        </Dialog>
      )}
    </section>
  );
}

function FeedSkeleton() {
  return (
    <div className="feed" aria-busy="true" aria-label="Akış yükleniyor">
      {[0, 1, 2].map((i) => (
        <div className="post post-skeleton" key={i}>
          <span className="person" />
          <div className="post-main">
            <i />
            <i />
            <i />
          </div>
        </div>
      ))}
    </div>
  );
}

/** A scrolling feed: newest first, more on reaching the end, new posts
 *  offered rather than pushed under the reader, likes answered at once. */
function Feed({
  reportGames,
  api,
  scope,
  me,
  canWrite,
  library,
  onAuthor,
  onGame,
  empty,
}: {
  api: Api;
  reportGames?: (games: GameRef[]) => void;
  scope: string;
  me: Me;
  canWrite: boolean;
  library: Library;
  onAuthor: (handle: string) => void;
  onGame: (g: GameRef) => (() => void) | undefined;
  empty: string;
}) {
  const [posts, setPosts] = useState<Post[] | null>(null),
    [fresh, setFresh] = useState<Post[]>([]),
    [done, setDone] = useState(false),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    if (!reportGames) return;
    const mentions = new Map<string, { game: GameRef; people: Set<string> }>();
    for (const p of posts ?? []) {
      if (!p.game || !p.author.handle || !p.body?.trim() || p.kind !== "text")
        continue;
      const item = mentions.get(p.game.id) ?? {
        game: p.game,
        people: new Set<string>(),
      };
      item.people.add(p.author.handle);
      mentions.set(p.game.id, item);
    }
    reportGames(
      [...mentions.values()]
        .filter((i) => i.people.size >= 2)
        .sort((a, b) => b.people.size - a.people.size)
        .slice(0, 4)
        .map((i) => i.game),
    );
  }, [posts, reportGames]);
  const end = useRef<HTMLDivElement>(null);
  const state = useRef({ posts: [] as Post[], loading: false, done: false });
  state.current = { posts: posts ?? [], loading, done };
  const query = (before?: string) =>
    new URLSearchParams({
      scope,
      ...(before ? { before } : {}),
    }).toString();

  const more = useCallback(async () => {
    const s = state.current;
    if (s.loading || s.done) return;
    setLoading(true);
    setError("");
    try {
      const last = s.posts.at(-1)?.createdAt;
      const page = await api<Post[]>(query(last));
      setPosts((old) => {
        const seen = new Set((old ?? []).map((p) => p.id));
        return [...(old ?? []), ...page.filter((p) => !seen.has(p.id))];
      });
      if (page.length < 20) setDone(true);
    } catch (e) {
      setError((e as Error).message);
      setPosts((old) => old ?? []);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, scope]);

  useEffect(() => {
    void more();
  }, [more]);
  useEffect(() => {
    const node = end.current;
    if (!node) return;
    const io = new IntersectionObserver(
      (es) => es.some((e) => e.isIntersecting) && void more(),
      { rootMargin: "800px 0px" },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [more, posts === null]);
  // New posts wait above the feed until asked for.
  useEffect(() => {
    if (scope.includes(":")) return;
    const id = window.setInterval(async () => {
      if (document.hidden || !state.current.posts.length) return;
      try {
        const page = await api<Post[]>(query());
        const newest = state.current.posts[0]?.createdAt ?? "";
        const seen = new Set(state.current.posts.map((p) => p.id));
        setFresh(page.filter((p) => !seen.has(p.id) && p.createdAt > newest));
      } catch {}
    }, 45000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, scope]);

  const patch = (id: string, f: (p: Post) => Post) =>
    setPosts((old) => old?.map((p) => (p.id === id ? f(p) : p)) ?? old);
  const onLike = useCallback(
    async (p: Post) => {
      const liked = !p.liked;
      const flip = (x: Post) => ({
        ...x,
        liked,
        likes: Math.max(0, x.likes + (liked ? 1 : -1)),
      });
      patch(p.id, flip);
      try {
        await api(null, { type: "like", id: p.id, liked });
      } catch {
        patch(p.id, (x) => ({
          ...x,
          liked: !liked,
          likes: Math.max(0, x.likes + (liked ? -1 : 1)),
        }));
      }
    },
    [api],
  );
  const onRemove = useCallback(
    async (p: Post) => {
      try {
        await api(null, { type: "remove", id: p.id });
        setPosts((old) => old?.filter((x) => x.id !== p.id) ?? old);
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [api],
  );
  const loadComments = useCallback(
    (p: Post) => api<Comment[]>("comments=" + p.id),
    [api],
  );
  const sendComment = useCallback(
    async (p: Post, body: string) => {
      const list = await api<Comment[]>(null, {
        type: "comment",
        id: p.id,
        body,
      });
      patch(p.id, (x) => ({ ...x, comments: list.length }));
      return list;
    },
    [api],
  );
  const removeComment = useCallback(
    async (p: Post, c: Comment) => {
      await api(null, { type: "uncomment", id: c.id });
      patch(p.id, (x) => ({ ...x, comments: Math.max(0, x.comments - 1) }));
    },
    [api],
  );

  return (
    <div className="feed">
      {canWrite && !scope.includes(":") && me && (
        <Composer
          api={api}
          me={me}
          library={library}
          onPosted={(p) => setPosts((old) => [p, ...(old ?? [])])}
        />
      )}
      {fresh.length > 0 && (
        <button
          className="feed-fresh"
          onClick={() => {
            setPosts((old) => {
              const seen = new Set(fresh.map((p) => p.id));
              return [...fresh, ...(old ?? []).filter((p) => !seen.has(p.id))];
            });
            setFresh([]);
            end.current
              ?.closest(".community-page")
              ?.scrollIntoView({ block: "start", behavior: "smooth" });
          }}
        >
          <ArrowUp size={16} /> {fresh.length} yeni gönderi
        </button>
      )}
      {posts === null ? (
        <FeedSkeleton />
      ) : (
        posts.map((p) => (
          <PostCard
            key={p.id}
            post={p}
            canWrite={canWrite}
            onAuthor={onAuthor}
            onGame={onGame}
            onLike={onLike}
            onRemove={onRemove}
            loadComments={loadComments}
            sendComment={sendComment}
            removeComment={removeComment}
          />
        ))
      )}
      {posts?.length === 0 && !error && !loading && (
        <div className="feed-empty">
          {empty}
          {scope === "following" && (
            <button
              className="button"
              onClick={() =>
                document
                  .querySelector<HTMLInputElement>(".member-search input")
                  ?.focus()
              }
            >
              Oyuncu keşfet
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="feed-error" role="alert">
          {error}{" "}
          <button className="text-button" onClick={() => void more()}>
            Tekrar dene
          </button>
        </p>
      )}
      <div ref={end} className="feed-end" aria-hidden />
      {loading && posts !== null && (
        <p className="muted small feed-loading">Yükleniyor…</p>
      )}
    </div>
  );
}

function Composer({
  api,
  me,
  library,
  onPosted,
}: {
  api: Api;
  me: NonNullable<Me>;
  library: Library;
  onPosted: (p: Post) => void;
}) {
  const [body, setBody] = useState(""),
    [gameId, setGameId] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [focus, frame] = useState(50);
  const [image, pick] = useState<string>();
  const [picker, show] = useState(false),
    [query, search] = useState("");
  const games = useMemo(
    () =>
      library.entries
        .map((e) => ({ id: e.game.id, title: e.game.title, entry: e }))
        .sort((a, b) => a.title.localeCompare(b.title, "tr")),
    [library],
  );
  const selected = games.find((g) => g.id === gameId)?.entry;
  const matches = games.filter((g) =>
    g.title
      .toLocaleLowerCase("tr")
      .includes(query.trim().toLocaleLowerCase("tr")),
  );
  return (
    <>
      {picker && (
        <Dialog title="Oyun ekle" onClose={() => show(false)}>
          <div className="settings-content tag-picker">
            <h2>Koleksiyonundan seç</h2>
            <input
              className="field"
              aria-label="Oyun ara"
              placeholder="Oyun ara…"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {!matches.length && <p>Uygun oyun bulunamadı.</p>}
            {matches.map((g) => (
              <button
                key={g.id}
                onClick={() => {
                  frame(50);
                  pick(undefined);
                  setGameId(g.id);
                  show(false);
                }}
              >
                <CoverArt src={gameRefOf(g.entry).cover} />
                {g.title}
              </button>
            ))}
          </div>
        </Dialog>
      )}
      <form
        className="composer"
        data-filled={!!(body || selected)}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!body.trim() || busy) return;
          setBusy(true);
          setError("");
          const entry = games.find((g) => g.id === gameId)?.entry;
          try {
            const post = await api<Post>(null, {
              type: "publish",
              body: body.trim(),
              game: entry
                ? {
                    ...gameRefOf(entry),
                    hero: image ?? postImages(entry)[0],
                    focus,
                  }
                : null,
            });
            onPosted(post);
            setBody("");
            setGameId("");
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Avatar author={{ name: me.name, handle: me.handle }} />
        <div className="composer-main">
          <textarea
            disabled={busy}
            value={body}
            rows={body ? 3 : 1}
            maxLength={1400}
            placeholder="Ne oynuyorsun?"
            aria-label="Gönderi yaz"
            onChange={(e) => setBody(e.target.value)}
          />
          {selected && (
            <div className="tag-preview">
              <PostArt
                entry={selected}
                choice={image}
                pick={(v) => {
                  pick(v);
                  frame(50);
                }}
                focus={focus}
                frame={frame}
                disabled={busy}
              />
              <button
                type="button"
                className="icon-button"
                disabled={busy}
                aria-label="Etiketi kaldır"
                onClick={() => setGameId("")}
              >
                <X size={18} />
              </button>
            </div>
          )}
          <div className="composer-tools">
            {games.length > 0 && (
              <button
                type="button"
                className="tag-btn"
                disabled={busy}
                onClick={() => {
                  show(true);
                  search("");
                }}
              >
                <Gamepad2 size={18} />
                {selected ? "Değiştir" : "Oyun ekle"}
              </button>
            )}
            <small className="muted">{body.length}/1400</small>
            <button className="button primary" disabled={busy || !body.trim()}>
              <Send size={16} /> Paylaş
            </button>
          </div>
          {(body || selected) && (
            <small className="muted">Tüm Ludex üyeleri görebilir.</small>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      </form>
    </>
  );
}

function MemberSearch({
  api,
  onOpen,
}: {
  api: Api;
  onOpen: (handle: string) => void;
}) {
  const [q, setQ] = useState(""),
    [results, setResults] = useState<MemberSummary[] | null>(null);
  useEffect(() => {
    const term = q.trim();
    if (!term) {
      setResults(null);
      return;
    }
    let live = true;
    const t = window.setTimeout(() => {
      api<MemberSummary[]>("search=" + encodeURIComponent(term))
        .then((r) => live && setResults(r))
        .catch(() => live && setResults([]));
    }, 220);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [api, q]);
  const pick = (h: string) => {
    setQ("");
    setResults(null);
    onOpen(h);
  };
  return (
    <div className="member-search" role="search">
      <label className="field">
        <Search size={17} aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results?.[0]) pick(results[0].handle);
            if (e.key === "Escape") setQ("");
          }}
          placeholder="Oyuncu ara"
          aria-label="Oyuncu ara"
          autoComplete="off"
        />
        {q && (
          <button
            type="button"
            className="icon-button"
            aria-label="Aramayı temizle"
            onClick={() => setQ("")}
          >
            <X size={16} />
          </button>
        )}
      </label>
      {results && (
        <ul className="member-results" aria-label="Oyuncular">
          {results.length ? (
            results.map((m) => (
              <li key={m.handle}>
                <MemberRow member={m} onOpen={() => pick(m.handle)} />
              </li>
            ))
          ) : (
            <li className="muted small">Bu adla bir oyuncu yok.</li>
          )}
        </ul>
      )}
    </div>
  );
}

function MemberRow({
  member: m,
  onOpen,
}: {
  member: MemberSummary;
  onOpen: () => void;
}) {
  return (
    <button className="member-row" onClick={onOpen}>
      <Avatar author={{ name: m.name, handle: m.handle }} size="sm" />
      <span>
        <b>{m.name}</b>
        <small>
          @{m.handle}
          {m.private ? (
            <>
              {" · "}
              <Lock size={11} aria-label="Gizli hesap" />
            </>
          ) : m.games ? (
            ` · ${m.games} oyun`
          ) : (
            ""
          )}
        </small>
      </span>
    </button>
  );
}

function Members({
  api,
  me,
  onOpen,
}: {
  api: Api;
  me: Me;
  onOpen: (handle: string) => void;
}) {
  const [list, setList] = useState<MemberSummary[] | null>(null);
  useEffect(() => {
    let live = true;
    api<MemberSummary[]>("search=")
      .then((r) => live && setList(r))
      .catch(() => live && setList([]));
    return () => {
      live = false;
    };
  }, [api]);
  const others = (list ?? []).filter((m) => m.handle !== me?.handle);
  if (!others.length) return null;
  return (
    <section className="members">
      <h2>Oyuncuları keşfet</h2>
      <ul>
        {others.slice(0, 8).map((m) => (
          <li key={m.handle}>
            <MemberRow member={m} onOpen={() => onOpen(m.handle)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function SelfProfile({
  api,
  me,
  ready,
  library,
  onGame,
  onEdit,
  posts,
  reviews,
  invite,
}: {
  api: Api;
  me: Me;
  ready: boolean;
  library: Library;
  onGame: (g: GameRef) => (() => void) | undefined;
  onEdit: () => void;
  posts?: ReactNode;
  reviews: ReactNode;
  invite: ReactNode;
}) {
  const [counts, setCounts] = useState({
    followers: 0,
    following: 0,
    joinedAt: "",
  });
  useEffect(() => {
    if (!me || !ready) return;
    let live = true;
    api<ProfileView>("profile=" + me.handle)
      .then(
        (p) =>
          live &&
          setCounts({
            followers: p.followers,
            following: p.followingCount,
            joinedAt: p.joinedAt,
          }),
      )
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [api, me, ready]);
  // Your own page reads this device's archive: current, and private
  // until you choose to share it.
  const profile = useMemo<ProfileView>(() => {
    const items = libraryItems(library);
    const entries = allEntries(library);
    const find = (id: string) => entries.find((e) => e.game.id === id);
    const current = library.bestHistory.filter((b) => !b.endedAt).at(-1);
    const bestEntry = current && find(current.gameId);
    const awards = [
      ...library.ceremonies.flatMap((c) =>
        c.categories
          .filter((k) => k.winner)
          .map((k) => ({ year: c.year, title: k.title, id: k.winner! })),
      ),
      ...library.awards.map((a) => ({
        year: a.year,
        title: a.title,
        id: a.gameId,
      })),
    ]
      .map((a) => {
        const e = find(a.id);
        return e && { year: a.year, title: a.title, game: gameRefOf(e) };
      })
      .filter((a): a is NonNullable<typeof a> => !!a)
      .sort((a, b) => b.year - a.year);
    return {
      handle: me?.handle ?? "",
      name: me?.name ?? "Profilim",
      bio: me?.bio ?? "",
      joinedAt: counts.joinedAt,
      self: true,
      private: me ? !me.publicLibrary : false,
      bannerId: me?.bannerId,
      avatarId: me?.avatarId,
      following: false,
      followers: counts.followers,
      followingCount: counts.following,
      stats: libraryStats(items),
      best: bestEntry
        ? { ...gameRefOf(bestEntry), reason: current!.reason }
        : null,
      awards,
      library: items,
    };
  }, [library, me, counts]);
  return (
    <ProfilePage
      profile={profile}
      posts={posts}
      reviews={reviews}
      onEdit={me ? onEdit : undefined}
      onGame={onGame}
      invite={me ? undefined : invite}
    />
  );
}

function OtherProfile({
  api,
  handle,
  canWrite,
  me,
  library,
  onAuthor,
  onGame,
  onSelf,
}: {
  api: Api;
  handle: string;
  canWrite: boolean;
  me: Me;
  library: Library;
  onAuthor: (handle: string) => void;
  onGame: (g: GameRef) => (() => void) | undefined;
  onSelf: () => void;
}) {
  const [followingBusy, pending] = useState(false),
    [failure, report] = useState("");
  const [profile, setProfile] = useState<ProfileView | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (handle === me?.handle) {
      onSelf();
      return;
    }
    let live = true;
    api<ProfileView>("profile=" + encodeURIComponent(handle))
      .then((p) => live && setProfile(p))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [api, handle, me, onSelf]);
  if (error)
    return (
      <p className="feed-error" role="alert">
        {error}
      </p>
    );
  if (!profile) return <FeedSkeleton />;
  return (
    <ProfilePage
      profile={profile}
      invite={failure ? <p role="alert">{failure}</p> : undefined}
      pending={followingBusy}
      onGame={onGame}
      onFollow={
        canWrite
          ? async (on) => {
              const before = profile;
              const state = (p: ProfileView, next: FollowState) => ({
                ...p,
                following: next === "accepted",
                requested: next === "pending",
                followers:
                  p.followers -
                  (p.following ? 1 : 0) +
                  (next === "accepted" ? 1 : 0),
              });
              pending(true);
              report("");
              // A private account answers with a request, not a follow.
              setProfile(
                (p) =>
                  p &&
                  state(p, !on ? "none" : p.private ? "pending" : "accepted"),
              );
              try {
                const r = await api<{ state?: FollowState }>(null, {
                  type: "follow",
                  handle,
                  on,
                });
                const next = r.state ?? (on ? "accepted" : "none");
                setProfile((p) => p && state(p, next));
                // Leaving a private account closes it again.
                if (before.private && !on)
                  setProfile(
                    await api<ProfileView>(
                      "profile=" + encodeURIComponent(handle),
                    ),
                  );
              } catch {
                report("Takip tercihi kaydedilemedi.");
                setProfile(before);
              } finally {
                pending(false);
              }
            }
          : undefined
      }
      posts={
        <Feed
          key={String(!!profile.locked)}
          api={api}
          scope={"user:" + handle}
          me={me}
          canWrite={canWrite}
          library={library}
          onAuthor={onAuthor}
          onGame={onGame}
          empty={profile.name + " henüz paylaşım yapmadı."}
        />
      }
    />
  );
}

/** What happened to you in Topluluk, newest first. Opening the list marks it
 *  read; a request is answered in place. */
function Notifications({
  identity,
  api,
  onUnread,
  onAuthor,
  onPost,
}: {
  identity: string | null;
  api: Api;
  onUnread?: (n: number) => void;
  onAuthor: (handle: string) => void;
  onPost: (id: string) => void;
}) {
  const [inbox, setInbox] = useState<Inbox | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  useEffect(() => {
    let live = true;
    api<Inbox>("notifications")
      .then(async (r) => {
        if (!live) return;
        setInbox(r);
        if (r.unread) {
          await api(null, { type: "read" }).catch(() => {});
          if (live) onUnread?.(0);
        }
      })
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [api, onUnread]);
  const answer = async (n: Notice, accept: boolean) => {
    if (!n.actor.handle) return;
    setBusy(n.id);
    setError("");
    try {
      await api(null, { type: "respond", handle: n.actor.handle, accept });
      setInbox(
        (b) =>
          b && {
            ...b,
            items: accept
              ? b.items.map((i) =>
                  i.id === n.id ? { ...i, kind: "follow", pending: false } : i,
                )
              : b.items.filter((i) => i.id !== n.id),
          },
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  if (!inbox && !error) return <FeedSkeleton />;
  const items = inbox?.items ?? [];
  const requests = items.filter((n) => n.kind === "request" && n.pending);
  const rest = items.filter((n) => !(n.kind === "request" && n.pending));
  const row = (n: Notice) => {
    const open = n.post
      ? () => onPost(n.post!)
      : n.actor.handle
        ? () => onAuthor(n.actor.handle!)
        : undefined;
    return (
      <li key={n.id} className="notice" data-unread={!n.read || undefined}>
        <Avatar
          author={n.actor}
          size="sm"
          onOpen={n.actor.handle ? () => onAuthor(n.actor.handle!) : undefined}
        />
        <button className="notice-text" onClick={open} disabled={!open}>
          <b>{n.actor.name}</b> {noticeText(n.kind)}
          {n.snippet && <q>{n.snippet}</q>}
          <time dateTime={n.createdAt}>{relativeTime(n.createdAt)}</time>
        </button>
        {n.kind === "request" && n.pending && (
          <span className="notice-actions">
            <button
              className="button primary"
              disabled={busy === n.id}
              onClick={() => answer(n, true)}
            >
              <Check size={16} /> Onayla
            </button>
            <button
              className="button"
              disabled={busy === n.id}
              onClick={() => answer(n, false)}
            >
              Sil
            </button>
          </span>
        )}
      </li>
    );
  };
  return (
    <section className="notices" aria-label="Bildirimler">
      <h2>Bildirimler</h2>
      <DevicePush identity={identity} />
      {error && (
        <p className="feed-error" role="alert">
          {error}
        </p>
      )}
      {!!requests.length && (
        <>
          <h3>Takip istekleri</h3>
          <ul>{requests.map(row)}</ul>
        </>
      )}
      {!!rest.length && (
        <>
          {!!requests.length && <h3>Etkinlik</h3>}
          <ul>{rest.map(row)}</ul>
        </>
      )}
      {inbox && !items.length && (
        <p className="feed-empty">
          Henüz bildirim yok. Biri seni takip ettiğinde, gönderini beğendiğinde
          ya da yorum yaptığında burada görünür.
        </p>
      )}
    </section>
  );
}
