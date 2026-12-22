BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $local$ BEGIN IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local test publication only'; END IF; END $local$;
CREATE TABLE public.local_catalog_publications (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 "sourceKind" varchar(16) NOT NULL CHECK("sourceKind" IN ('ARTIST_RELEASE','OFFICIAL_TRACK')),
 "sourceId" uuid NOT NULL,
 "sourceRevision" uuid NOT NULL,
 "sourceHash" char(64) NOT NULL CHECK("sourceHash" ~ '^[0-9a-f]{64}$'),
 "releaseId" uuid NOT NULL UNIQUE REFERENCES public.releases(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "artistId" uuid NOT NULL REFERENCES public.artists(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 publisher varchar(160) NOT NULL,
 status varchar(12) NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','WITHDRAWN')),
 "staffId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "publishedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "withdrawnAt" timestamptz(3),
 "withdrawnBy" uuid REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CHECK((status='ACTIVE' AND "withdrawnAt" IS NULL AND "withdrawnBy" IS NULL) OR (status='WITHDRAWN' AND "withdrawnAt" IS NOT NULL AND "withdrawnBy" IS NOT NULL))
);
CREATE UNIQUE INDEX local_catalog_active_source ON public.local_catalog_publications("sourceKind","sourceId") WHERE status='ACTIVE';
CREATE TABLE public.local_catalog_recording_sources (
 "recordingId" uuid PRIMARY KEY REFERENCES public.recordings(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "publicationId" uuid NOT NULL REFERENCES public.local_catalog_publications(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "sourceTrackId" uuid NOT NULL,
 "assetVersion" uuid NOT NULL,
 "fileSha256" char(64) NOT NULL CHECK("fileSha256" ~ '^[0-9a-f]{64}$'),
 UNIQUE("publicationId","sourceTrackId")
);
REVOKE ALL ON public.local_catalog_publications,public.local_catalog_recording_sources FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT SELECT,INSERT,UPDATE(status,"withdrawnAt","withdrawnBy") ON public.local_catalog_publications TO kodoro_staff_owner;
GRANT SELECT,INSERT ON public.local_catalog_recording_sources TO kodoro_staff_owner;
GRANT SELECT (id,"releaseId","artistId",status,"publishedAt") ON public.local_catalog_publications TO kodoro_catalog_owner;
GRANT SELECT ("recordingId","publicationId") ON public.local_catalog_recording_sources TO kodoro_catalog_owner;
GRANT INSERT ON public.artists,public.musical_works,public.recordings,public.releases,public.release_tracks,public.release_artists,public.recording_artists TO kodoro_staff_owner;
GRANT SELECT (id,title,slug) ON public.releases TO kodoro_staff_owner;
GRANT SELECT (report) ON public.artist_draft_audio_analyses TO kodoro_staff_owner;
GRANT USAGE ON SCHEMA kodoro_staff TO kodoro_catalog_owner,kodoro_registration_owner;

-- Private source manifest, never exposed to either catalog or browser.
CREATE FUNCTION kodoro_staff.local_publication_manifest(p_kind text,p_source uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $manifest$
DECLARE doc jsonb; result jsonb; tracks jsonb; revision uuid; source_title text; kind text; artist text; country text; publisher text; source_user uuid;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN NULL; END IF;
 IF p_kind='OFFICIAL_TRACK' THEN
  SELECT t."submissionVersion",t.title,t."artistCredit",jsonb_build_array(jsonb_build_object('id',t.id,'title',t.title,
    'assetVersion',f."assetVersion",'sha256',f.sha256,'duration',q.report->'technical'->'durationSeconds','analysisAt',q."analyzedAt"))
   INTO revision,source_title,artist,tracks
   FROM public.official_catalog_tracks t JOIN public.official_catalog_audio f ON f."trackId"=t.id
   JOIN public.official_audio_quality q ON q."trackId"=f."trackId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256 AND q.verdict='TECHNICAL_PASSED'
   JOIN public.official_catalog_reviews rv ON rv."trackId"=t.id AND rv."submissionVersion"=t."submissionVersion" AND rv."assetVersion"=f."assetVersion" AND rv."fileSha256"=f.sha256 AND rv."analysisAt"=q."analyzedAt" AND rv.decision='APPROVED' AND rv.listened AND rv."rightsVerified"
   WHERE t.id=p_source AND t.status='SUBMITTED';
  IF NOT FOUND THEN RETURN NULL; END IF;
  kind:='SINGLE';publisher:='KÖDÖRÖ MUSIC OFFICIEL';
 ELSIF p_kind='ARTIST_RELEASE' THEN
  SELECT p."userId",p.title,p.kind,a."stageName",a."countryCode",rv."submissionId",rv.snapshot
   INTO source_user,source_title,kind,artist,country,revision,doc
   FROM public.artist_release_plans p JOIN public.artist_access_applications a ON a."userId"=p."userId" AND a.status='APPROVED'
   JOIN public.users u ON u.id=p."userId" AND u.status='ACTIVE'
   JOIN public.artist_release_reviews rv ON rv."releaseId"=p.id AND rv.status='APPROVED_METADATA'
   JOIN public.artist_staff_release_decisions d ON d."submissionId"=rv."submissionId" AND d.decision='APPROVED_METADATA' AND d.listened AND d."rightsVerified"
      AND d."snapshotHash"=encode(sha256(convert_to(rv.snapshot::text,'UTF8')),'hex')
   WHERE p.id=p_source;
  IF NOT FOUND OR doc IS DISTINCT FROM kodoro_staff.artist_release_snapshot(p_source) THEN RETURN NULL; END IF;
  SELECT jsonb_agg(jsonb_build_object('id',t->'id','title',t->'title','assetVersion',f."assetVersion",'sha256',f.sha256,'duration',q.report->'technical'->'durationSeconds','analysisAt',q."analyzedAt") ORDER BY ord)
   INTO tracks FROM jsonb_array_elements(doc->'tracks') WITH ORDINALITY t(t,ord)
   JOIN public.artist_draft_audio_files f ON f."draftId"=(t->>'id')::uuid
   JOIN public.artist_draft_audio_analyses q ON q."draftId"=f."draftId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256 AND q.verdict='TECHNICAL_PASSED';
  IF tracks IS NULL OR jsonb_array_length(tracks)<>jsonb_array_length(doc->'tracks') THEN RETURN NULL; END IF;
  publisher:=artist;
  IF EXISTS(SELECT 1 FROM public.artist_editorial_preparations e WHERE e."releaseId"=p_source AND e.kind='OFFICIAL_PUBLICATION' AND e.status='PREPARED' AND e."reviewSnapshot"=doc) THEN publisher:='KÖDÖRÖ MUSIC OFFICIEL'; END IF;
 ELSE RETURN NULL;
 END IF;
 IF revision IS NULL OR tracks IS NULL OR jsonb_array_length(tracks) NOT BETWEEN 1 AND 30 OR EXISTS(
  SELECT 1 FROM jsonb_array_elements(tracks) t WHERE jsonb_typeof(t->'duration') IS DISTINCT FROM 'number'
    OR (t->>'duration')::numeric NOT BETWEEN 0.001 AND 3600)
 THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('revision',revision,'title',source_title,'kind',kind,'artist',artist,'country',country,'publisher',publisher,'tracks',tracks,
   'rightsSnapshot',CASE WHEN p_kind='ARTIST_RELEASE' THEN doc ELSE NULL END);
END;
$manifest$;
ALTER FUNCTION kodoro_staff.local_publication_manifest(text,uuid) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.local_publication_manifest(text,uuid) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_catalog_owner;

CREATE FUNCTION kodoro_staff.local_publication_visible(p_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $visible$
DECLARE p public.local_catalog_publications%ROWTYPE; manifest jsonb;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN false; END IF;
 SELECT * INTO p FROM public.local_catalog_publications WHERE id=p_id AND status='ACTIVE';
 IF NOT FOUND THEN RETURN false; END IF;
 manifest:=kodoro_staff.local_publication_manifest(p."sourceKind",p."sourceId");
 RETURN coalesce(encode(sha256(convert_to(manifest::text,'UTF8')),'hex')=p."sourceHash" AND (manifest->>'revision')::uuid=p."sourceRevision",false);
END;
$visible$;
ALTER FUNCTION kodoro_staff.local_publication_visible(uuid) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.local_publication_visible(uuid) FROM PUBLIC,kodoro_app,kodoro_registration_owner;
-- View callers need EXECUTE; the function returns only the already-public eligibility boolean.
GRANT EXECUTE ON FUNCTION kodoro_staff.local_publication_visible(uuid) TO kodoro_catalog_owner,kodoro_app,kodoro_registration_owner;

CREATE FUNCTION kodoro_staff.local_publication(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $publish$
DECLARE actor uuid; act text; sourcekind text; source uuid; revision uuid; manifest jsonb; hash_value text; pub uuid; release_id uuid; art uuid; work_id uuid; recording_id uuid; t jsonb; pos int:=0; page_offset int; search text; items jsonb; more boolean;
BEGIN
 actor:=kodoro_staff.read_session(p_hash);
 IF actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.staff_local_identities WHERE id=actor AND role='SUPER_ADMIN') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF current_database()<>'kodoro_music_dev' OR p_input IS NULL OR jsonb_typeof(p_input)<>'object' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 act:=p_input->>'action';
 IF act='LIST' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>3 OR NOT p_input ?& ARRAY['action','query','offset']
   OR jsonb_typeof(p_input->'query')<>'string' OR length(p_input->>'query')>80 OR (p_input->>'query')~'[[:cntrl:]]'
   OR jsonb_typeof(p_input->'offset')<>'number' OR coalesce(p_input->>'offset','')!~'^([0-9]{1,4}|10000)$'
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  page_offset:=(p_input->>'offset')::int;search:=lower(trim(p_input->>'query'));
  WITH sources AS (
   SELECT 'ARTIST_RELEASE'::text AS k,p.id AS sid FROM public.artist_release_plans p
   UNION ALL SELECT 'OFFICIAL_TRACK',t.id FROM public.official_catalog_tracks t
  ), manifests AS MATERIALIZED (
   SELECT k,sid,kodoro_staff.local_publication_manifest(k,sid) AS doc FROM sources
  ), result AS (
   SELECT m.k,m.sid,m.doc,p.id AS pid,p."releaseId",coalesce(m.doc->>'title',r.title) AS title,
    CASE WHEN p.id IS NULL THEN 'READY' WHEN kodoro_staff.local_publication_visible(p.id) THEN 'ACTIVE' ELSE 'STALE' END AS status
   FROM manifests m LEFT JOIN public.local_catalog_publications p ON p."sourceKind"=m.k AND p."sourceId"=m.sid AND p.status='ACTIVE'
   LEFT JOIN public.releases r ON r.id=p."releaseId"
   WHERE m.doc IS NOT NULL OR p.id IS NOT NULL
   UNION ALL
   SELECT p."sourceKind",p."sourceId",NULL::jsonb,p.id,p."releaseId",r.title,'STALE' FROM public.local_catalog_publications p JOIN public.releases r ON r.id=p."releaseId"
   WHERE p.status='ACTIVE' AND NOT EXISTS(SELECT 1 FROM sources s WHERE s.k=p."sourceKind" AND s.sid=p."sourceId")
  ), page AS (
   SELECT *,row_number() OVER(ORDER BY title,sid,k) rn FROM result WHERE search='' OR strpos(lower(title),search)>0 ORDER BY title,sid,k OFFSET page_offset LIMIT 51
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('sourceKind',k,'sourceId',sid,'title',title,'artist',doc->>'artist','publisher',doc->>'publisher',
    'revision',doc->>'revision','sourceHash',CASE WHEN doc IS NULL THEN NULL ELSE encode(sha256(convert_to(doc::text,'UTF8')),'hex') END,
    'publicationId',pid,'releaseId',"releaseId",'status',status) ORDER BY rn) FILTER(WHERE rn<=page_offset+50),'[]'::jsonb),count(*)>50
   INTO items,more FROM page;
  RETURN QUERY SELECT 'OK'::text,jsonb_build_object('kind','LIST','items',items,'offset',page_offset,'hasMore',more,'localOnly',true,'playbackEnabled',false,'paymentEnabled',false);RETURN;
 END IF;
 IF act='WITHDRAW' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>2 OR coalesce(p_input->>'publicationId','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  pub:=(p_input->>'publicationId')::uuid;
  UPDATE public.local_catalog_publications SET status='WITHDRAWN',"withdrawnAt"=clock_timestamp(),"withdrawnBy"=actor WHERE id=pub AND status='ACTIVE';
  IF NOT FOUND THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  RETURN QUERY SELECT 'OK'::text,jsonb_build_object('action',act,'publicationId',pub,'done',true,'localOnly',true);RETURN;
 END IF;
 IF act IS DISTINCT FROM 'PUBLISH_LOCAL' OR (SELECT count(*) FROM jsonb_object_keys(p_input))<>6 OR NOT p_input ?& ARRAY['action','sourceKind','sourceId','revision','sourceHash','confirm']
 OR coalesce(p_input->>'sourceKind','') NOT IN ('ARTIST_RELEASE','OFFICIAL_TRACK') OR coalesce(p_input->>'sourceId','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
 OR coalesce(p_input->>'revision','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' OR coalesce(p_input->>'sourceHash','')!~'^[0-9a-f]{64}$' OR p_input->>'confirm' IS DISTINCT FROM 'PUBLIER-LOCAL'
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 sourcekind:=p_input->>'sourceKind';source:=(p_input->>'sourceId')::uuid;revision:=(p_input->>'revision')::uuid;
 PERFORM pg_advisory_xact_lock(975412);
 IF EXISTS(SELECT 1 FROM public.local_catalog_publications WHERE "sourceKind"=sourcekind AND "sourceId"=source AND status='ACTIVE') OR (SELECT count(*) FROM public.local_catalog_publications)>=200 THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
 manifest:=kodoro_staff.local_publication_manifest(sourcekind,source);
 hash_value:=encode(sha256(convert_to(manifest::text,'UTF8')),'hex');
 IF manifest IS NULL OR (manifest->>'revision')::uuid<>revision OR hash_value<>p_input->>'sourceHash' THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
 -- Canonical rows remain DRAFT. Only the guarded local view exposes them.
 art:=gen_random_uuid();release_id:=gen_random_uuid();pub:=gen_random_uuid();
 INSERT INTO public.artists(id,slug,"stageName","countryCode",status,"updatedAt") VALUES(art,'local-'||art::text,manifest->>'artist',manifest->>'country','PENDING',clock_timestamp());
 INSERT INTO public.releases(id,slug,title,description,type,status,"updatedAt") VALUES(release_id,'local-'||release_id::text,manifest->>'title',
 'Publié par '||(manifest->>'publisher')||' · Catalogue de test local', (manifest->>'kind')::public."ReleaseType",'DRAFT',clock_timestamp());
 INSERT INTO public.release_artists("releaseId","artistId",role,position) VALUES(release_id,art,'PRIMARY',0);
 INSERT INTO public.local_catalog_publications(id,"sourceKind","sourceId","sourceRevision","sourceHash","releaseId","artistId",publisher,"staffId")
 VALUES(pub,sourcekind,source,revision,hash_value,release_id,art,manifest->>'publisher',actor);
 FOR t IN SELECT jsonb_array_elements(manifest->'tracks') LOOP
  pos:=pos+1;work_id:=gen_random_uuid();recording_id:=gen_random_uuid();
  INSERT INTO public.musical_works(id,title,"updatedAt") VALUES(work_id,t->>'title',clock_timestamp());
  INSERT INTO public.recordings(id,"workId",title,"durationSeconds",status,"updatedAt") VALUES(recording_id,work_id,t->>'title',greatest(1,round((t->>'duration')::numeric)::integer),'DRAFT',clock_timestamp());
  INSERT INTO public.recording_artists("recordingId","artistId",role,position) VALUES(recording_id,art,'PRIMARY',0);
  INSERT INTO public.release_tracks(id,"releaseId","recordingId","discNumber","trackNumber") VALUES(gen_random_uuid(),release_id,recording_id,1,pos);
  INSERT INTO public.local_catalog_recording_sources("recordingId","publicationId","sourceTrackId","assetVersion","fileSha256") VALUES(recording_id,pub,(t->>'id')::uuid,(t->>'assetVersion')::uuid,t->>'sha256');
 END LOOP;
 IF NOT kodoro_staff.local_publication_visible(pub) THEN RAISE EXCEPTION 'Source changed during local publication'; END IF;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('action',act,'publicationId',pub,'done',true,'localOnly',true);
END;
$publish$;
ALTER FUNCTION kodoro_staff.local_publication(text,jsonb) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.local_publication(text,jsonb) FROM PUBLIC,kodoro_registration_owner,kodoro_app,kodoro_catalog_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.local_publication(text,jsonb) TO kodoro_app;
CREATE OR REPLACE VIEW kodoro_catalog.public_releases
WITH (security_barrier = true)
AS
SELECT
    r.id,
    r.slug,
    r.title,
    r.description,
    r.type::text AS type,
    r."releaseDate" AS release_date,
    r."publishedAt" AS published_at,
    (
        SELECT count(*)::integer
        FROM public.release_tracks rt
        WHERE rt."releaseId" = r.id
    ) AS track_count
FROM public.releases r
WHERE r.status = 'PUBLISHED'
AND r."publishedAt" IS NOT NULL
AND r."publishedAt" <= CURRENT_TIMESTAMP
AND (
    r."releaseDate" IS NULL
    OR r."releaseDate" <=
       (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date
)
AND EXISTS (
    SELECT 1
    FROM public.release_tracks rt
    WHERE rt."releaseId" = r.id
)
AND NOT EXISTS (
    SELECT 1
    FROM public.release_tracks rt
    JOIN public.recordings rec
      ON rec.id = rt."recordingId"
    WHERE rt."releaseId" = r.id
    AND rec.status <> 'PUBLISHED'
)
AND EXISTS (
    SELECT 1
    FROM public.release_artists ra
    JOIN public.artists a
      ON a.id = ra."artistId"
    WHERE ra."releaseId" = r.id
    AND ra.role = 'PRIMARY'
    AND a.status = 'VERIFIED'
)
AND NOT EXISTS (
    SELECT 1
    FROM public.release_artists ra
    JOIN public.artists a
      ON a.id = ra."artistId"
    WHERE ra."releaseId" = r.id
    AND a.status <> 'VERIFIED'
)
AND NOT EXISTS (
    SELECT 1
    FROM public.release_tracks rt
    WHERE rt."releaseId" = r.id
    AND NOT EXISTS (
        SELECT 1
        FROM public.recording_artists ca
        JOIN public.artists a
          ON a.id = ca."artistId"
        WHERE ca."recordingId" = rt."recordingId"
        AND ca.role = 'PRIMARY'
        AND a.status = 'VERIFIED'
    )
)
AND NOT EXISTS (
    SELECT 1
    FROM public.release_tracks rt
    JOIN public.recording_artists ca
      ON ca."recordingId" = rt."recordingId"
    JOIN public.artists a
      ON a.id = ca."artistId"
    WHERE rt."releaseId" = r.id
    AND a.status <> 'VERIFIED'
)
UNION ALL SELECT r.id,r.slug,r.title,r.description,r.type::text AS type,r."releaseDate" AS release_date,p."publishedAt" AS published_at,
 (SELECT count(*)::integer FROM public.release_tracks rt WHERE rt."releaseId"=r.id) AS track_count
 FROM public.local_catalog_publications p JOIN public.releases r ON r.id=p."releaseId"
 WHERE r.status='DRAFT' AND p.status='ACTIVE' AND kodoro_staff.local_publication_visible(p.id);
CREATE OR REPLACE VIEW kodoro_catalog.public_recordings
WITH (security_barrier = true)
AS
SELECT
    rec.id,
    rec.title,
    rec."durationSeconds" AS duration_seconds,
    g.slug AS genre_slug,
    g.name AS genre_name
FROM public.recordings rec
LEFT JOIN public.genres g
  ON g.id = rec."genreId"
WHERE rec.status = 'PUBLISHED'
AND EXISTS (
    SELECT 1
    FROM public.release_tracks rt
    JOIN kodoro_catalog.public_releases r
      ON r.id = rt."releaseId"
    WHERE rt."recordingId" = rec.id
)
 OR (rec.status='DRAFT' AND EXISTS(SELECT 1 FROM public.local_catalog_recording_sources s JOIN public.local_catalog_publications p ON p.id=s."publicationId"
  JOIN kodoro_catalog.public_releases vr ON vr.id=p."releaseId" WHERE s."recordingId"=rec.id AND p.status='ACTIVE' AND kodoro_staff.local_publication_visible(p.id)));
CREATE OR REPLACE VIEW kodoro_catalog.public_artists
WITH (security_barrier = true)
AS
SELECT
    a.id,
    a.slug,
    a."stageName" AS stage_name,
    a.biography,
    a."countryCode" AS country_code
FROM public.artists a
WHERE a.status = 'VERIFIED'
AND (
    EXISTS (
        SELECT 1
        FROM public.release_artists ra
        JOIN kodoro_catalog.public_releases r
          ON r.id = ra."releaseId"
        WHERE ra."artistId" = a.id
    )
    OR EXISTS (
        SELECT 1
        FROM public.recording_artists ca
        JOIN kodoro_catalog.public_recordings rec
          ON rec.id = ca."recordingId"
        WHERE ca."artistId" = a.id
    )
)
 OR (a.status='PENDING' AND EXISTS(SELECT 1 FROM public.local_catalog_publications p JOIN kodoro_catalog.public_releases r ON r.id=p."releaseId"
 WHERE p."artistId"=a.id AND p.status='ACTIVE' AND kodoro_staff.local_publication_visible(p.id)));
COMMIT;
