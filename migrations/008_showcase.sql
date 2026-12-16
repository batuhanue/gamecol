-- Optional presentation preferences. Only entry ids, never arbitrary image URLs.
ALTER TABLE ludex.profiles ADD COLUMN IF NOT EXISTS banner_id text;
ALTER TABLE ludex.profiles ADD COLUMN IF NOT EXISTS avatar_id text;

CREATE OR REPLACE FUNCTION ludex.social_style(uid text, p jsonb)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE result jsonb;
BEGIN
  IF EXISTS (
    SELECT 1 FROM unnest(ARRAY[p->>'bannerId',p->>'avatarId']) AS x(game_id)
    WHERE x.game_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM ludex.entries e WHERE e.user_id=uid AND e.active AND e.game_id=x.game_id
    )
  ) THEN RAISE EXCEPTION 'Unavailable showcase game' USING ERRCODE='22023'; END IF;
  result := ludex.social_save_profile(uid,p);
  UPDATE ludex.profiles SET banner_id=p->>'bannerId', avatar_id=p->>'avatarId' WHERE user_id=uid;
  RETURN result || jsonb_build_object('bannerId',p->>'bannerId','avatarId',p->>'avatarId','styling',true);
END $$;

CREATE OR REPLACE FUNCTION ludex.social_game(e ludex.entries) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_strip_nulls(jsonb_build_object(
  'id',e.game_id,
  'title',COALESCE(e.experience#>>'{game,title}',g.metadata->>'title',e.game_id),
  'cover',NULLIF(COALESCE(e.experience#>>'{artwork,cover}',e.experience#>>'{game,cover}',g.metadata->>'cover'),''),
  'hero',NULLIF(COALESCE(e.experience#>>'{artwork,hero}',e.experience#>>'{game,hero}',g.metadata->>'hero'),''),
  'genre',COALESCE(e.experience#>>'{game,genre}',g.metadata->>'genre'),
  'year',CASE WHEN COALESCE(e.experience#>>'{game,year}',g.metadata->>'year') ~ '^[0-9]{4}$' THEN COALESCE(e.experience#>>'{game,year}',g.metadata->>'year')::integer END,
  'color',COALESCE(e.experience#>>'{game,color}',g.metadata->>'color')))
 FROM ludex.games g WHERE g.id=e.game_id $$;
