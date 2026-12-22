BEGIN;

CREATE TABLE public.artist_release_rights (
  "releaseId" uuid NOT NULL,
  "draftId" uuid NOT NULL,
  "userId" uuid NOT NULL,
  basis varchar(8) NOT NULL CHECK (basis IN ('ORIGINAL','LICENSE')),
  streaming boolean NOT NULL,
  sale boolean NOT NULL,
  reference varchar(300) NOT NULL DEFAULT '',
  "declaredAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("releaseId","draftId"),
  CONSTRAINT artist_release_rights_scope_check CHECK (streaming OR sale),
  CONSTRAINT artist_release_rights_reference_check CHECK (basis<>'LICENSE' OR char_length(btrim(reference))>=3),
  CONSTRAINT "artist_release_rights_releaseId_userId_fkey" FOREIGN KEY ("releaseId","userId")
    REFERENCES public.artist_release_plans(id,"userId") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "artist_release_rights_draftId_userId_fkey" FOREIGN KEY ("draftId","userId")
    REFERENCES public.artist_studio_drafts(id,"userId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "artist_release_rights_draftId_userId_idx" ON public.artist_release_rights("draftId","userId");

CREATE TABLE public.artist_release_reviews (
  "releaseId" uuid PRIMARY KEY REFERENCES public.artist_release_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "submissionId" uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid() UNIQUE,
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot)='object' AND pg_column_size(snapshot)<=65536),
  status varchar(24) NOT NULL CHECK (status IN ('PENDING','APPROVED_METADATA','CHANGES_REQUIRED','WITHDRAWN')),
  note varchar(500),
  "submittedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" timestamptz(3)
);
CREATE INDEX "artist_release_reviews_status_submittedAt_idx" ON public.artist_release_reviews(status,"submittedAt");
REVOKE ALL ON TABLE public.artist_release_rights,public.artist_release_reviews FROM PUBLIC,kodoro_app;
GRANT SELECT,INSERT,UPDATE ON TABLE public.artist_release_rights,public.artist_release_reviews TO kodoro_registration_owner;

-- This snapshot describes only the reviewed preparation; it does not grant
-- any permission to stream, sell or publish a recording.
CREATE FUNCTION kodoro_auth.artist_release_review_snapshot(p_release uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $snapshot$
  SELECT jsonb_build_object('title',p.title,'kind',p.kind,'tracks',coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id',d.id,'title',d.title,'rights',CASE WHEN r."draftId" IS NULL THEN NULL ELSE
        jsonb_build_object('basis',r.basis,'streaming',r.streaming,'sale',r.sale,'reference',r.reference) END
    ) ORDER BY t.position)
    FROM public.artist_release_plan_tracks t
    JOIN public.artist_studio_drafts d ON d.id=t."draftId" AND d."userId"=p."userId"
    LEFT JOIN public.artist_release_rights r ON r."releaseId"=p.id AND r."draftId"=d.id AND r."userId"=p."userId"
    WHERE t."releaseId"=p.id AND t."userId"=p."userId"
  ),'[]'::jsonb))
  FROM public.artist_release_plans p WHERE p.id=p_release
$snapshot$;
ALTER FUNCTION kodoro_auth.artist_release_review_snapshot(uuid) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_release_review_snapshot(uuid) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_release_review_snapshot(uuid) TO kodoro_dev;

CREATE FUNCTION kodoro_auth.artist_release_review(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $artist$
DECLARE
  v_user uuid; v_release uuid; v_draft uuid; v_action text; v_doc jsonb;
  v_basis text; v_reference text; v_streaming boolean; v_sale boolean; v_current text; v_saved public.artist_release_reviews%ROWTYPE;
  uuid_pattern constant text := '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_hash);
  IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.artist_access_applications a WHERE a."userId"=v_user AND a.status='APPROVED')
  THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
  IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR pg_column_size(p_input)>8192 OR
    jsonb_typeof(p_input->'releaseId') IS DISTINCT FROM 'string' OR (p_input->>'releaseId') !~* uuid_pattern
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  v_release:=(p_input->>'releaseId')::uuid;
  IF NOT EXISTS(SELECT 1 FROM public.artist_release_plans p WHERE p.id=v_release AND p."userId"=v_user)
  THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
  v_action:=p_input->>'action';

  IF v_action='DECLARE' THEN
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) AS x(key) WHERE x.key NOT IN ('action','releaseId','draftId','basis','reference','streaming','sale'))
      OR jsonb_typeof(p_input->'draftId') IS DISTINCT FROM 'string' OR (p_input->>'draftId') !~* uuid_pattern
      OR jsonb_typeof(p_input->'streaming') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p_input->'sale') IS DISTINCT FROM 'boolean'
      OR jsonb_typeof(p_input->'reference') IS DISTINCT FROM 'string'
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    v_draft:=(p_input->>'draftId')::uuid;
    IF NOT EXISTS(SELECT 1 FROM public.artist_release_plan_tracks t WHERE t."releaseId"=v_release AND t."userId"=v_user AND t."draftId"=v_draft)
    THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
    v_basis:=p_input->>'basis'; v_reference:=btrim(p_input->>'reference',E' \t\r\n');
    v_streaming:=(p_input->>'streaming')::boolean; v_sale:=(p_input->>'sale')::boolean;
    IF v_basis IS NULL OR v_basis NOT IN ('ORIGINAL','LICENSE') OR char_length(v_reference)>300
       OR v_reference ~ '[[:cntrl:]]' OR (v_basis='LICENSE' AND char_length(v_reference)<3) OR NOT(v_streaming OR v_sale)
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    INSERT INTO public.artist_release_rights AS r("releaseId","draftId","userId",basis,streaming,sale,reference)
      VALUES(v_release,v_draft,v_user,v_basis,v_streaming,v_sale,v_reference)
    ON CONFLICT("releaseId","draftId") DO UPDATE SET basis=EXCLUDED.basis,streaming=EXCLUDED.streaming,
      sale=EXCLUDED.sale,reference=EXCLUDED.reference,"declaredAt"=clock_timestamp()
    WHERE (r.basis,r.streaming,r.sale,r.reference) IS DISTINCT FROM (EXCLUDED.basis,EXCLUDED.streaming,EXCLUDED.sale,EXCLUDED.reference);
  ELSIF v_action IN ('READ','SUBMIT','WITHDRAW') THEN
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) AS x(key) WHERE x.key NOT IN ('action','releaseId'))
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  ELSE RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
  END IF;

  v_doc:=kodoro_auth.artist_release_review_snapshot(v_release);
  IF v_action='SUBMIT' THEN
    IF jsonb_array_length(v_doc->'tracks')=0
      OR EXISTS(SELECT 1 FROM jsonb_array_elements(v_doc->'tracks') AS t(value) WHERE jsonb_typeof(t.value->'rights') IS DISTINCT FROM 'object')
      OR NOT coalesce((SELECT bool_and((t.value->'rights'->>'streaming')::boolean) OR bool_and((t.value->'rights'->>'sale')::boolean)
         FROM jsonb_array_elements(v_doc->'tracks') AS t(value)),false)
    THEN RETURN QUERY SELECT 'INCOMPLETE'::text,NULL::jsonb; RETURN; END IF;
    IF EXISTS (
      SELECT 1 FROM public.artist_release_reviews r WHERE r."releaseId"=v_release
        AND r.status='CHANGES_REQUIRED' AND r.snapshot=v_doc
    ) THEN RETURN QUERY SELECT 'NEED_CHANGES'::text,NULL::jsonb; RETURN; END IF;
    INSERT INTO public.artist_release_reviews AS r("releaseId",snapshot,status) VALUES(v_release,v_doc,'PENDING')
    ON CONFLICT("releaseId") DO UPDATE SET "submissionId"=pg_catalog.gen_random_uuid(),snapshot=EXCLUDED.snapshot,status='PENDING',
      note=NULL,"submittedAt"=clock_timestamp(),"reviewedAt"=NULL
    WHERE r.snapshot<>EXCLUDED.snapshot OR r.status='WITHDRAWN';
  ELSIF v_action='WITHDRAW' THEN
    UPDATE public.artist_release_reviews SET status='WITHDRAWN',note=NULL,"reviewedAt"=NULL
    WHERE "releaseId"=v_release AND status<>'WITHDRAWN';
  END IF;

  SELECT r.* INTO v_saved FROM public.artist_release_reviews r WHERE r."releaseId"=v_release;
  v_current:=CASE WHEN v_saved."releaseId" IS NULL THEN 'DRAFT'
        WHEN v_saved.status='WITHDRAWN' THEN 'WITHDRAWN'
        WHEN v_saved.snapshot IS DISTINCT FROM v_doc THEN 'STALE'
        ELSE v_saved.status END;
  RETURN QUERY SELECT 'OK'::text,v_doc || jsonb_build_object('releaseId',v_release,'status',v_current,
     'note',CASE WHEN v_current IN ('APPROVED_METADATA','CHANGES_REQUIRED') THEN v_saved.note ELSE NULL END);
END
$artist$;
ALTER FUNCTION kodoro_auth.artist_release_review(text,jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_release_review(text,jsonb) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_release_review(text,jsonb) TO kodoro_app;

CREATE FUNCTION kodoro_auth.decide_artist_release_local(p_submission uuid,p_decision text,p_note text)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $reviewer$
DECLARE v_release uuid; v_snapshot jsonb; v_note text;
BEGIN
  IF current_database()<>'kodoro_music_dev' OR current_user<>'kodoro_dev' THEN RETURN 'UNAUTHORIZED'; END IF;
  v_note:=coalesce(btrim(p_note,E' \n\r\t'),'');
  IF p_submission IS NULL OR p_decision IS NULL OR p_decision NOT IN ('APPROVED_METADATA','CHANGES_REQUIRED')
    OR char_length(v_note)>500 OR translate(v_note,E'\n\t','') ~ '[[:cntrl:]]'
    OR (p_decision='CHANGES_REQUIRED' AND char_length(v_note)<3)
  THEN RETURN 'INVALID'; END IF;
  SELECT p.id INTO v_release FROM public.artist_release_reviews r
   JOIN public.artist_release_plans p ON p.id=r."releaseId"
   JOIN public.users u ON u.id=p."userId" WHERE r."submissionId"=p_submission FOR UPDATE OF u;
  IF NOT FOUND THEN RETURN 'NOT_PENDING'; END IF;
  SELECT r.snapshot INTO v_snapshot FROM public.artist_release_reviews r
     JOIN public.artist_release_plans p ON p.id=r."releaseId"
     JOIN public.artist_access_applications a ON a."userId"=p."userId" AND a.status='APPROVED'
     WHERE r."submissionId"=p_submission AND r."releaseId"=v_release AND r.status='PENDING' FOR UPDATE OF r;
  IF NOT FOUND THEN RETURN 'NOT_PENDING'; END IF;
  IF kodoro_auth.artist_release_review_snapshot(v_release) IS DISTINCT FROM v_snapshot THEN RETURN 'STALE'; END IF;
  UPDATE public.artist_release_reviews SET status=p_decision,note=nullif(v_note,''),"reviewedAt"=clock_timestamp()
      WHERE "submissionId"=p_submission;
  RETURN p_decision;
END
$reviewer$;
REVOKE ALL ON FUNCTION kodoro_auth.decide_artist_release_local(uuid,text,text) FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT EXECUTE ON FUNCTION kodoro_auth.decide_artist_release_local(uuid,text,text) TO kodoro_dev;
COMMIT;
