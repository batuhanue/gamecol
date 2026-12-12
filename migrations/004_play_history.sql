-- Additive play-session records and explicit ceremony decision state. Legacy aggregate hours are untouched.
CREATE TABLE IF NOT EXISTS ludex.play_sessions(user_id text,game_id text,id text,play_date date NOT NULL,minutes integer NOT NULL CHECK(minutes BETWEEN 1 AND 1440),platform text NOT NULL,note text NOT NULL,PRIMARY KEY(user_id,game_id,id),FOREIGN KEY(user_id,game_id) REFERENCES ludex.entries(user_id,game_id) ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS play_sessions_by_date ON ludex.play_sessions(user_id,play_date DESC);
ALTER TABLE ludex.ceremonies DROP CONSTRAINT IF EXISTS ceremonies_stage_check;
ALTER TABLE ludex.ceremonies ADD CONSTRAINT ceremonies_stage_check CHECK(stage IN ('draft','nomination','evaluation','decision','reveal','complete'));
-- Preserve any sessions written by older application code in the experience JSON, if present.
INSERT INTO ludex.play_sessions SELECT e.user_id,e.game_id,v->>'id',(v->>'date')::date,(v->>'minutes')::integer,v->>'platform',v->>'note' FROM ludex.entries e CROSS JOIN LATERAL jsonb_array_elements(COALESCE(e.experience->'playSessions','[]'::jsonb)) v ON CONFLICT DO NOTHING;
-- Update one entry without rewriting unrelated ceremonies or ownership records.
CREATE OR REPLACE FUNCTION ludex.save_library(uid text, expected_version integer, doc jsonb) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE actual integer; e jsonb; c jsonb; item jsonb; ceremony jsonb; category jsonb; r jsonb; pos integer;
BEGIN
 INSERT INTO ludex.users(id) VALUES(uid) ON CONFLICT DO NOTHING;
 SELECT version INTO actual FROM ludex.users WHERE id=uid FOR UPDATE;
 IF actual<>expected_version THEN RAISE EXCEPTION 'version conflict' USING ERRCODE='40001'; END IF;
 IF (doc->>'schemaVersion')::integer<>2 THEN RAISE EXCEPTION 'unsupported schema'; END IF;
 FOR e IN SELECT value FROM jsonb_array_elements((doc->'entries')||(doc->'archivedEntries')) LOOP
  INSERT INTO ludex.games(id,igdb_id,metadata) VALUES(e#>>'{game,id}',(e#>>'{game,igdbId}')::bigint,e->'game') ON CONFLICT(id) DO UPDATE SET igdb_id=COALESCE(ludex.games.igdb_id,EXCLUDED.igdb_id),metadata=EXCLUDED.metadata,refreshed_at=now() WHERE (ludex.games.igdb_id IS NULL OR ludex.games.igdb_id=EXCLUDED.igdb_id) AND (EXCLUDED.igdb_id IS NOT NULL OR ludex.games.igdb_id IS NULL);
 END LOOP;
 -- Dependent rows are replaced inside this transaction; historical records are part of the validated document.
 DELETE FROM ludex.ceremonies WHERE user_id=uid;
 DELETE FROM ludex.legacy_awards WHERE user_id=uid;
 DELETE FROM ludex.best_history WHERE user_id=uid;
 DELETE FROM ludex.entries WHERE user_id=uid;
 FOR e IN SELECT value FROM jsonb_array_elements((doc->'entries')||(doc->'archivedEntries')) LOOP
  INSERT INTO ludex.entries VALUES(uid,e#>>'{game,id}',EXISTS(SELECT 1 FROM jsonb_array_elements(doc->'entries') x WHERE x#>>'{game,id}'=e#>>'{game,id}'),e-ARRAY['game','copies','review','spoiler','rating','hours','playSessions'],(e->>'rating')::numeric,(e->>'hours')::numeric);
  INSERT INTO ludex.reviews VALUES(uid,e#>>'{game,id}',e->>'review',(e->>'spoiler')::boolean);
  INSERT INTO ludex.play_sessions SELECT uid,e#>>'{game,id}',v->>'id',(v->>'date')::date,(v->>'minutes')::integer,v->>'platform',v->>'note' FROM jsonb_array_elements(COALESCE(e->'playSessions','[]'::jsonb)) v;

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

CREATE OR REPLACE FUNCTION ludex.patch_entry(uid text,expected_version integer,e jsonb,is_active boolean,ranks jsonb) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE actual integer; c jsonb; item jsonb; gid text;
BEGIN
 INSERT INTO ludex.users(id) VALUES(uid) ON CONFLICT DO NOTHING;
 SELECT version INTO actual FROM ludex.users WHERE id=uid FOR UPDATE;
 IF actual<>expected_version THEN RAISE EXCEPTION 'version conflict' USING ERRCODE='40001'; END IF;
 gid:=e#>>'{game,id}';
 INSERT INTO ludex.games(id,igdb_id,metadata) VALUES(gid,(e#>>'{game,igdbId}')::bigint,e->'game') ON CONFLICT(id) DO UPDATE SET igdb_id=COALESCE(ludex.games.igdb_id,EXCLUDED.igdb_id),metadata=EXCLUDED.metadata,refreshed_at=now() WHERE (ludex.games.igdb_id IS NULL OR ludex.games.igdb_id=EXCLUDED.igdb_id) AND (EXCLUDED.igdb_id IS NOT NULL OR ludex.games.igdb_id IS NULL);
 INSERT INTO ludex.entries(user_id,game_id,active,experience,rating,hours) VALUES(uid,gid,is_active,e-ARRAY['game','copies','review','spoiler','rating','hours','playSessions'],(e->>'rating')::numeric,(e->>'hours')::numeric) ON CONFLICT(user_id,game_id) DO UPDATE SET active=EXCLUDED.active,experience=EXCLUDED.experience,rating=EXCLUDED.rating,hours=EXCLUDED.hours;
 INSERT INTO ludex.reviews VALUES(uid,gid,e->>'review',(e->>'spoiler')::boolean) ON CONFLICT(user_id,game_id) DO UPDATE SET body=EXCLUDED.body,spoiler=EXCLUDED.spoiler;
 DELETE FROM ludex.play_sessions WHERE user_id=uid AND game_id=gid;
 INSERT INTO ludex.play_sessions SELECT uid,gid,v->>'id',(v->>'date')::date,(v->>'minutes')::integer,v->>'platform',v->>'note' FROM jsonb_array_elements(COALESCE(e->'playSessions','[]'::jsonb)) v;

 DELETE FROM ludex.copies WHERE user_id=uid AND game_id=gid;
 FOR c IN SELECT value FROM jsonb_array_elements(e->'copies') LOOP
  INSERT INTO ludex.copies VALUES(uid,gid,c->>'id',c->>'ownership',c->>'platform',c-ARRAY['id','ownership','platform','items']);
  FOR item IN SELECT value FROM jsonb_array_elements(c->'items') LOOP
   INSERT INTO ludex.copy_items VALUES(uid,gid,c->>'id',item->>'id',item->>'name',(item->>'present')::boolean,item->>'condition');
  END LOOP;
 END LOOP;
 IF ranks IS NOT NULL THEN
 DELETE FROM ludex.rankings WHERE user_id=uid;
 INSERT INTO ludex.rankings SELECT uid,value#>>'{}',ordinality FROM jsonb_array_elements(ranks) WITH ORDINALITY;
 END IF;
 UPDATE ludex.users SET version=version+1,updated_at=now() WHERE id=uid RETURNING version INTO actual;
 RETURN actual;
END $$;
CREATE OR REPLACE FUNCTION ludex.read_library(uid text) RETURNS jsonb LANGUAGE sql STABLE AS $$
WITH entry_docs AS (
 SELECT e.active,e.game_id,e.experience || jsonb_build_object('game',g.metadata,'rating',e.rating,'hours',e.hours,'review',r.body,'spoiler',r.spoiler,'playSessions',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'date',to_char(p.play_date,'YYYY-MM-DD'),'minutes',p.minutes,'platform',p.platform,'note',p.note) ORDER BY p.play_date,p.id) FROM ludex.play_sessions p WHERE p.user_id=uid AND p.game_id=e.game_id),'[]'::jsonb),'copies',COALESCE((SELECT jsonb_agg(c.details||jsonb_build_object('id',c.id,'ownership',c.ownership,'platform',c.platform,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'present',i.present,'condition',i.condition) ORDER BY i.id) FROM ludex.copy_items i WHERE i.user_id=uid AND i.game_id=c.game_id AND i.copy_id=c.id),'[]'::jsonb)) ORDER BY c.id) FROM ludex.copies c WHERE c.user_id=uid AND c.game_id=e.game_id),'[]'::jsonb)) AS data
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

CREATE TABLE IF NOT EXISTS ludex.service_checks(owner_id text NOT NULL,service text NOT NULL CHECK(service IN ('igdb','steamgriddb')),last_success timestamptz NOT NULL,PRIMARY KEY(owner_id,service));
