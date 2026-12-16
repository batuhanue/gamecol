"use client";
import { useState } from "react";
import {
  Clock,
  Lock,
  Pencil,
  Star,
  Trophy,
  UserCheck,
  UserPlus,
} from "lucide-react";
import CoverArt from "./cover-art";
import { Avatar, Scene } from "./community-post";
import {
  publicArt,
  handleSchema,
  score,
  suggestHandle,
  type GameRef,
  type LibraryItem,
  type Me,
  type ProfileInput,
  type ProfileView,
} from "@/lib/community";
import { statusLabels } from "@/lib/model";

type Tab = "overview" | "posts" | "reviews" | "library" | "ratings" | "podium";

export function ProfilePage({
  profile,
  pending,
  posts,
  reviews,
  onFollow,
  onEdit,
  onGame,
  invite,
}: {
  profile: ProfileView;
  pending?: boolean;
  posts?: React.ReactNode;
  reviews?: React.ReactNode;
  onFollow?: (on: boolean) => void;
  onEdit?: () => void;
  onGame: (g: GameRef) => (() => void) | undefined;
  invite?: React.ReactNode;
}) {
  const tabs: [Tab, string][] = [
    ["overview", "Genel Bakış"],
    ...(reviews ? [["reviews", "İncelemeler"] as [Tab, string]] : []),
    ...(posts ? [["posts", "Gönderiler"] as [Tab, string]] : []),
    ["library", "Koleksiyon"],
    ["ratings", "Puanlar"],
    ["podium", "Podyum"],
  ];
  const [tab, setTab] = useState<Tab>(tabs[0][0]);
  const library = profile.library;
  const rated = (library ?? [])
    .filter((g) => g.rating != null)
    .sort((a, b) => b.rating! - a.rating!);
  const s = profile.stats;
  const favorites = library?.filter((g) => g.favorite) ?? [];
  const banner =
    library?.find((g) => g.id === profile.bannerId) ??
    profile.best ??
    favorites[0] ??
    rated[0] ??
    library?.[0];
  const face = library?.find((g) => g.id === profile.avatarId);
  return (
    <section className="profile" aria-label={profile.name + " profili"}>
      <header className="profile-head">
        {banner && (publicArt(banner.hero) || publicArt(banner.cover)) && (
          <div className="profile-scene">
            <Scene game={banner} />
          </div>
        )}
        {face && publicArt(face.cover) ? (
          <span className="profile-icon">
            <CoverArt src={publicArt(face.cover)} />
          </span>
        ) : (
          <Avatar
            author={{ name: profile.name, handle: profile.handle || null }}
            size="lg"
          />
        )}
        <div className="profile-id">
          <h2>{profile.name}</h2>
          {profile.handle && (
            <p className="muted">
              @{profile.handle}
              {profile.private && (
                <span className="profile-lock">
                  <Lock size={13} aria-hidden /> Gizli hesap
                </span>
              )}
            </p>
          )}
          {profile.joinedAt && (
            <small className="muted">
              {new Date(profile.joinedAt).toLocaleDateString("tr-TR", {
                month: "long",
                year: "numeric",
              })}{" "}
              tarihinde katıldı
            </small>
          )}
          {profile.bio && <p className="profile-bio">{profile.bio}</p>}
        </div>
        <div className="profile-action">
          {onEdit && (
            <button className="button" onClick={onEdit}>
              <Pencil size={16} /> Profili düzenle
            </button>
          )}
          {onFollow && (
            <button
              className={
                profile.following || profile.requested
                  ? "button"
                  : "button primary"
              }
              disabled={pending}
              aria-pressed={profile.following || !!profile.requested}
              onClick={() =>
                onFollow(!(profile.following || profile.requested))
              }
            >
              {profile.following ? (
                <>
                  <UserCheck size={16} /> Takip ediliyor
                </>
              ) : profile.requested ? (
                <>
                  <Clock size={16} /> İstek gönderildi
                </>
              ) : profile.private ? (
                <>
                  <UserPlus size={16} /> Takip isteği gönder
                </>
              ) : (
                <>
                  <UserPlus size={16} /> Takip et
                </>
              )}
            </button>
          )}
        </div>
        <dl className="profile-stats">
          {!profile.locked && (
            <>
              <div>
                <dt>Oyun</dt>
                <dd>{s.games}</dd>
              </div>
              <div>
                <dt>Puanlanan</dt>
                <dd>{s.rated}</dd>
              </div>
              <div>
                <dt>Ortalama</dt>
                <dd>{s.average == null ? "—" : score(s.average)}</dd>
              </div>
            </>
          )}
          {profile.handle && (
            <>
              <div>
                <dt>Takipçi</dt>
                <dd>{profile.followers}</dd>
              </div>
              <div>
                <dt>Takip</dt>
                <dd>{profile.followingCount}</dd>
              </div>
            </>
          )}
        </dl>
      </header>
      {invite}
      {profile.locked ? (
        <div className="profile-locked">
          <Lock size={28} aria-hidden />
          <h3>Bu hesap gizli</h3>
          <p className="muted">
            {profile.requested
              ? `İsteğin ${profile.name} onaylayınca koleksiyonu, puanları ve gönderileri burada açılır.`
              : "Koleksiyonu, puanları ve gönderileri yalnız onaylı takipçiler görür."}
          </p>
        </div>
      ) : (
        <ProfileBody
          profile={profile}
          tabs={tabs}
          tab={tab}
          setTab={setTab}
          posts={posts}
          reviews={reviews}
          onGame={onGame}
        />
      )}
    </section>
  );
}

function ProfileBody({
  profile,
  tabs,
  tab,
  setTab,
  posts,
  reviews,
  onGame,
}: {
  profile: ProfileView;
  tabs: [Tab, string][];
  tab: Tab;
  setTab: (t: Tab) => void;
  posts?: React.ReactNode;
  reviews?: React.ReactNode;
  onGame: (g: GameRef) => (() => void) | undefined;
}) {
  const library = profile.library;
  const rated = (library ?? [])
    .filter((g) => g.rating != null)
    .sort((a, b) => b.rating! - a.rating!);
  const favorites = library?.filter((g) => g.favorite) ?? [];
  const genres = new Map<string, number>();
  for (const game of library ?? [])
    for (const genre of new Set(
      game.genre
        ?.split(/[,·/]/)
        .map((t) => t.trim())
        .filter(Boolean),
    ))
      genres.set(genre, (genres.get(genre) ?? 0) + 1);
  const overview = tab === "overview";
  return (
    <>
      <div className="segments profile-tabs" role="group" aria-label="Profil">
        {tabs.map(([id, label]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {overview && profile.best && library && (
        <Best best={profile.best} onOpen={onGame(profile.best)} />
      )}
      {overview && !!favorites.length && (
        <section className="favorites">
          <h3>Favoriler</h3>
          <LibraryGrid items={favorites} onGame={onGame} />
        </section>
      )}
      {overview && !!genres.size && (
        <section className="taste">
          <h3>Oyun zevki</h3>
          {[...genres]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 4)
            .map(([label, n]) => (
              <span key={label}>
                {label} · {n}
              </span>
            ))}
        </section>
      )}
      {overview && !!library?.length && !favorites.length && (
        <section className="favorites">
          <h3>Koleksiyondan</h3>
          <LibraryGrid items={library.slice(0, 6)} onGame={onGame} />
        </section>
      )}
      {tab === "posts" && posts}
      {tab === "reviews" && reviews}
      {tab !== "posts" && tab !== "reviews" && library === null && (
        <p className="profile-private">
          {profile.name} koleksiyonunu gizli tutuyor.
        </p>
      )}
      {tab === "library" && library && (
        <LibraryGrid items={library} onGame={onGame} />
      )}
      {tab === "ratings" &&
        library &&
        (rated.length ? (
          <ol className="profile-ratings">
            {rated.map((g, i) => (
              <li key={g.id}>
                <span className="rank">{i + 1}</span>
                <CoverArt src={publicArt(g.cover)} alt="" />
                <b>{g.title}</b>
                <i
                  style={{ "--share": g.rating! / 10 } as React.CSSProperties}
                />
                <span className="value">
                  <Star size={14} fill="currentColor" aria-hidden />
                  {score(g.rating!)}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="profile-private">Henüz puanlanan oyun yok.</p>
        ))}
      {overview && !!profile.awards.length && library && <h3>Podyum</h3>}
      {(tab === "podium" || (overview && profile.awards.length > 0)) &&
        library &&
        (profile.awards.length ? (
          <ul className="profile-awards">
            {profile.awards.slice(0, overview ? 3 : undefined).map((a, i) => (
              <li key={i}>
                <CoverArt src={publicArt(a.game.cover)} alt="" />
                <span>
                  <small>
                    <Trophy size={13} aria-hidden /> Podyum {a.year}
                  </small>
                  <b>{a.title}</b>
                  <span>{a.game.title}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="profile-private">Henüz mühürlenmiş ödül yok.</p>
        ))}
      {overview && reviews}
      {overview && posts && (
        <>
          <h3>Son etkinlikler</h3>
          {posts}
        </>
      )}
    </>
  );
}

function Best({
  best,
  onOpen,
}: {
  best: NonNullable<ProfileView["best"]>;
  onOpen?: () => void;
}) {
  const inner = (
    <>
      <Scene game={best} />
      <span>
        <small>
          <Trophy size={16} aria-hidden /> Best for Me
        </small>
        <b>{best.title}</b>
        {best.reason && <q>{best.reason}</q>}
      </span>
    </>
  );
  return onOpen ? (
    <button className="profile-best" onClick={onOpen}>
      {inner}
    </button>
  ) : (
    <div className="profile-best">{inner}</div>
  );
}

function LibraryGrid({
  items,
  onGame,
}: {
  items: LibraryItem[];
  onGame: (g: GameRef) => (() => void) | undefined;
}) {
  if (!items.length)
    return <p className="profile-private">Koleksiyon henüz boş.</p>;
  return (
    <ul className="profile-library">
      {items.map((g) => {
        const open = onGame(g);
        const inner = (
          <>
            <CoverArt src={publicArt(g.cover)} alt="" />
            {g.rating != null && (
              <span className="profile-badge">{score(g.rating)}</span>
            )}
            <span className="profile-caption">
              <b>{g.title}</b>
              <small>{statusLabels[g.status]}</small>
            </span>
          </>
        );
        return (
          <li key={g.id}>
            {open ? (
              <button onClick={open} aria-label={g.title + " ayrıntıları"}>
                {inner}
              </button>
            ) : (
              <div>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ProfileForm({
  items = [],
  me,
  busy,
  error,
  onSave,
  onCancel,
  intro,
}: {
  me: Me;
  items?: LibraryItem[];
  busy: boolean;
  error: string;
  onSave: (p: ProfileInput) => void;
  onCancel?: () => void;
  intro?: boolean;
}) {
  const [name, setName] = useState(me?.name ?? ""),
    [handle, setHandle] = useState(me?.handle ?? ""),
    [touched, setTouched] = useState(!!me),
    [bio, setBio] = useState(me?.bio ?? ""),
    [share, setShare] = useState(me?.shareActivity ?? false),
    [pub, setPub] = useState(me?.publicLibrary ?? true);
  const [style, change] = useState({
    bannerId: items.find((i) => i.id === me?.bannerId)?.id ?? null,
    avatarId: items.find((i) => i.id === me?.avatarId)?.id ?? null,
  });
  const valid = handleSchema.safeParse(handle);
  return (
    <form
      className="profile-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid.success || !name.trim()) return;
        onSave({
          handle: valid.data,
          name: name.trim(),
          bio: bio.trim(),
          shareActivity: share,
          publicLibrary: pub,
          ...(me?.styling ? style : {}),
        });
      }}
    >
      {intro && (
        <div>
          <h2>Topluluk profilini oluştur</h2>
          <p className="muted">
            Gönderi paylaşmak, yorum yapmak ve takip etmek için bir ad seç.
          </p>
        </div>
      )}
      <label>
        Görünen ad
        <input
          required
          value={name}
          maxLength={40}
          autoComplete="nickname"
          onChange={(e) => {
            setName(e.target.value);
            if (!touched) setHandle(suggestHandle(e.target.value));
          }}
        />
      </label>
      <label>
        Kullanıcı adı
        <span className="handle-field">
          <span aria-hidden>@</span>
          <input
            required
            value={handle}
            maxLength={20}
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={!!handle && !valid.success}
            aria-describedby="handle-rule"
            onChange={(e) => {
              setTouched(true);
              setHandle(e.target.value.toLowerCase());
            }}
          />
        </span>
        <small id="handle-rule" className="muted">
          3–20 karakter: küçük harf, rakam, nokta veya alt çizgi.
        </small>
      </label>
      {!intro && (
        <label>
          Hakkında
          <textarea
            value={bio}
            maxLength={280}
            rows={3}
            onChange={(e) => setBio(e.target.value)}
          />
        </label>
      )}
      <label className="check-label">
        <input
          type="checkbox"
          checked={share}
          onChange={(e) => setShare(e.target.checked)}
        />
        Puanlarım, koleksiyon eklemelerim ve Best for Me seçimim akışta otomatik
        paylaşılsın
      </label>
      <fieldset className="privacy-choice">
        <legend>Hesap gizliliği</legend>
        <label>
          <input
            type="radio"
            name="privacy"
            checked={pub}
            onChange={() => setPub(true)}
          />
          <span>
            <b>Herkese açık</b>
            <small>
              Herkes profilini, koleksiyonunu ve gönderilerini görür; takip
              hemen başlar.
            </small>
          </span>
        </label>
        <label>
          <input
            type="radio"
            name="privacy"
            checked={!pub}
            onChange={() => setPub(false)}
          />
          <span>
            <b>
              <Lock size={13} aria-hidden /> Gizli hesap
            </b>
            <small>
              Yalnız onayladığın takipçiler görür. Takip istekleri
              bildirimlerine düşer.
            </small>
          </span>
        </label>
      </fieldset>
      {me?.styling &&
        !!items.length &&
        (["bannerId", "avatarId"] as const).map((key) => (
          <fieldset className="style-picker" key={key}>
            <legend>
              {key === "bannerId" ? "Profil kapağı" : "Oyuncu simgesi"}
            </legend>
            <div>
              <button
                type="button"
                aria-pressed={!style[key]}
                onClick={() => change({ ...style, [key]: null })}
              >
                Otomatik
              </button>
              {items
                .filter((i) => publicArt(i.cover))
                .map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    aria-label={i.title}
                    aria-pressed={style[key] === i.id}
                    onClick={() => change({ ...style, [key]: i.id })}
                  >
                    <CoverArt src={publicArt(i.cover)} />
                  </button>
                ))}
            </div>
          </fieldset>
        ))}
      <p className="muted small">
        Notların, oynama oturumların, kopya ayrıntıların ve incelemelerin her
        zaman sana özel kalır.
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="button-row">
        <button
          className="button primary"
          disabled={busy || !valid.success || !name.trim()}
        >
          {me ? "Kaydet" : "Profili oluştur"}
        </button>
        {onCancel && (
          <button type="button" className="button" onClick={onCancel}>
            Vazgeç
          </button>
        )}
      </div>
    </form>
  );
}
