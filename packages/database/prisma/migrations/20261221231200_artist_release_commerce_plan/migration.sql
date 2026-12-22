BEGIN;

-- A private commercial plan, not an offer, order or payment record.
CREATE TABLE public.artist_release_commerce (
  "releaseId" uuid PRIMARY KEY REFERENCES public.artist_release_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  mode varchar(4) NOT NULL CHECK (mode IN ('NONE','PAID')),
  amount integer,
  currency char(3) NOT NULL DEFAULT 'XOF' CHECK (currency='XOF'),
  "updatedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT artist_release_commerce_amount_check CHECK (
    (mode='NONE' AND amount IS NULL) OR (mode='PAID' AND amount IS NOT NULL AND amount BETWEEN 1 AND 1000000)
  )
);
REVOKE ALL ON TABLE public.artist_release_commerce FROM PUBLIC,kodoro_app;
GRANT SELECT,INSERT,UPDATE ON TABLE public.artist_release_commerce TO kodoro_registration_owner;

CREATE FUNCTION kodoro_auth.artist_release_commerce_plan(p_session_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $commerce$
DECLARE
  v_user uuid; v_release uuid; v_title text; v_action text; v_mode text; v_amount integer;
  v_current jsonb; v_reviewed boolean; v_rights boolean; v_files boolean; v_checked boolean; v_count integer;
  v_price public.artist_release_commerce%ROWTYPE;
  id_pattern constant text := '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.artist_access_applications a WHERE a."userId"=v_user AND a.status='APPROVED')
  THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;

  IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR pg_column_size(p_input)>4096
    OR jsonb_typeof(p_input->'releaseId') IS DISTINCT FROM 'string' OR (p_input->>'releaseId') !~* id_pattern
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  v_release:=(p_input->>'releaseId')::uuid;
  SELECT p.title INTO v_title FROM public.artist_release_plans p WHERE p.id=v_release AND p."userId"=v_user;
  IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;

  v_action:=p_input->>'action';
  IF v_action='SAVE' THEN
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) AS x(key) WHERE x.key NOT IN ('action','releaseId','mode','amount'))
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    v_mode:=p_input->>'mode';
    IF v_mode='NONE' AND NOT (p_input ? 'amount') THEN v_amount:=NULL;
    ELSIF v_mode='PAID' AND jsonb_typeof(p_input->'amount')='number' AND p_input->>'amount' ~ '^[1-9][0-9]{0,6}$'
      THEN v_amount:=(p_input->>'amount')::integer;
      IF v_amount>1000000 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    ELSE RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
    END IF;
    INSERT INTO public.artist_release_commerce AS existing("releaseId",mode,amount)
    VALUES(v_release,v_mode,v_amount)
    ON CONFLICT("releaseId") DO UPDATE SET mode=EXCLUDED.mode,amount=EXCLUDED.amount,"updatedAt"=clock_timestamp()
    WHERE (existing.mode,existing.amount) IS DISTINCT FROM (EXCLUDED.mode,EXCLUDED.amount);
  ELSIF v_action IS DISTINCT FROM 'READ' OR EXISTS(
    SELECT 1 FROM jsonb_object_keys(p_input) AS x(key) WHERE x.key NOT IN ('action','releaseId')
  ) THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
  END IF;

  SELECT p.* INTO v_price FROM public.artist_release_commerce p WHERE p."releaseId"=v_release;
  v_current:=kodoro_auth.artist_release_review_snapshot(v_release);
  SELECT EXISTS(SELECT 1 FROM public.artist_release_reviews r WHERE r."releaseId"=v_release
    AND r.status='APPROVED_METADATA' AND r.snapshot=v_current) INTO v_reviewed;
  SELECT count(*)::integer,
    coalesce(bool_and(coalesce(r.sale,false)),false),
    coalesce(bool_and(f."draftId" IS NOT NULL),false),
    coalesce(bool_and(coalesce(q.verdict='TECHNICAL_PASSED' AND q."policyVersion"='studio-v1-draft',false)),false)
  INTO v_count,v_rights,v_files,v_checked
  FROM public.artist_release_plan_tracks t
  LEFT JOIN public.artist_release_rights r ON r."releaseId"=t."releaseId" AND r."draftId"=t."draftId" AND r."userId"=v_user
  LEFT JOIN public.artist_draft_audio_files f ON f."draftId"=t."draftId"
  LEFT JOIN public.artist_draft_audio_analyses q ON q."draftId"=f."draftId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256
  WHERE t."releaseId"=v_release AND t."userId"=v_user;
  RETURN QUERY SELECT 'OK'::text,jsonb_build_object(
    'releaseId',v_release,'title',v_title,'trackCount',v_count,
    'mode',coalesce(v_price.mode,'UNDECIDED'),'currency','XOF','amount',v_price.amount,
    'metadataReviewed',v_reviewed,'saleRightsDeclared',v_rights,'audioDeposited',v_files,'audioChecked',v_checked,'salesEnabled',false
  );
END
$commerce$;

ALTER FUNCTION kodoro_auth.artist_release_commerce_plan(text,jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_release_commerce_plan(text,jsonb) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_release_commerce_plan(text,jsonb) TO kodoro_app;
COMMIT;
