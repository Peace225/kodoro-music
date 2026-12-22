BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $local$ BEGIN IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local excerpt only'; END IF; END $local$;
CREATE TABLE public.local_preview_permissions (
 "publicationId" uuid PRIMARY KEY REFERENCES public.local_catalog_publications(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "revision" uuid NOT NULL DEFAULT gen_random_uuid(),
 enabled boolean NOT NULL DEFAULT true,
 "rightsReference" varchar(160) NOT NULL CHECK(length(trim("rightsReference")) BETWEEN 3 AND 160 AND "rightsReference" !~ '[[:cntrl:]]'),
 "staffId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "updatedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE public.local_public_preview_assets (
 "recordingId" uuid PRIMARY KEY REFERENCES public.local_catalog_recording_sources("recordingId") ON DELETE RESTRICT ON UPDATE CASCADE,
 "permissionRevision" uuid NOT NULL,
 "assetVersion" uuid NOT NULL,
 "fileSha256" char(64) NOT NULL CHECK("fileSha256"~'^[0-9a-f]{64}$'),
 "durationMs" integer NOT NULL CHECK("durationMs" BETWEEN 1 AND 30000),
 content bytea NOT NULL CHECK(octet_length(content) BETWEEN 256 AND 500000),
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
REVOKE ALL ON public.local_preview_permissions,public.local_public_preview_assets FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT SELECT,INSERT,UPDATE ON public.local_preview_permissions TO kodoro_staff_owner;
GRANT SELECT ("recordingId","permissionRevision","assetVersion","fileSha256","durationMs") ON public.local_public_preview_assets TO kodoro_staff_owner;
CREATE ROLE kodoro_public_preview_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT;
GRANT USAGE ON SCHEMA public,kodoro_staff TO kodoro_public_preview_owner;
GRANT SELECT ON public.local_preview_permissions,public.local_public_preview_assets TO kodoro_public_preview_owner;
GRANT SELECT ("recordingId","publicationId","assetVersion","fileSha256") ON public.local_catalog_recording_sources TO kodoro_public_preview_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.local_publication_visible(uuid) TO kodoro_public_preview_owner;

CREATE FUNCTION kodoro_staff.local_preview_permission(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $perm$
DECLARE actor uuid; pub uuid; act text; role_name text; row_data public.local_preview_permissions%ROWTYPE; ready int; total int;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 actor:=kodoro_staff.read_session(p_hash);
 IF actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 SELECT role INTO role_name FROM public.staff_local_identities WHERE id=actor;
 IF role_name IS DISTINCT FROM 'SUPER_ADMIN' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR coalesce(p_input->>'publicationId','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 act:=p_input->>'action';pub:=(p_input->>'publicationId')::uuid;
 IF act IS NULL OR act NOT IN ('READ','ENABLE','DISABLE') OR
  (SELECT count(*) FROM jsonb_object_keys(p_input))<>(CASE WHEN act='ENABLE' THEN 4 ELSE 2 END)
  OR (act='ENABLE' AND (p_input->'rightsAttested' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(p_input->'rightsReference') IS DISTINCT FROM 'string' OR length(trim(p_input->>'rightsReference')) NOT BETWEEN 3 AND 160 OR p_input->>'rightsReference'~'[[:cntrl:]]'))
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.local_catalog_publications WHERE id=pub) THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
 IF act='ENABLE' AND NOT coalesce(kodoro_staff.local_publication_visible(pub),false) THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
 IF act='ENABLE' THEN
  INSERT INTO public.local_preview_permissions AS p("publicationId","rightsReference","staffId") VALUES(pub,trim(p_input->>'rightsReference'),actor)
  ON CONFLICT("publicationId") DO UPDATE SET enabled=true,revision=gen_random_uuid(),"rightsReference"=EXCLUDED."rightsReference","staffId"=actor,"updatedAt"=clock_timestamp()
  WHERE NOT p.enabled OR p."rightsReference"<>EXCLUDED."rightsReference";
 ELSIF act='DISABLE' THEN
  UPDATE public.local_preview_permissions SET enabled=false,revision=gen_random_uuid(),"staffId"=actor,"updatedAt"=clock_timestamp() WHERE "publicationId"=pub AND enabled;
 END IF;
 SELECT * INTO row_data FROM public.local_preview_permissions WHERE "publicationId"=pub;
 SELECT count(*)::int,count(a."recordingId")::int INTO total,ready
 FROM public.local_catalog_recording_sources s LEFT JOIN public.local_public_preview_assets a ON a."recordingId"=s."recordingId"
  AND a."assetVersion"=s."assetVersion" AND a."fileSha256"=s."fileSha256" AND a."permissionRevision"=row_data.revision
 WHERE s."publicationId"=pub;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('publicationId',pub,'enabled',coalesce(row_data.enabled,false) AND kodoro_staff.local_publication_visible(pub),'totalTracks',total,'readyTracks',CASE WHEN coalesce(row_data.enabled,false) AND kodoro_staff.local_publication_visible(pub) THEN ready ELSE 0 END);
END $perm$;
ALTER FUNCTION kodoro_staff.local_preview_permission(text,jsonb) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.local_preview_permission(text,jsonb) FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.local_preview_permission(text,jsonb) TO kodoro_app;

-- Only the local DBA worker can write a separately encoded excerpt. The web
-- reader never has a privilege on either original audio table.
CREATE FUNCTION kodoro_staff.save_local_public_preview(p_recording uuid,p_revision uuid,p_version uuid,p_sha text,p_ms integer,p_content bytea)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $save$
DECLARE p record;
BEGIN
 IF current_database()<>'kodoro_music_dev' OR current_user<>'kodoro_dev' THEN RETURN 'FORBIDDEN'; END IF;
 SELECT a."publicationId",a.revision,r."durationSeconds" INTO p
 FROM public.local_catalog_recording_sources s JOIN public.local_preview_permissions a ON a."publicationId"=s."publicationId" AND a.enabled
 JOIN public.recordings r ON r.id=s."recordingId"
 WHERE s."recordingId"=p_recording AND s."assetVersion"=p_version AND s."fileSha256"=p_sha AND a.revision=p_revision
 FOR UPDATE OF a;
 IF NOT FOUND OR NOT coalesce(kodoro_staff.local_publication_visible(p."publicationId"),false) THEN RETURN 'CONFLICT'; END IF;
 IF p_ms IS NULL OR p."durationSeconds" IS NULL OR p_ms NOT BETWEEN 1 AND least(30000,(p."durationSeconds"*1000)/3)
 OR p_content IS NULL OR octet_length(p_content) NOT BETWEEN 256 AND 500000
 OR NOT (substring(p_content,1,3)=decode('494433','hex') OR substring(p_content,1,1)=decode('ff','hex'))
 THEN RETURN 'INVALID'; END IF;
 INSERT INTO public.local_public_preview_assets AS prior("recordingId","permissionRevision","assetVersion","fileSha256","durationMs",content)
 VALUES(p_recording,p_revision,p_version,p_sha,p_ms,p_content)
 ON CONFLICT("recordingId") DO UPDATE SET "permissionRevision"=EXCLUDED."permissionRevision","assetVersion"=EXCLUDED."assetVersion","fileSha256"=EXCLUDED."fileSha256","durationMs"=EXCLUDED."durationMs",content=EXCLUDED.content,"createdAt"=clock_timestamp();
 RETURN 'OK';
END $save$;
REVOKE ALL ON FUNCTION kodoro_staff.save_local_public_preview(uuid,uuid,uuid,text,integer,bytea) FROM PUBLIC,kodoro_app,kodoro_staff_owner,kodoro_registration_owner,kodoro_public_preview_owner;

GRANT CREATE ON SCHEMA kodoro_staff TO kodoro_public_preview_owner;
CREATE FUNCTION kodoro_staff.read_local_public_preview(p_recording uuid,p_mode text,p_from integer,p_to integer)
RETURNS TABLE(state text,format text,total integer,start_at integer,end_at integer,content bytea)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $read$
DECLARE f record; lo int; hi int;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::text,NULL::int,NULL::int,NULL::int,NULL::bytea; RETURN; END IF;
 SELECT a.content,octet_length(a.content) AS size INTO f FROM public.local_public_preview_assets a
 JOIN public.local_catalog_recording_sources s ON s."recordingId"=a."recordingId" AND s."assetVersion"=a."assetVersion" AND s."fileSha256"=a."fileSha256"
 JOIN public.local_preview_permissions p ON p."publicationId"=s."publicationId" AND p.enabled AND p.revision=a."permissionRevision"
 WHERE s."recordingId"=p_recording AND kodoro_staff.local_publication_visible(s."publicationId");
 IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::text,NULL::int,NULL::int,NULL::int,NULL::bytea; RETURN; END IF;
 IF p_mode IS NULL OR p_mode NOT IN ('FULL','HEAD','SLICE','SUFFIX')
  OR (p_mode IN ('FULL','HEAD') AND (p_from IS NOT NULL OR p_to IS NOT NULL))
  OR (p_mode IN ('SLICE','SUFFIX') AND (p_from IS NULL OR p_from<0))
  OR (p_mode='SUFFIX' AND (p_from=0 OR p_to IS NOT NULL)) OR (p_to IS NOT NULL AND p_to<0)
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::text,NULL::int,NULL::int,NULL::int,NULL::bytea; RETURN; END IF;
 lo:=0;hi:=f.size-1;
 IF p_mode='SLICE' THEN lo:=p_from;hi:=least(coalesce(p_to,hi),hi);
 ELSIF p_mode='SUFFIX' THEN lo:=greatest(0,f.size-p_from); END IF;
 IF lo>hi THEN RETURN QUERY SELECT 'RANGE_INVALID'::text,NULL::text,f.size,NULL::int,NULL::int,NULL::bytea; RETURN; END IF;
 RETURN QUERY SELECT 'OK'::text,'MP3'::text,f.size,lo,hi,CASE WHEN p_mode='HEAD' THEN NULL::bytea ELSE substring(f.content,lo+1,hi-lo+1) END;
END $read$;
ALTER FUNCTION kodoro_staff.read_local_public_preview(uuid,text,integer,integer) OWNER TO kodoro_public_preview_owner;
REVOKE ALL ON FUNCTION kodoro_staff.read_local_public_preview(uuid,text,integer,integer) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_staff_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.read_local_public_preview(uuid,text,integer,integer) TO kodoro_app;
REVOKE CREATE ON SCHEMA kodoro_staff FROM kodoro_public_preview_owner;
COMMIT;
