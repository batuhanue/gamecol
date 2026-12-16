-- Topluluk: public profiles, posts with automatic activity, comments and follows.
-- Additive only: the 005 posts and likes keep working for the previous release.
CREATE TABLE IF NOT EXISTS ludex.profiles(
 user_id text PRIMARY KEY,
 handle text NOT NULL UNIQUE CHECK(handle ~ '^[a-z0-9_.]{3,20}$'),
 display_name text NOT NULL CHECK(char_length(display_name) BETWEEN 1 AND 40),
 bio text NOT NULL DEFAULT '' CHECK(char_length(bio)<=280),
 share_activity boolean NOT NULL DEFAULT true,
 public_library boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE ludex.posts ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'text';
ALTER TABLE ludex.posts ADD COLUMN IF NOT EXISTS game jsonb;
ALTER TABLE ludex.posts ADD COLUMN IF NOT EXISTS payload jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE ludex.posts ALTER COLUMN nickname DROP NOT NULL;
ALTER TABLE ludex.posts ALTER COLUMN title DROP NOT NULL;
DO $$ BEGIN
 ALTER TABLE ludex.posts ADD CONSTRAINT posts_kind CHECK(kind IN ('text','add','rating','best','bulk'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS posts_author_recent ON ludex.posts(author,created_at DESC);
CREATE TABLE IF NOT EXISTS ludex.comments(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 post uuid NOT NULL REFERENCES ludex.posts(id) ON DELETE CASCADE,
 author text NOT NULL,
 body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 600),
 created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS comments_post ON ludex.comments(post,created_at);
CREATE TABLE IF NOT EXISTS ludex.follows(
 follower text NOT NULL,
 followee text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(follower,followee),
 CHECK(follower<>followee));
CREATE INDEX IF NOT EXISTS follows_followee ON ludex.follows(followee);

CREATE OR REPLACE FUNCTION ludex.social_iso(t timestamptz) RETURNS text LANGUAGE sql IMMUTABLE AS $$
 SELECT to_char(t AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') $$;

-- A game as the community sees it: the person's chosen cover, never their copies or notes.
CREATE OR REPLACE FUNCTION ludex.social_game(e ludex.entries) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_strip_nulls(jsonb_build_object(
  'id',e.game_id,
  'title',COALESCE(e.experience#>>'{game,title}',g.metadata->>'title',e.game_id),
  'cover',NULLIF(COALESCE(e.experience#>>'{artwork,cover}',e.experience#>>'{game,cover}',g.metadata->>'cover'),''),
  'year',CASE WHEN COALESCE(e.experience#>>'{game,year}',g.metadata->>'year') ~ '^[0-9]{4}$' THEN COALESCE(e.experience#>>'{game,year}',g.metadata->>'year')::integer END,
  'color',COALESCE(e.experience#>>'{game,color}',g.metadata->>'color')))
 FROM ludex.games g WHERE g.id=e.game_id $$;

CREATE OR REPLACE FUNCTION ludex.social_me(uid text) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_object('handle',handle,'name',display_name,'bio',bio,'shareActivity',share_activity,'publicLibrary',public_library)
 FROM ludex.profiles WHERE user_id=uid $$;

CREATE OR REPLACE FUNCTION ludex.social_save_profile(uid text,p jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO ludex.profiles(user_id,handle,display_name,bio,share_activity,public_library)
 VALUES(uid,lower(p->>'handle'),p->>'name',COALESCE(p->>'bio',''),(p->>'shareActivity')::boolean,(p->>'publicLibrary')::boolean)
 ON CONFLICT(user_id) DO UPDATE SET handle=EXCLUDED.handle,display_name=EXCLUDED.display_name,bio=EXCLUDED.bio,
  share_activity=EXCLUDED.share_activity,public_library=EXCLUDED.public_library;
 -- Turning sharing off takes the automatic posts down with it; written posts stay.
 IF NOT (p->>'shareActivity')::boolean THEN
  DELETE FROM ludex.posts WHERE author=uid AND kind<>'text';
 END IF;
 RETURN ludex.social_me(uid);
END $$;

-- Automatic moments from a saved archive. Nothing is recorded without a profile that shares.
CREATE OR REPLACE FUNCTION ludex.social_record(uid text,events jsonb) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE ev jsonb; n integer:=0;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM ludex.profiles WHERE user_id=uid AND share_activity) THEN RETURN 0; END IF;
 FOR ev IN SELECT value FROM jsonb_array_elements(events) LIMIT 40 LOOP
  IF ev->>'kind' NOT IN ('add','rating','best','bulk') THEN CONTINUE; END IF;
  IF ev->>'kind'='rating' THEN
   -- A score changed again soon after replaces its own post instead of repeating it.
   DELETE FROM ludex.posts WHERE author=uid AND kind='rating' AND game->>'id'=ev#>>'{game,id}' AND created_at>now()-interval '30 minutes';
  ELSIF ev->>'kind'='add' AND EXISTS(SELECT 1 FROM ludex.posts WHERE author=uid AND kind='add' AND game->>'id'=ev#>>'{game,id}' AND created_at>now()-interval '1 day') THEN
   CONTINUE;
  END IF;
  INSERT INTO ludex.posts(author,kind,body,game,payload) VALUES(uid,ev->>'kind','',ev->'game',ev-ARRAY['kind','game']);
  n:=n+1;
 END LOOP;
 RETURN n;
END $$;

CREATE OR REPLACE FUNCTION ludex.social_post(p ludex.posts,viewer text) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_object(
  'id',p.id,'kind',p.kind,
  'body',CASE WHEN p.title IS NOT NULL AND p.game IS NULL THEN p.title||E'\n\n'||p.body ELSE p.body END,
  'game',p.game,'payload',p.payload,'createdAt',ludex.social_iso(p.created_at),
  'author',jsonb_build_object('handle',a.handle,'name',COALESCE(a.display_name,p.nickname,'Ludex üyesi')),
  'mine',p.author=viewer,
  'likes',(SELECT count(*)::int FROM ludex.likes WHERE post=p.id),
  'liked',EXISTS(SELECT 1 FROM ludex.likes WHERE post=p.id AND member=viewer),
  'comments',(SELECT count(*)::int FROM ludex.comments WHERE post=p.id))
 FROM (SELECT 1) one LEFT JOIN ludex.profiles a ON a.user_id=p.author $$;

-- scope: all | following | user (target = handle). Newest first, before a cursor.
CREATE OR REPLACE FUNCTION ludex.social_feed(viewer text,scope text,target text,before timestamptz,lim integer) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT COALESCE(jsonb_agg(ludex.social_post(x,viewer) ORDER BY x.created_at DESC,x.id),'[]'::jsonb) FROM (
  SELECT p.* FROM ludex.posts p LEFT JOIN ludex.profiles a ON a.user_id=p.author
  WHERE (before IS NULL OR p.created_at<before)
   AND (p.kind='text' OR a.share_activity)
   AND CASE scope
    WHEN 'following' THEN p.author=viewer OR p.author IN (SELECT followee FROM ludex.follows WHERE follower=viewer)
    WHEN 'user' THEN a.handle=lower(target)
    ELSE true END
  ORDER BY p.created_at DESC,p.id LIMIT LEAST(GREATEST(lim,1),50)) x $$;

CREATE OR REPLACE FUNCTION ludex.social_comments(viewer text,post_id uuid) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT COALESCE(jsonb_agg(jsonb_build_object('id',c.id,'body',c.body,'createdAt',ludex.social_iso(c.created_at),
  'author',jsonb_build_object('handle',a.handle,'name',COALESCE(a.display_name,'Ludex üyesi')),'mine',c.author=viewer) ORDER BY c.created_at),'[]'::jsonb)
 FROM ludex.comments c LEFT JOIN ludex.profiles a ON a.user_id=c.author WHERE c.post=post_id $$;

CREATE OR REPLACE FUNCTION ludex.social_profile(viewer text,target text) RETURNS jsonb LANGUAGE sql STABLE AS $$
 WITH p AS (SELECT *,(public_library OR user_id=viewer) AS visible FROM ludex.profiles WHERE handle=lower(target)),
 active AS (SELECT e.* FROM ludex.entries e,p WHERE e.user_id=p.user_id AND e.active AND p.visible)
 SELECT jsonb_build_object(
  'handle',p.handle,'name',p.display_name,'bio',p.bio,'joinedAt',ludex.social_iso(p.created_at),
  'self',p.user_id=viewer,
  'following',EXISTS(SELECT 1 FROM ludex.follows WHERE follower=viewer AND followee=p.user_id),
  'followers',(SELECT count(*)::int FROM ludex.follows WHERE followee=p.user_id),
  'followingCount',(SELECT count(*)::int FROM ludex.follows WHERE follower=p.user_id),
  'stats',jsonb_build_object('games',(SELECT count(*)::int FROM active),'rated',(SELECT count(rating)::int FROM active),
   'average',(SELECT round(avg(rating),1)::float FROM active)),
  'best',(SELECT ludex.social_game(e)||jsonb_build_object('reason',b.reason) FROM ludex.best_history b JOIN ludex.entries e ON e.user_id=b.user_id AND e.game_id=b.game_id
   WHERE b.user_id=p.user_id AND b.ended_at IS NULL AND p.visible ORDER BY b.selected_at DESC LIMIT 1),
  'awards',COALESCE((SELECT jsonb_agg(jsonb_build_object('year',c.year,'title',k.title,'game',ludex.social_game(e)) ORDER BY c.year DESC,k.position)
   FROM ludex.winners w JOIN ludex.categories k ON k.user_id=w.user_id AND k.ceremony_id=w.ceremony_id AND k.id=w.category_id
   JOIN ludex.ceremonies c ON c.user_id=w.user_id AND c.id=w.ceremony_id
   JOIN ludex.entries e ON e.user_id=w.user_id AND e.game_id=w.game_id
   WHERE w.user_id=p.user_id AND p.visible),'[]'::jsonb),
  'library',CASE WHEN p.visible THEN COALESCE((SELECT jsonb_agg(ludex.social_game(e)||jsonb_build_object('rating',e.rating::float,
   'status',COALESCE(e.experience->>'status','backlog'),'favorite',COALESCE((e.experience->>'favorite')::boolean,false))
   ORDER BY e.experience->>'updatedAt' DESC NULLS LAST) FROM active e),'[]'::jsonb) END)
 FROM p $$;

CREATE OR REPLACE FUNCTION ludex.social_search(q text) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT COALESCE(jsonb_agg(jsonb_build_object('handle',x.handle,'name',x.display_name,'games',x.games) ORDER BY x.rank,x.games DESC),'[]'::jsonb) FROM (
  SELECT p.handle,p.display_name,
   CASE WHEN p.handle=lower(q) THEN 0 WHEN p.handle LIKE lower(q)||'%' THEN 1 ELSE 2 END rank,
   CASE WHEN p.public_library THEN (SELECT count(*)::int FROM ludex.entries e WHERE e.user_id=p.user_id AND e.active) ELSE 0 END games
  FROM ludex.profiles p
  WHERE q='' OR p.handle LIKE '%'||lower(q)||'%' OR lower(p.display_name) LIKE '%'||lower(q)||'%'
  ORDER BY rank,p.created_at DESC LIMIT 20) x $$;
