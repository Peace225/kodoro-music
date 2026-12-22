BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

-- Foundations only: no posting service, no payout service, no seeded sales.
-- A future trusted settlement process must link a real payment to its purchase
-- and capture the price and fees at confirmation. Erasure must be reconciled
-- with accounting and outstanding funds before payments can be enabled.
CREATE TABLE public.artist_sale_receipts (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  "saleReference" uuid NOT NULL UNIQUE,
  "artistUserId" uuid REFERENCES public.listener_profiles("userId") ON DELETE SET NULL ON UPDATE CASCADE,
  "purchaseAccessId" uuid UNIQUE REFERENCES public.listener_purchase_access(id) ON DELETE SET NULL ON UPDATE CASCADE,
  title varchar(250) NOT NULL CHECK (pg_catalog.btrim(title)<>'' AND title !~ '[[:cntrl:]]'),
  "releaseType" public."ReleaseType" NOT NULL,
  currency char(3) NOT NULL DEFAULT 'XAF' CHECK(currency='XAF'),
  gross integer NOT NULL CHECK(gross BETWEEN 1 AND 1000000),
  fee integer NOT NULL CHECK(fee>=0),
  tax integer NOT NULL CHECK(tax>=0),
  commission integer NOT NULL CHECK(commission>=0),
  "artistNet" integer NOT NULL CHECK("artistNet">=0),
  "confirmedAt" timestamptz(3) NOT NULL,
  "settledAt" timestamptz(3),
  "reversedAt" timestamptz(3),
  CONSTRAINT artist_sale_receipts_arithmetic_check CHECK (
    fee<=gross AND tax::bigint<=gross::bigint-fee::bigint
    AND commission::bigint=(gross::bigint-fee::bigint-tax::bigint)/5
    AND "artistNet"::bigint=gross::bigint-fee::bigint-tax::bigint-commission::bigint
  ),
  CHECK ("settledAt" IS NULL OR "settledAt">="confirmedAt"),
  CHECK ("reversedAt" IS NULL OR ("reversedAt">="confirmedAt" AND ("settledAt" IS NULL OR "reversedAt">="settledAt")))
);
CREATE INDEX artist_sale_receipts_artist_time_idx ON public.artist_sale_receipts("artistUserId","confirmedAt" DESC,id DESC);
REVOKE ALL ON public.artist_sale_receipts FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT SELECT ON public.artist_sale_receipts TO kodoro_registration_owner;

CREATE FUNCTION kodoro_auth.artist_revenue_statement(p_session_hash text,p_before uuid)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $revenues$
DECLARE
  v_user uuid; v_before timestamptz; v_pending bigint; v_available bigint; v_reversed bigint;
  v_items jsonb; v_next uuid;
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.artist_access_applications a WHERE a."userId"=v_user AND a.status='APPROVED')
  THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
  IF p_before IS NOT NULL THEN
    SELECT "confirmedAt" INTO v_before FROM public.artist_sale_receipts WHERE "artistUserId"=v_user AND id=p_before;
    IF NOT FOUND THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  END IF;

  SELECT coalesce(sum("artistNet") FILTER(WHERE "settledAt" IS NULL AND "reversedAt" IS NULL),0),
         coalesce(sum("artistNet") FILTER(WHERE "settledAt" IS NOT NULL AND "reversedAt" IS NULL),0),
         coalesce(sum("artistNet") FILTER(WHERE "reversedAt" IS NOT NULL),0)
  INTO v_pending,v_available,v_reversed
  FROM public.artist_sale_receipts WHERE "artistUserId"=v_user;

  WITH page AS (
    SELECT id,title,"releaseType",gross,fee,tax,commission,"artistNet","confirmedAt",
      CASE WHEN "reversedAt" IS NOT NULL THEN 'REVERSED' WHEN "settledAt" IS NOT NULL THEN 'AVAILABLE' ELSE 'PENDING' END AS status
    FROM public.artist_sale_receipts r WHERE r."artistUserId"=v_user
      AND (p_before IS NULL OR (r."confirmedAt",r.id)<(v_before,p_before))
    ORDER BY r."confirmedAt" DESC,r.id DESC LIMIT 31
  ), numbered AS (
    SELECT *,pg_catalog.row_number() OVER (ORDER BY "confirmedAt" DESC,id DESC) AS n FROM page
  )
  SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'id',id,'title',title,'releaseType',"releaseType",'gross',gross,'fee',fee,'tax',tax,
    'commission',commission,'artistNet',"artistNet",'status',status,
    'confirmedAt',pg_catalog.to_char("confirmedAt" AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  ) ORDER BY n) FILTER(WHERE n<=30),'[]'::jsonb),
  CASE WHEN pg_catalog.count(*)>30 THEN (pg_catalog.array_agg(id ORDER BY n))[30] ELSE NULL END
  INTO v_items,v_next FROM numbered;

  RETURN QUERY SELECT 'OK'::text,jsonb_build_object(
    'currency','XAF','pending',v_pending::text,'available',v_available::text,'reversed',v_reversed::text,
    'threshold',5000,'thresholdReached',v_available>=5000,'payoutEnabled',false,
    'items',v_items,'nextCursor',v_next);
END;
$revenues$;
ALTER FUNCTION kodoro_auth.artist_revenue_statement(text,uuid) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_revenue_statement(text,uuid) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_revenue_statement(text,uuid) TO kodoro_app;
COMMIT;
