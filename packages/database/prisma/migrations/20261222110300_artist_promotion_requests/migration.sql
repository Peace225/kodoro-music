BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

-- Private service requests. No checkout, campaign activation or publication.
CREATE TABLE public.artist_promotion_requests (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  "releaseId" uuid NOT NULL,
  "userId" uuid NOT NULL,
  service varchar(24) NOT NULL,
  amount integer NOT NULL,
  "durationDays" integer,
  currency char(3) NOT NULL DEFAULT 'XAF' CHECK(currency='XAF'),
  status varchar(9) NOT NULL DEFAULT 'REQUESTED' CHECK(status IN ('REQUESTED','CANCELLED')),
  "requestedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "cancelledAt" timestamptz(3),
  CONSTRAINT artist_promotion_requests_price_check CHECK (
    (service='ASSISTED_PUBLICATION' AND amount=500 AND "durationDays" IS NULL) OR
    (service='BOOST_7D' AND amount=1500 AND "durationDays" IS NOT NULL AND "durationDays"=7) OR
    (service='CAMPAIGN_30D' AND amount=2500 AND "durationDays" IS NOT NULL AND "durationDays"=30)
  ),
  CONSTRAINT artist_promotion_requests_cancel_time_check CHECK (
    (status='REQUESTED' AND "cancelledAt" IS NULL) OR
    (status='CANCELLED' AND "cancelledAt" IS NOT NULL AND "cancelledAt">="requestedAt")
  ),
  CONSTRAINT "artist_promotion_requests_releaseId_userId_fkey" FOREIGN KEY("releaseId","userId")
    REFERENCES public.artist_release_plans(id,"userId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX artist_promotion_requests_active_uq ON public.artist_promotion_requests("releaseId",service) WHERE status='REQUESTED';
CREATE INDEX artist_promotion_requests_user_idx ON public.artist_promotion_requests("userId","requestedAt" DESC);
REVOKE ALL ON public.artist_promotion_requests FROM PUBLIC,kodoro_app;
GRANT SELECT,INSERT,UPDATE ON public.artist_promotion_requests TO kodoro_registration_owner;

CREATE FUNCTION kodoro_auth.artist_promotion_project(p_session_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $promotion$
DECLARE
  v_user uuid; v_release uuid; v_title text; v_action text; v_service text; v_request uuid;
  v_amount integer; v_days integer; v_items jsonb;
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
    'service',p.service,'amount',p.amount,'durationDays',p.days,'requestId',r.id
  ) ORDER BY p.sort) INTO v_items
  FROM (VALUES (1,'ASSISTED_PUBLICATION',500,NULL::integer),(2,'BOOST_7D',1500,7),(3,'CAMPAIGN_30D',2500,30)) p(sort,service,amount,days)
  LEFT JOIN public.artist_promotion_requests r ON r."releaseId"=v_release AND r."userId"=v_user AND r.service=p.service AND r.status='REQUESTED';
  RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object(
    'releaseId',v_release,'title',v_title,'currency','XAF','items',v_items,
    'paymentEnabled',false,'activationEnabled',false,'officialPublishingEnabled',false);
END;
$promotion$;
ALTER FUNCTION kodoro_auth.artist_promotion_project(text,jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_promotion_project(text,jsonb) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_promotion_project(text,jsonb) TO kodoro_app;
COMMIT;
