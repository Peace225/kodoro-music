BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $local$ BEGIN IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local playback only'; END IF; END $local$;
GRANT SELECT (id,"releaseId","sourceKind") ON public.local_catalog_publications TO kodoro_local_purchase_owner;
GRANT SELECT ("publicationId","productId") ON public.local_purchase_offers TO kodoro_local_purchase_owner;
GRANT SELECT ON public.local_catalog_recording_sources TO kodoro_local_purchase_owner;
GRANT SELECT ("releaseId","recordingId","discNumber","trackNumber") ON public.release_tracks TO kodoro_local_purchase_owner;
GRANT SELECT (id,title,"durationSeconds") ON public.recordings TO kodoro_local_purchase_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.local_publication_visible(uuid) TO kodoro_local_purchase_owner;
GRANT USAGE ON SCHEMA kodoro_auth TO kodoro_official_preview_owner;
GRANT SELECT ("policyVersion") ON public.artist_draft_audio_analyses TO kodoro_official_preview_owner;
GRANT CREATE ON SCHEMA kodoro_auth TO kodoro_local_purchase_owner,kodoro_official_preview_owner;

CREATE FUNCTION kodoro_auth.local_purchase_scope(p_hash text,p_purchase uuid)
RETURNS TABLE(state text,pub uuid,rel uuid,kind text) LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $scope$
DECLARE buyer uuid; p record;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::uuid,NULL::uuid,NULL::text; RETURN; END IF;
 buyer:=kodoro_auth.local_purchase_actor(p_hash);
 IF buyer IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::uuid,NULL::uuid,NULL::text; RETURN; END IF;
 SELECT l.id,l."releaseId",l."sourceKind" INTO p
 FROM public.listener_purchase_access a JOIN public.local_simulated_purchases s ON s."purchaseAccessId"=a.id
 JOIN public.local_catalog_publications l ON l.id=s."publicationId"
 JOIN public.local_purchase_offers o ON o."publicationId"=l.id AND o."productId"=a."productId"
 WHERE a.id=p_purchase AND a."userId"=buyer AND a."revokedAt" IS NULL AND s."chargedAmount"=0;
 IF NOT FOUND OR NOT coalesce(kodoro_staff.local_publication_visible(p.id),false) THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::uuid,NULL::uuid,NULL::text; RETURN; END IF;
 RETURN QUERY SELECT 'OK'::text,p.id,p."releaseId",p."sourceKind"::text;
END $scope$;
ALTER FUNCTION kodoro_auth.local_purchase_scope(text,uuid) OWNER TO kodoro_local_purchase_owner;
REVOKE ALL ON FUNCTION kodoro_auth.local_purchase_scope(text,uuid) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_staff_owner;

CREATE FUNCTION kodoro_auth.local_purchased_tracks(p_hash text,p_purchase uuid)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $tracks$
DECLARE s record; items jsonb;
BEGIN
 SELECT * INTO s FROM kodoro_auth.local_purchase_scope(p_hash,p_purchase);
 IF s.state IS DISTINCT FROM 'OK' THEN RETURN QUERY SELECT s.state,NULL::jsonb; RETURN; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('recordingId',r.id,'title',r.title,'trackNumber',rt."trackNumber",'durationSeconds',r."durationSeconds") ORDER BY rt."discNumber",rt."trackNumber"),'[]'::jsonb)
 INTO items FROM public.local_catalog_recording_sources m
 JOIN public.release_tracks rt ON rt."recordingId"=m."recordingId" AND rt."releaseId"=s.rel
 JOIN public.recordings r ON r.id=m."recordingId" WHERE m."publicationId"=s.pub;
 IF jsonb_array_length(items)=0 OR jsonb_array_length(items)>100 THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('purchaseId',p_purchase,'simulation',true,'items',items);
END $tracks$;
ALTER FUNCTION kodoro_auth.local_purchased_tracks(text,uuid) OWNER TO kodoro_local_purchase_owner;
REVOKE ALL ON FUNCTION kodoro_auth.local_purchased_tracks(text,uuid) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_staff_owner;
GRANT EXECUTE ON FUNCTION kodoro_auth.local_purchased_tracks(text,uuid) TO kodoro_app;

CREATE FUNCTION kodoro_auth.local_purchased_asset(p_hash text,p_purchase uuid,p_recording uuid)
RETURNS TABLE(state text,kind text,source uuid,version uuid,sha text) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $asset$
DECLARE s record; m record;
BEGIN
 SELECT * INTO s FROM kodoro_auth.local_purchase_scope(p_hash,p_purchase);
 IF s.state IS DISTINCT FROM 'OK' THEN RETURN QUERY SELECT s.state,NULL::text,NULL::uuid,NULL::uuid,NULL::text; RETURN; END IF;
 SELECT a."sourceTrackId",a."assetVersion",a."fileSha256" INTO m FROM public.local_catalog_recording_sources a
 JOIN public.release_tracks rt ON rt."recordingId"=a."recordingId" AND rt."releaseId"=s.rel
 WHERE a."publicationId"=s.pub AND a."recordingId"=p_recording;
 IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::text,NULL::uuid,NULL::uuid,NULL::text; RETURN; END IF;
 RETURN QUERY SELECT 'OK'::text,s.kind,m."sourceTrackId",m."assetVersion",m."fileSha256"::text;
END $asset$;
ALTER FUNCTION kodoro_auth.local_purchased_asset(text,uuid,uuid) OWNER TO kodoro_local_purchase_owner;
REVOKE ALL ON FUNCTION kodoro_auth.local_purchased_asset(text,uuid,uuid) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_staff_owner;
GRANT EXECUTE ON FUNCTION kodoro_auth.local_purchased_asset(text,uuid,uuid) TO kodoro_official_preview_owner;

CREATE FUNCTION kodoro_auth.read_local_purchased_audio(p_hash text,p_purchase uuid,p_recording uuid,p_mode text,p_from integer,p_to integer)
RETURNS TABLE(state text,format text,total integer,start_at integer,end_at integer,content bytea)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $audio$
DECLARE g record; f record; lo int; hi int;
BEGIN
 SELECT * INTO g FROM kodoro_auth.local_purchased_asset(p_hash,p_purchase,p_recording);
 IF g.state IS DISTINCT FROM 'OK' THEN RETURN QUERY SELECT g.state,NULL::text,NULL::int,NULL::int,NULL::int,NULL::bytea; RETURN; END IF;
 IF p_mode IS NULL OR p_mode NOT IN ('FULL','HEAD','SLICE','SUFFIX')
 OR (p_mode IN ('FULL','HEAD') AND (p_from IS NOT NULL OR p_to IS NOT NULL))
 OR (p_mode IN ('SLICE','SUFFIX') AND (p_from IS NULL OR p_from<0))
 OR (p_mode='SUFFIX' AND (p_from=0 OR p_to IS NOT NULL))
 OR (p_to IS NOT NULL AND p_to<0)
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::text,NULL::int,NULL::int,NULL::int,NULL::bytea; RETURN; END IF;
 IF g.kind='OFFICIAL_TRACK' THEN
  SELECT a.format::text,a."sizeBytes",a.content INTO f FROM public.official_catalog_audio a
  JOIN public.official_audio_quality q ON q."trackId"=a."trackId" AND q."assetVersion"=a."assetVersion" AND q."fileSha256"=a.sha256
  WHERE a."trackId"=g.source AND a."assetVersion"=g.version AND a.sha256=g.sha AND q.verdict='TECHNICAL_PASSED' AND q."policyVersion"='official-sound-v1';
 ELSIF g.kind='ARTIST_RELEASE' THEN
  SELECT a.format::text,a."sizeBytes",a.content INTO f FROM public.artist_draft_audio_files a
  JOIN public.artist_draft_audio_analyses q ON q."draftId"=a."draftId" AND q."assetVersion"=a."assetVersion" AND q."fileSha256"=a.sha256
  WHERE a."draftId"=g.source AND a."assetVersion"=g.version AND a.sha256=g.sha AND q.verdict='TECHNICAL_PASSED' AND q."policyVersion"='studio-v1-draft';
 ELSE RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::text,NULL::int,NULL::int,NULL::int,NULL::bytea; RETURN;
 END IF;
 IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::text,NULL::int,NULL::int,NULL::int,NULL::bytea; RETURN; END IF;
 lo:=0;hi:=f."sizeBytes"-1;
 IF p_mode='SLICE' THEN lo:=p_from;hi:=least(coalesce(p_to,hi),hi);
 ELSIF p_mode='SUFFIX' THEN lo:=greatest(0,f."sizeBytes"-p_from); END IF;
 IF lo>hi THEN RETURN QUERY SELECT 'RANGE_INVALID'::text,NULL::text,f."sizeBytes",NULL::int,NULL::int,NULL::bytea; RETURN; END IF;
 RETURN QUERY SELECT 'OK'::text,f.format,f."sizeBytes",lo,hi,CASE WHEN p_mode='HEAD' THEN NULL::bytea ELSE substring(f.content,lo+1,hi-lo+1) END;
END $audio$;
ALTER FUNCTION kodoro_auth.read_local_purchased_audio(text,uuid,uuid,text,integer,integer) OWNER TO kodoro_official_preview_owner;
REVOKE ALL ON FUNCTION kodoro_auth.read_local_purchased_audio(text,uuid,uuid,text,integer,integer) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_staff_owner;
GRANT EXECUTE ON FUNCTION kodoro_auth.read_local_purchased_audio(text,uuid,uuid,text,integer,integer) TO kodoro_app;
REVOKE CREATE ON SCHEMA kodoro_auth FROM kodoro_local_purchase_owner,kodoro_official_preview_owner;
COMMIT;
