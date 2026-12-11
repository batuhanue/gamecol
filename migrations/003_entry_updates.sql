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

CREATE OR REPLACE FUNCTION ludex.patch_entry(uid text,expected_version integer,e jsonb,is_active boolean,ranks jsonb) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE actual integer; c jsonb; item jsonb; gid text;
BEGIN
 INSERT INTO ludex.users(id) VALUES(uid) ON CONFLICT DO NOTHING;
 SELECT version INTO actual FROM ludex.users WHERE id=uid FOR UPDATE;
 IF actual<>expected_version THEN RAISE EXCEPTION 'version conflict' USING ERRCODE='40001'; END IF;
 gid:=e#>>'{game,id}';
 INSERT INTO ludex.games(id,igdb_id,metadata) VALUES(gid,(e#>>'{game,igdbId}')::bigint,e->'game') ON CONFLICT(id) DO UPDATE SET igdb_id=COALESCE(ludex.games.igdb_id,EXCLUDED.igdb_id),metadata=EXCLUDED.metadata,refreshed_at=now() WHERE (ludex.games.igdb_id IS NULL OR ludex.games.igdb_id=EXCLUDED.igdb_id) AND (EXCLUDED.igdb_id IS NOT NULL OR ludex.games.igdb_id IS NULL);
 INSERT INTO ludex.entries(user_id,game_id,active,experience,rating,hours) VALUES(uid,gid,is_active,e-ARRAY['game','copies','review','spoiler','rating','hours'],(e->>'rating')::numeric,(e->>'hours')::numeric) ON CONFLICT(user_id,game_id) DO UPDATE SET active=EXCLUDED.active,experience=EXCLUDED.experience,rating=EXCLUDED.rating,hours=EXCLUDED.hours;
 INSERT INTO ludex.reviews VALUES(uid,gid,e->>'review',(e->>'spoiler')::boolean) ON CONFLICT(user_id,game_id) DO UPDATE SET body=EXCLUDED.body,spoiler=EXCLUDED.spoiler;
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
CREATE TABLE IF NOT EXISTS ludex.legacy_imports(user_id text PRIMARY KEY,legacy_version integer NOT NULL,backup_checksum text NOT NULL,imported_at timestamptz NOT NULL DEFAULT now());
CREATE OR REPLACE FUNCTION ludex.import_legacy(uid text,legacy_version integer,backup_hash text,doc jsonb) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE actual integer;
BEGIN
 SELECT version INTO actual FROM public.libraries WHERE owner_id=uid FOR UPDATE;
 IF actual IS NULL OR actual<>legacy_version THEN RAISE EXCEPTION 'legacy version changed' USING ERRCODE='40001'; END IF;
 IF EXISTS(SELECT 1 FROM ludex.legacy_imports i WHERE i.user_id=uid) THEN RETURN 0; END IF;
 IF EXISTS(SELECT 1 FROM ludex.users u WHERE u.id=uid) THEN RAISE EXCEPTION 'target already exists'; END IF;
 actual:=ludex.save_library(uid,0,doc);
 INSERT INTO ludex.legacy_imports VALUES(uid,legacy_version,backup_hash,now());
 RETURN actual;
END $$;
