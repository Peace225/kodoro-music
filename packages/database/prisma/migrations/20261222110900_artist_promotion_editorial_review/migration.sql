BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

CREATE TABLE public.artist_promotion_reviews (
  "requestId" uuid PRIMARY KEY REFERENCES public.artist_promotion_requests(id) ON DELETE CASCADE ON UPDATE CASCADE,
  decision varchar(8) NOT NULL CHECK(decision IN ('ACCEPTED','DECLINED')),
  note varchar(500),
  "decidedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK(decision<>'DECLINED' OR (note IS NOT NULL AND char_length(btrim(note))>=3))
);
CREATE TABLE public.artist_editorial_preparations (
  "releaseId" uuid NOT NULL REFERENCES public.artist_release_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  kind varchar(20) NOT NULL CHECK(kind IN ('SPONSOR','OFFICIAL_PUBLICATION')),
  status varchar(9) NOT NULL CHECK(status IN ('PREPARED','WITHDRAWN')),
  "authorizationRef" varchar(160) NOT NULL CHECK(char_length(btrim("authorizationRef"))>=3 AND "authorizationRef" !~ '[[:cntrl:]]'),
  "reviewSnapshot" jsonb,
  "preparedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "withdrawnAt" timestamptz(3),
  PRIMARY KEY("releaseId",kind),
  CHECK ((kind='SPONSOR' AND "reviewSnapshot" IS NULL) OR
    (kind='OFFICIAL_PUBLICATION' AND "reviewSnapshot" IS NOT NULL AND jsonb_typeof("reviewSnapshot")='object' AND pg_column_size("reviewSnapshot")<=65536)),
  CHECK ((status='PREPARED' AND "withdrawnAt" IS NULL) OR (status='WITHDRAWN' AND "withdrawnAt" IS NOT NULL AND "withdrawnAt">="preparedAt"))
);
REVOKE ALL ON public.artist_promotion_reviews,public.artist_editorial_preparations FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT SELECT ON public.artist_promotion_reviews,public.artist_editorial_preparations TO kodoro_registration_owner;

-- No normal application role can execute these local administrator operations.
CREATE FUNCTION kodoro_auth.decide_artist_promotion_local(p_request uuid,p_decision text,p_note text)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $review$
DECLARE v_user uuid; v_note text;
BEGIN
  IF current_database()<>'kodoro_music_dev' OR current_user<>'kodoro_dev' THEN RETURN 'UNAUTHORIZED'; END IF;
  v_note:=nullif(btrim(coalesce(p_note,'')),'');
  IF p_request IS NULL OR p_decision IS NULL OR p_decision NOT IN ('ACCEPTED','DECLINED')
    OR char_length(coalesce(v_note,''))>500 OR coalesce(v_note,'') ~ '[[:cntrl:]]'
    OR (p_decision='DECLINED' AND char_length(coalesce(v_note,''))<3)
  THEN RETURN 'INVALID'; END IF;
  SELECT u.id INTO v_user FROM public.artist_promotion_requests r JOIN public.users u ON u.id=r."userId" WHERE r.id=p_request FOR UPDATE OF u;
  IF NOT FOUND THEN RETURN 'NOT_PENDING'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.artist_promotion_requests r JOIN public.artist_access_applications a ON a."userId"=r."userId"
      WHERE r.id=p_request AND r."userId"=v_user AND r.status='REQUESTED' AND a.status='APPROVED')
    OR EXISTS(SELECT 1 FROM public.artist_promotion_reviews WHERE "requestId"=p_request)
  THEN RETURN 'NOT_PENDING'; END IF;
  INSERT INTO public.artist_promotion_reviews("requestId",decision,note) VALUES(p_request,p_decision,v_note);
  RETURN p_decision;
END;
$review$;
REVOKE ALL ON FUNCTION kodoro_auth.decide_artist_promotion_local(uuid,text,text) FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT EXECUTE ON FUNCTION kodoro_auth.decide_artist_promotion_local(uuid,text,text) TO kodoro_dev;

CREATE FUNCTION kodoro_auth.prepare_artist_editorial_local(p_release uuid,p_kind text,p_action text,p_reference text)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $editorial$
DECLARE v_user uuid; v_reference text; v_snapshot jsonb;
BEGIN
  IF current_database()<>'kodoro_music_dev' OR current_user<>'kodoro_dev' THEN RETURN 'UNAUTHORIZED'; END IF;
  IF p_release IS NULL OR p_kind IS NULL OR p_kind NOT IN ('SPONSOR','OFFICIAL_PUBLICATION') OR p_action IS NULL OR p_action NOT IN ('PREPARE','WITHDRAW')
  THEN RETURN 'INVALID'; END IF;
  IF p_action='PREPARE' THEN
    v_reference:=btrim(coalesce(p_reference,''));
    IF char_length(v_reference) NOT BETWEEN 3 AND 160 OR v_reference ~ '[[:cntrl:]]' THEN RETURN 'INVALID'; END IF;
  ELSIF p_reference IS NOT NULL THEN RETURN 'INVALID'; END IF;
  SELECT u.id INTO v_user FROM public.artist_release_plans p JOIN public.users u ON u.id=p."userId" WHERE p.id=p_release FOR UPDATE OF u;
  IF NOT FOUND THEN RETURN 'NOT_FOUND'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.artist_release_plans p JOIN public.artist_access_applications a ON a."userId"=p."userId"
      WHERE p.id=p_release AND p."userId"=v_user AND a.status='APPROVED')
  THEN RETURN 'NOT_FOUND'; END IF;
  IF p_action='WITHDRAW' THEN
    UPDATE public.artist_editorial_preparations SET status='WITHDRAWN',"withdrawnAt"=clock_timestamp()
      WHERE "releaseId"=p_release AND kind=p_kind AND status='PREPARED';
    IF NOT FOUND THEN RETURN 'NOT_FOUND'; END IF;
    RETURN 'WITHDRAWN';
  END IF;
  IF p_kind='OFFICIAL_PUBLICATION' THEN
    v_snapshot:=kodoro_auth.artist_release_review_snapshot(p_release);
    IF v_snapshot IS NULL OR NOT EXISTS(SELECT 1 FROM public.artist_release_reviews r WHERE r."releaseId"=p_release
      AND r.status='APPROVED_METADATA' AND r.snapshot=v_snapshot)
    THEN RETURN 'REVIEW_REQUIRED'; END IF;
  END IF;
  INSERT INTO public.artist_editorial_preparations AS p("releaseId",kind,status,"authorizationRef","reviewSnapshot")
    VALUES(p_release,p_kind,'PREPARED',v_reference,v_snapshot)
  ON CONFLICT("releaseId",kind) DO UPDATE SET status='PREPARED',"authorizationRef"=EXCLUDED."authorizationRef",
    "reviewSnapshot"=EXCLUDED."reviewSnapshot","preparedAt"=clock_timestamp(),"withdrawnAt"=NULL;
  RETURN 'PREPARED';
END;
$editorial$;
REVOKE ALL ON FUNCTION kodoro_auth.prepare_artist_editorial_local(uuid,text,text,text) FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT EXECUTE ON FUNCTION kodoro_auth.prepare_artist_editorial_local(uuid,text,text,text) TO kodoro_dev;

CREATE OR REPLACE FUNCTION kodoro_auth.artist_promotion_project(p_session_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $promotion$
DECLARE
  v_user uuid; v_release uuid; v_title text; v_action text; v_service text; v_request uuid;
  v_amount integer; v_days integer; v_items jsonb; v_sponsor text; v_official text;
  id_pattern constant text:='^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.artist_access_applications a WHERE a."userId"=v_user AND a.status='APPROVED')
  THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
  IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR pg_column_size(p_input)>2048
    OR jsonb_typeof(p_input->'releaseId') IS DISTINCT FROM 'string' OR (p_input->>'releaseId') !~ id_pattern
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;

  v_release:=(p_input->>'releaseId')::uuid;
  SELECT p.title INTO v_title FROM public.artist_release_plans p WHERE p.id=v_release AND p."userId"=v_user FOR UPDATE;
  IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
  v_action:=p_input->>'action';
  IF v_action='READ' AND NOT EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) k WHERE k NOT IN ('action','releaseId')) THEN NULL;
  ELSIF v_action='REQUEST' THEN
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) k WHERE k NOT IN ('action','releaseId','service'))
      OR jsonb_typeof(p_input->'service') IS DISTINCT FROM 'string'
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    v_service:=p_input->>'service';
    v_amount:=CASE v_service WHEN 'ASSISTED_PUBLICATION' THEN 500 WHEN 'BOOST_7D' THEN 1500 WHEN 'CAMPAIGN_30D' THEN 2500 ELSE NULL END;
    v_days:=CASE v_service WHEN 'BOOST_7D' THEN 7 WHEN 'CAMPAIGN_30D' THEN 30 ELSE NULL END;
    IF v_amount IS NULL THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.artist_promotion_requests r WHERE r."releaseId"=v_release AND r."userId"=v_user AND r.service=v_service AND r.status='REQUESTED') THEN
      IF (SELECT count(*) FROM public.artist_promotion_requests r WHERE r."userId"=v_user)>=300
      THEN RETURN QUERY SELECT 'LIMIT'::text,NULL::jsonb; RETURN; END IF;
      INSERT INTO public.artist_promotion_requests("releaseId","userId",service,amount,"durationDays")
      VALUES(v_release,v_user,v_service,v_amount,v_days);
    END IF;
  ELSIF v_action='CANCEL' THEN
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) k WHERE k NOT IN ('action','releaseId','requestId'))
       OR jsonb_typeof(p_input->'requestId') IS DISTINCT FROM 'string' OR (p_input->>'requestId') !~ id_pattern
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    v_request:=(p_input->>'requestId')::uuid;
    IF NOT EXISTS(SELECT 1 FROM public.artist_promotion_requests r WHERE r.id=v_request AND r."userId"=v_user AND r."releaseId"=v_release)
    THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
    UPDATE public.artist_promotion_requests r SET status='CANCELLED',"cancelledAt"=clock_timestamp()
      WHERE r.id=v_request AND r."userId"=v_user AND r."releaseId"=v_release AND r.status='REQUESTED';
  ELSE RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
  END IF;
  SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'service',p.service,'amount',p.amount,'durationDays',p.days,'requestId',r.id,
    'reviewState',CASE WHEN r.id IS NULL THEN 'NONE' ELSE coalesce(d.decision,'PENDING') END,
    'reviewNote',d.note
  ) ORDER BY p.sort) INTO v_items
  FROM (VALUES (1,'ASSISTED_PUBLICATION',500,NULL::integer),(2,'BOOST_7D',1500,7),(3,'CAMPAIGN_30D',2500,30)) p(sort,service,amount,days)
  LEFT JOIN public.artist_promotion_requests r ON r."releaseId"=v_release AND r."userId"=v_user AND r.service=p.service AND r.status='REQUESTED'
  LEFT JOIN public.artist_promotion_reviews d ON d."requestId"=r.id;
  SELECT CASE WHEN EXISTS(SELECT 1 FROM public.artist_editorial_preparations e WHERE e."releaseId"=v_release AND e.kind='SPONSOR' AND e.status='PREPARED') THEN 'PREPARED' ELSE 'NONE' END INTO v_sponsor;
  SELECT CASE WHEN e.status='PREPARED' THEN CASE WHEN EXISTS(
    SELECT 1 FROM public.artist_release_reviews review WHERE review."releaseId"=v_release AND review.status='APPROVED_METADATA'
     AND review.snapshot=e."reviewSnapshot" AND review.snapshot=kodoro_auth.artist_release_review_snapshot(v_release))
    THEN 'PREPARED' ELSE 'RECHECK_REQUIRED' END ELSE 'NONE' END INTO v_official
  FROM public.artist_editorial_preparations e WHERE e."releaseId"=v_release AND e.kind='OFFICIAL_PUBLICATION';
  RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object(
    'releaseId',v_release,'title',v_title,'currency','XAF','items',v_items,
    'sponsorship',v_sponsor,'officialPublication',coalesce(v_official,'NONE'),
    'publisherLabel',CASE WHEN v_official IN ('PREPARED','RECHECK_REQUIRED') THEN 'KÖDÖRÖ MUSIC OFFICIEL' ELSE NULL END,
    'paymentEnabled',false,'activationEnabled',false,'officialPublishingEnabled',false);
END;
$promotion$;
ALTER FUNCTION kodoro_auth.artist_promotion_project(text,jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_promotion_project(text,jsonb) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_promotion_project(text,jsonb) TO kodoro_app;
COMMIT;
