-- Additive migration: legacy public.libraries is never modified.
CREATE SCHEMA IF NOT EXISTS ludex;
CREATE TABLE IF NOT EXISTS ludex.users(id text PRIMARY KEY, version integer NOT NULL DEFAULT 0 CHECK(version>=0), preferences jsonb, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS ludex.games(id text PRIMARY KEY, igdb_id bigint UNIQUE, metadata jsonb NOT NULL, refreshed_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS ludex.entries(user_id text REFERENCES ludex.users(id), game_id text REFERENCES ludex.games(id), active boolean NOT NULL, experience jsonb NOT NULL, rating numeric CHECK(rating BETWEEN 0 AND 10), hours numeric NOT NULL CHECK(hours>=0), PRIMARY KEY(user_id,game_id));
CREATE TABLE IF NOT EXISTS ludex.reviews(user_id text,game_id text,body text NOT NULL,spoiler boolean NOT NULL, PRIMARY KEY(user_id,game_id),FOREIGN KEY(user_id,game_id) REFERENCES ludex.entries(user_id,game_id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS ludex.copies(user_id text,game_id text,id text,ownership text NOT NULL CHECK(ownership IN ('physical','digital','subscription','borrowed','none','wishlist')),platform text NOT NULL,details jsonb NOT NULL, PRIMARY KEY(user_id,game_id,id), FOREIGN KEY(user_id,game_id) REFERENCES ludex.entries(user_id,game_id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS ludex.copy_items(user_id text,game_id text,copy_id text,id text,name text NOT NULL,present boolean NOT NULL,condition text NOT NULL,PRIMARY KEY(user_id,game_id,copy_id,id),FOREIGN KEY(user_id,game_id,copy_id) REFERENCES ludex.copies(user_id,game_id,id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS ludex.rankings(user_id text,game_id text,position integer CHECK(position>0),PRIMARY KEY(user_id,game_id),UNIQUE(user_id,position),FOREIGN KEY(user_id,game_id) REFERENCES ludex.entries(user_id,game_id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS ludex.legacy_awards(user_id text REFERENCES ludex.users(id),id text,game_id text REFERENCES ludex.games(id),year integer CHECK(year BETWEEN 1970 AND 2100),title text NOT NULL,PRIMARY KEY(user_id,id));
CREATE TABLE IF NOT EXISTS ludex.ceremonies(user_id text REFERENCES ludex.users(id),id text,year integer NOT NULL CHECK(year BETWEEN 1970 AND 2100),stage text NOT NULL CHECK(stage IN ('draft','nomination','evaluation','reveal','complete')),current_category text,PRIMARY KEY(user_id,id),UNIQUE(user_id,year));
CREATE TABLE IF NOT EXISTS ludex.categories(user_id text,ceremony_id text,id text,title text NOT NULL,type text CHECK(type IN ('goty','category')),notes text NOT NULL,reason text NOT NULL,position integer NOT NULL,PRIMARY KEY(user_id,ceremony_id,id),FOREIGN KEY(user_id,ceremony_id) REFERENCES ludex.ceremonies(user_id,id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS ludex.criteria(user_id text,ceremony_id text,category_id text,id text,name text NOT NULL,weight numeric NOT NULL CHECK(weight>0 AND weight<=100),PRIMARY KEY(user_id,ceremony_id,category_id,id),FOREIGN KEY(user_id,ceremony_id,category_id) REFERENCES ludex.categories(user_id,ceremony_id,id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS ludex.nominations(user_id text,ceremony_id text,category_id text,game_id text REFERENCES ludex.games(id),position integer NOT NULL,PRIMARY KEY(user_id,ceremony_id,category_id,game_id),FOREIGN KEY(user_id,ceremony_id,category_id) REFERENCES ludex.categories(user_id,ceremony_id,id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS ludex.evaluations(user_id text,ceremony_id text,category_id text,game_id text,criterion_id text,score numeric NOT NULL CHECK(score BETWEEN 0 AND 10),PRIMARY KEY(user_id,ceremony_id,category_id,game_id,criterion_id),FOREIGN KEY(user_id,ceremony_id,category_id,game_id) REFERENCES ludex.nominations(user_id,ceremony_id,category_id,game_id) ON DELETE CASCADE,FOREIGN KEY(user_id,ceremony_id,category_id,criterion_id) REFERENCES ludex.criteria(user_id,ceremony_id,category_id,id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS ludex.winners(user_id text,ceremony_id text,category_id text,game_id text,reason text NOT NULL,sealed_at timestamptz NOT NULL,PRIMARY KEY(user_id,ceremony_id,category_id),FOREIGN KEY(user_id,ceremony_id,category_id,game_id) REFERENCES ludex.nominations(user_id,ceremony_id,category_id,game_id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS ludex.award_revisions(user_id text,ceremony_id text,category_id text,position integer,game_id text REFERENCES ludex.games(id),reason text NOT NULL,sealed_at timestamptz NOT NULL,PRIMARY KEY(user_id,ceremony_id,category_id,position),FOREIGN KEY(user_id,ceremony_id,category_id) REFERENCES ludex.categories(user_id,ceremony_id,id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS ludex.best_history(user_id text REFERENCES ludex.users(id),id text,game_id text REFERENCES ludex.games(id),reason text NOT NULL,selected_at timestamptz NOT NULL,ended_at timestamptz,CHECK(ended_at IS NULL OR ended_at>=selected_at),PRIMARY KEY(user_id,id));
CREATE UNIQUE INDEX IF NOT EXISTS one_active_best_per_user ON ludex.best_history(user_id) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS entries_active ON ludex.entries(user_id,active);
CREATE INDEX IF NOT EXISTS winners_game ON ludex.winners(user_id,game_id);

-- Save all user changes atomically, guarded by a row lock and version.
CREATE OR REPLACE FUNCTION ludex.save_library(uid text, expected_version integer, doc jsonb) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE actual integer; e jsonb; c jsonb; item jsonb; ceremony jsonb; category jsonb; r jsonb; pos integer;
BEGIN
 INSERT INTO ludex.users(id) VALUES(uid) ON CONFLICT DO NOTHING;
 SELECT version INTO actual FROM ludex.users WHERE id=uid FOR UPDATE;
 IF actual<>expected_version THEN RAISE EXCEPTION 'version conflict' USING ERRCODE='40001'; END IF;
 IF (doc->>'schemaVersion')::integer<>2 THEN RAISE EXCEPTION 'unsupported schema'; END IF;
 FOR e IN SELECT value FROM jsonb_array_elements((doc->'entries')||(doc->'archivedEntries')) LOOP
  INSERT INTO ludex.games(id,igdb_id,metadata) VALUES(e#>>'{game,id}',(e#>>'{game,igdbId}')::bigint,e->'game') ON CONFLICT(id) DO NOTHING;
 END LOOP;
 -- Dependent rows are replaced inside this transaction; historical records are part of the validated document.
 DELETE FROM ludex.ceremonies WHERE user_id=uid;
 DELETE FROM ludex.legacy_awards WHERE user_id=uid;
 DELETE FROM ludex.best_history WHERE user_id=uid;
 DELETE FROM ludex.entries WHERE user_id=uid;
 FOR e IN SELECT value FROM jsonb_array_elements((doc->'entries')||(doc->'archivedEntries')) LOOP
  INSERT INTO ludex.entries VALUES(uid,e#>>'{game,id}',EXISTS(SELECT 1 FROM jsonb_array_elements(doc->'entries') x WHERE x#>>'{game,id}'=e#>>'{game,id}'),e-ARRAY['game','copies','review','spoiler','rating','hours'],(e->>'rating')::numeric,(e->>'hours')::numeric);
  INSERT INTO ludex.reviews VALUES(uid,e#>>'{game,id}',e->>'review',(e->>'spoiler')::boolean);
  FOR c IN SELECT value FROM jsonb_array_elements(e->'copies') LOOP
   INSERT INTO ludex.copies VALUES(uid,e#>>'{game,id}',c->>'id',c->>'ownership',c->>'platform',c-ARRAY['id','ownership','platform','items']);
   FOR item IN SELECT value FROM jsonb_array_elements(c->'items') LOOP
    INSERT INTO ludex.copy_items VALUES(uid,e#>>'{game,id}',c->>'id',item->>'id',item->>'name',(item->>'present')::boolean,item->>'condition');
   END LOOP;
  END LOOP;
 END LOOP;
 INSERT INTO ludex.rankings SELECT uid,value#>>'{}',ordinality FROM jsonb_array_elements(doc->'ranking') WITH ORDINALITY;
 FOR r IN SELECT value FROM jsonb_array_elements(doc->'awards') LOOP
  INSERT INTO ludex.legacy_awards VALUES(uid,r->>'id',r->>'gameId',(r->>'year')::integer,r->>'title');
 END LOOP;
 FOR ceremony IN SELECT value FROM jsonb_array_elements(doc->'ceremonies') LOOP
  INSERT INTO ludex.ceremonies VALUES(uid,ceremony->>'id',(ceremony->>'year')::integer,ceremony->>'stage',ceremony->>'currentCategory');
  pos:=0;
  FOR category IN SELECT value FROM jsonb_array_elements(ceremony->'categories') LOOP
   pos:=pos+1;
   INSERT INTO ludex.categories VALUES(uid,ceremony->>'id',category->>'id',category->>'title',category->>'type',category->>'notes',category->>'reason',pos);
   FOR r IN SELECT value FROM jsonb_array_elements(category->'criteria') LOOP
    INSERT INTO ludex.criteria VALUES(uid,ceremony->>'id',category->>'id',r->>'id',r->>'name',(r->>'weight')::numeric);
   END LOOP;
   INSERT INTO ludex.nominations SELECT uid,ceremony->>'id',category->>'id',value#>>'{}',ordinality FROM jsonb_array_elements(category->'nominees') WITH ORDINALITY;
   FOR r IN SELECT value FROM jsonb_array_elements(category->'evaluations') LOOP
    INSERT INTO ludex.evaluations VALUES(uid,ceremony->>'id',category->>'id',r->>'gameId',r->>'criterionId',(r->>'score')::numeric);
   END LOOP;
   IF category->>'winner' IS NOT NULL THEN
    INSERT INTO ludex.winners VALUES(uid,ceremony->>'id',category->>'id',category->>'winner',category->>'reason',(category->>'sealedAt')::timestamptz);
   END IF;
   INSERT INTO ludex.award_revisions SELECT uid,ceremony->>'id',category->>'id',ordinality,value->>'gameId',value->>'reason',(value->>'sealedAt')::timestamptz FROM jsonb_array_elements(category->'revisions') WITH ORDINALITY;
  END LOOP;
 END LOOP;
 FOR r IN SELECT value FROM jsonb_array_elements(doc->'bestHistory') LOOP
  INSERT INTO ludex.best_history VALUES(uid,r->>'id',r->>'gameId',r->>'reason',(r->>'selectedAt')::timestamptz,(r->>'endedAt')::timestamptz);
 END LOOP;
 UPDATE ludex.users SET version=version+1,preferences=doc->'preferences',updated_at=now() WHERE id=uid RETURNING version INTO actual;
 RETURN actual;
END $$;

CREATE OR REPLACE FUNCTION ludex.read_library(uid text) RETURNS jsonb LANGUAGE sql STABLE AS $$
WITH entry_docs AS (
 SELECT e.active,e.game_id,e.experience || jsonb_build_object('game',g.metadata,'rating',e.rating,'hours',e.hours,'review',r.body,'spoiler',r.spoiler,'copies',COALESCE((SELECT jsonb_agg(c.details||jsonb_build_object('id',c.id,'ownership',c.ownership,'platform',c.platform,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'present',i.present,'condition',i.condition) ORDER BY i.id) FROM ludex.copy_items i WHERE i.user_id=uid AND i.game_id=c.game_id AND i.copy_id=c.id),'[]'::jsonb)) ORDER BY c.id) FROM ludex.copies c WHERE c.user_id=uid AND c.game_id=e.game_id),'[]'::jsonb)) AS data
 FROM ludex.entries e JOIN ludex.games g ON g.id=e.game_id JOIN ludex.reviews r ON r.user_id=e.user_id AND r.game_id=e.game_id WHERE e.user_id=uid
), category_docs AS (
 SELECT k.ceremony_id,k.position,jsonb_build_object('id',k.id,'title',k.title,'type',k.type,'notes',k.notes,'reason',k.reason,
 'nominees',COALESCE((SELECT jsonb_agg(n.game_id ORDER BY n.position) FROM ludex.nominations n WHERE n.user_id=uid AND n.ceremony_id=k.ceremony_id AND n.category_id=k.id),'[]'::jsonb),
 'criteria',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'weight',r.weight) ORDER BY r.id) FROM ludex.criteria r WHERE r.user_id=uid AND r.ceremony_id=k.ceremony_id AND r.category_id=k.id),'[]'::jsonb),
 'evaluations',COALESCE((SELECT jsonb_agg(jsonb_build_object('gameId',v.game_id,'criterionId',v.criterion_id,'score',v.score)) FROM ludex.evaluations v WHERE v.user_id=uid AND v.ceremony_id=k.ceremony_id AND v.category_id=k.id),'[]'::jsonb),
 'winner',w.game_id,'sealedAt',to_char(w.sealed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'revisions',COALESCE((SELECT jsonb_agg(jsonb_build_object('gameId',a.game_id,'reason',a.reason,'sealedAt',to_char(a.sealed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) ORDER BY a.position) FROM ludex.award_revisions a WHERE a.user_id=uid AND a.ceremony_id=k.ceremony_id AND a.category_id=k.id),'[]'::jsonb)) data
 FROM ludex.categories k LEFT JOIN ludex.winners w ON w.user_id=k.user_id AND w.ceremony_id=k.ceremony_id AND w.category_id=k.id WHERE k.user_id=uid
)
SELECT jsonb_build_object('schemaVersion',2,
 'entries',COALESCE((SELECT jsonb_agg(data ORDER BY game_id) FROM entry_docs WHERE active),'[]'::jsonb),
 'archivedEntries',COALESCE((SELECT jsonb_agg(data ORDER BY game_id) FROM entry_docs WHERE NOT active),'[]'::jsonb),
 'ranking',COALESCE((SELECT jsonb_agg(game_id ORDER BY position) FROM ludex.rankings WHERE user_id=uid),'[]'::jsonb),
 'awards',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'title',title,'year',year,'gameId',game_id)) FROM ludex.legacy_awards WHERE user_id=uid),'[]'::jsonb),
 'ceremonies',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',c.id,'year',c.year,'stage',c.stage,'currentCategory',c.current_category,'categories',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM category_docs WHERE ceremony_id=c.id),'[]'::jsonb))) FROM ludex.ceremonies c WHERE c.user_id=uid),'[]'::jsonb),
 'bestHistory',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'gameId',game_id,'reason',reason,'selectedAt',to_char(selected_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'endedAt',to_char(ended_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) ORDER BY selected_at) FROM ludex.best_history WHERE user_id=uid),'[]'::jsonb)
) || CASE WHEN u.preferences IS NOT NULL AND u.preferences<>'null'::jsonb THEN jsonb_build_object('preferences',u.preferences) ELSE '{}'::jsonb END FROM ludex.users u WHERE u.id=uid;
$$;
