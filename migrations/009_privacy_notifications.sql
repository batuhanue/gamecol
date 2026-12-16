-- Gizli hesaplar ve bildirimler. Additive: 007 and 008 stay as applied.
-- A profile without public_library is a private account: only the owner and
-- accepted followers see its collection, ratings, podium and posts. Following
-- a private account sends a request the owner approves or declines.
ALTER TABLE ludex.follows ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'accepted';
DO $$ BEGIN
 ALTER TABLE ludex.follows ADD CONSTRAINT follows_status CHECK(status IN ('accepted','pending'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS ludex.notifications(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 recipient text NOT NULL,
 actor text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('follow','request','accepted','like','comment')),
 post uuid REFERENCES ludex.posts(id) ON DELETE CASCADE,
 comment uuid REFERENCES ludex.comments(id) ON DELETE CASCADE,
 read boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(recipient<>actor));
CREATE INDEX IF NOT EXISTS notifications_recent ON ludex.notifications(recipient,created_at DESC);
-- One notice per person and act: liking twice or re-following does not stack.
CREATE UNIQUE INDEX IF NOT EXISTS notifications_once ON ludex.notifications(
 recipient,actor,kind,COALESCE(post,'00000000-0000-0000-0000-000000000000'::uuid))
 WHERE kind IN ('follow','request','accepted','like');

-- Whether viewer may see what author shares.
CREATE OR REPLACE FUNCTION ludex.social_sees(viewer text,author text) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT viewer=author
  OR NOT EXISTS(SELECT 1 FROM ludex.profiles WHERE user_id=author AND NOT public_library)
  OR EXISTS(SELECT 1 FROM ludex.follows WHERE follower=viewer AND followee=author AND status='accepted') $$;

-- Notices are written by the database, so every path that likes, comments or
-- follows produces them, and undoing the act takes its notice away.
CREATE OR REPLACE FUNCTION ludex.social_notify_like() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE owner text;
BEGIN
 IF TG_OP='INSERT' THEN
  SELECT author INTO owner FROM ludex.posts WHERE id=NEW.post;
  IF owner IS NOT NULL AND owner<>NEW.member THEN
   INSERT INTO ludex.notifications(recipient,actor,kind,post) VALUES(owner,NEW.member,'like',NEW.post) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
 END IF;
 DELETE FROM ludex.notifications WHERE kind='like' AND actor=OLD.member AND post=OLD.post;
 RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS likes_notify ON ludex.likes;
CREATE TRIGGER likes_notify AFTER INSERT OR DELETE ON ludex.likes FOR EACH ROW EXECUTE FUNCTION ludex.social_notify_like();

CREATE OR REPLACE FUNCTION ludex.social_notify_comment() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE owner text;
BEGIN
 SELECT author INTO owner FROM ludex.posts WHERE id=NEW.post;
 IF owner IS NOT NULL AND owner<>NEW.author THEN
  INSERT INTO ludex.notifications(recipient,actor,kind,post,comment) VALUES(owner,NEW.author,'comment',NEW.post,NEW.id);
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS comments_notify ON ludex.comments;
CREATE TRIGGER comments_notify AFTER INSERT ON ludex.comments FOR EACH ROW EXECUTE FUNCTION ludex.social_notify_comment();

CREATE OR REPLACE FUNCTION ludex.social_notify_follow() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  INSERT INTO ludex.notifications(recipient,actor,kind)
  VALUES(NEW.followee,NEW.follower,CASE WHEN NEW.status='pending' THEN 'request' ELSE 'follow' END) ON CONFLICT DO NOTHING;
  RETURN NEW;
 ELSIF TG_OP='UPDATE' THEN
  IF OLD.status='pending' AND NEW.status='accepted' THEN
   DELETE FROM ludex.notifications WHERE recipient=NEW.followee AND actor=NEW.follower AND kind='request';
   -- The owner just approved it: their copy is already read.
   INSERT INTO ludex.notifications(recipient,actor,kind,read) VALUES(NEW.followee,NEW.follower,'follow',true) ON CONFLICT DO NOTHING;
   INSERT INTO ludex.notifications(recipient,actor,kind) VALUES(NEW.follower,NEW.followee,'accepted') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
 END IF;
 DELETE FROM ludex.notifications WHERE recipient=OLD.followee AND actor=OLD.follower AND kind IN ('follow','request');
 DELETE FROM ludex.notifications WHERE recipient=OLD.follower AND actor=OLD.followee AND kind='accepted';
 RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS follows_notify ON ludex.follows;
CREATE TRIGGER follows_notify AFTER INSERT OR UPDATE OR DELETE ON ludex.follows FOR EACH ROW EXECUTE FUNCTION ludex.social_notify_follow();

-- Follow or unfollow by handle. Returns none | pending | accepted, or null
-- when there is no such profile, it is your own, or you have no profile.
CREATE OR REPLACE FUNCTION ludex.social_follow(uid text,target text,follow_on boolean) RETURNS text LANGUAGE plpgsql AS $$
DECLARE t ludex.profiles; s text;
BEGIN
 SELECT * INTO t FROM ludex.profiles WHERE handle=lower(target);
 IF t.user_id IS NULL OR t.user_id=uid OR NOT EXISTS(SELECT 1 FROM ludex.profiles WHERE user_id=uid) THEN RETURN NULL; END IF;
 IF NOT follow_on THEN
  DELETE FROM ludex.follows WHERE follower=uid AND followee=t.user_id;
  RETURN 'none';
 END IF;
 INSERT INTO ludex.follows(follower,followee,status)
 VALUES(uid,t.user_id,CASE WHEN t.public_library THEN 'accepted' ELSE 'pending' END)
 ON CONFLICT(follower,followee) DO NOTHING;
 SELECT status INTO s FROM ludex.follows WHERE follower=uid AND followee=t.user_id;
 RETURN s;
END $$;

-- The owner of a private account answers a request.
CREATE OR REPLACE FUNCTION ludex.social_respond(uid text,requester text,accept boolean) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
 SELECT user_id INTO r FROM ludex.profiles WHERE handle=lower(requester);
 IF r IS NULL THEN RETURN false; END IF;
 IF accept THEN
  UPDATE ludex.follows SET status='accepted' WHERE follower=r AND followee=uid AND status='pending';
 ELSE
  DELETE FROM ludex.follows WHERE follower=r AND followee=uid AND status='pending';
 END IF;
 RETURN FOUND;
END $$;

CREATE OR REPLACE FUNCTION ludex.social_unread(uid text) RETURNS integer LANGUAGE sql STABLE AS $$
 SELECT count(*)::int FROM ludex.notifications WHERE recipient=uid AND NOT read $$;

CREATE OR REPLACE FUNCTION ludex.social_notifications(uid text) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_object('unread',ludex.social_unread(uid),'items',COALESCE((
  SELECT jsonb_agg(x.j ORDER BY x.created_at DESC) FROM (
   SELECT n.created_at,jsonb_strip_nulls(jsonb_build_object(
    'id',n.id,'kind',n.kind,'read',n.read,'createdAt',ludex.social_iso(n.created_at),
    'actor',jsonb_build_object('handle',a.handle,'name',COALESCE(a.display_name,'Ludex üyesi')),
    'post',n.post,
    'snippet',CASE WHEN n.kind='comment' THEN left(c.body,120)
     WHEN n.post IS NOT NULL THEN COALESCE(NULLIF(left(p.body,80),''),p.game->>'title') END,
    'pending',CASE WHEN n.kind='request' THEN EXISTS(SELECT 1 FROM ludex.follows f
     WHERE f.follower=n.actor AND f.followee=uid AND f.status='pending') END)) j
   FROM ludex.notifications n
   LEFT JOIN ludex.profiles a ON a.user_id=n.actor
   LEFT JOIN ludex.posts p ON p.id=n.post
   LEFT JOIN ludex.comments c ON c.id=n.comment
   WHERE n.recipient=uid ORDER BY n.created_at DESC LIMIT 50) x),'[]'::jsonb)) $$;

-- Saving a public profile lets every waiting request in.
CREATE OR REPLACE FUNCTION ludex.social_save_profile(uid text,p jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO ludex.profiles(user_id,handle,display_name,bio,share_activity,public_library)
 VALUES(uid,lower(p->>'handle'),p->>'name',COALESCE(p->>'bio',''),(p->>'shareActivity')::boolean,(p->>'publicLibrary')::boolean)
 ON CONFLICT(user_id) DO UPDATE SET handle=EXCLUDED.handle,display_name=EXCLUDED.display_name,bio=EXCLUDED.bio,
  share_activity=EXCLUDED.share_activity,public_library=EXCLUDED.public_library;
 IF NOT (p->>'shareActivity')::boolean THEN
  DELETE FROM ludex.posts WHERE author=uid AND kind<>'text';
 END IF;
 IF (p->>'publicLibrary')::boolean THEN
  UPDATE ludex.follows SET status='accepted' WHERE followee=uid AND status='pending';
 END IF;
 RETURN ludex.social_me(uid);
END $$;

-- scope: all | following | user (target = handle) | post (target = id).
CREATE OR REPLACE FUNCTION ludex.social_feed(viewer text,scope text,target text,before timestamptz,lim integer) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT COALESCE(jsonb_agg(ludex.social_post(x,viewer) ORDER BY x.created_at DESC,x.id),'[]'::jsonb) FROM (
  SELECT p.* FROM ludex.posts p LEFT JOIN ludex.profiles a ON a.user_id=p.author
  WHERE (before IS NULL OR p.created_at<before)
   AND (p.kind='text' OR a.share_activity)
   AND ludex.social_sees(viewer,p.author)
   AND CASE scope
    WHEN 'following' THEN p.author=viewer OR p.author IN (SELECT followee FROM ludex.follows WHERE follower=viewer AND status='accepted')
    WHEN 'user' THEN a.handle=lower(target)
    WHEN 'post' THEN p.id::text=target
    ELSE true END
  ORDER BY p.created_at DESC,p.id LIMIT LEAST(GREATEST(lim,1),50)) x $$;

CREATE OR REPLACE FUNCTION ludex.social_comments(viewer text,post_id uuid) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT COALESCE(jsonb_agg(jsonb_build_object('id',c.id,'body',c.body,'createdAt',ludex.social_iso(c.created_at),
  'author',jsonb_build_object('handle',a.handle,'name',COALESCE(a.display_name,'Ludex üyesi')),'mine',c.author=viewer) ORDER BY c.created_at),'[]'::jsonb)
 FROM ludex.comments c LEFT JOIN ludex.profiles a ON a.user_id=c.author
 WHERE c.post=post_id AND EXISTS(SELECT 1 FROM ludex.posts p WHERE p.id=post_id AND ludex.social_sees(viewer,p.author)) $$;

CREATE OR REPLACE FUNCTION ludex.social_profile(viewer text,target text) RETURNS jsonb LANGUAGE sql STABLE AS $$
 WITH p AS (SELECT *,ludex.social_sees(viewer,user_id) AS visible FROM ludex.profiles WHERE handle=lower(target)),
 active AS (SELECT e.* FROM ludex.entries e,p WHERE e.user_id=p.user_id AND e.active AND p.visible)
 SELECT jsonb_build_object(
  'handle',p.handle,'name',p.display_name,'bio',p.bio,'joinedAt',ludex.social_iso(p.created_at),
  'self',p.user_id=viewer,
  'private',NOT p.public_library,
  'locked',NOT p.visible,
  'following',EXISTS(SELECT 1 FROM ludex.follows WHERE follower=viewer AND followee=p.user_id AND status='accepted'),
  'requested',EXISTS(SELECT 1 FROM ludex.follows WHERE follower=viewer AND followee=p.user_id AND status='pending'),
  'followers',(SELECT count(*)::int FROM ludex.follows WHERE followee=p.user_id AND status='accepted'),
  'followingCount',(SELECT count(*)::int FROM ludex.follows WHERE follower=p.user_id AND status='accepted'),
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
 SELECT COALESCE(jsonb_agg(jsonb_build_object('handle',x.handle,'name',x.display_name,'games',x.games,'private',x.private) ORDER BY x.rank,x.games DESC),'[]'::jsonb) FROM (
  SELECT p.handle,p.display_name,NOT p.public_library AS private,
   CASE WHEN p.handle=lower(q) THEN 0 WHEN p.handle LIKE lower(q)||'%' THEN 1 ELSE 2 END rank,
   CASE WHEN p.public_library THEN (SELECT count(*)::int FROM ludex.entries e WHERE e.user_id=p.user_id AND e.active) ELSE 0 END games
  FROM ludex.profiles p
  WHERE q='' OR p.handle LIKE '%'||lower(q)||'%' OR lower(p.display_name) LIKE '%'||lower(q)||'%'
  ORDER BY rank,p.created_at DESC LIMIT 20) x $$;
