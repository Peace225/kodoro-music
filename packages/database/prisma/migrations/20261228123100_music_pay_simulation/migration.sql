BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $$ BEGIN IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Music Pay simulation local only'; END IF; END $$;

-- These are additional read-only columns, not a posting or payout permission.
-- A collaboration, official track or real receipt never becomes a simulated artist credit.
GRANT SELECT ("publicationId", "chargedAmount", currency) ON public.local_simulated_purchases TO kodoro_registration_owner;
GRANT SELECT (id, "sourceKind", "sourceId") ON public.local_catalog_publications TO kodoro_registration_owner;
GRANT SELECT ("publicationId", "productId", amount, currency) ON public.local_purchase_offers TO kodoro_registration_owner;

CREATE FUNCTION kodoro_auth.music_pay_simulation(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor uuid; act text; c text; requested integer; threshold constant integer:=5000;
 gross_total bigint; commission_total bigint; net_total bigint; count_total bigint; rows_data jsonb; quote_data jsonb:=NULL; reason text;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 actor:=kodoro_auth.lock_listener_account(p_hash);
 IF actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.artist_access_applications a WHERE a."userId"=actor AND a.status='APPROVED') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 act:=p_input->>'action';
 IF act='READ' AND (SELECT count(*) FROM jsonb_object_keys(p_input))=1 THEN NULL;
 ELSIF act='QUOTE' AND p_input ?& ARRAY['action','currency','amount'] AND (SELECT count(*) FROM jsonb_object_keys(p_input))=3
  AND p_input->>'currency' IN ('XAF','XOF') AND jsonb_typeof(p_input->'amount')='number' AND coalesce(p_input->>'amount','')~'^[1-9][0-9]{0,6}$' THEN
  c:=p_input->>'currency';requested:=(p_input->>'amount')::integer;
  IF requested>1000000 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 ELSE RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
 END IF;

 -- Attribute only actual existing local test acquisitions to the owner of the
 -- published artist release, never to the buyer, label or professional.
 -- Count only still-active rights. No pretense of settled sales, no live charges.
 -- 20% is the fixed illustrative historic C4 test rule, NOT a current merchant
 -- policy. Existing receipts and staff planning versions are not changed.
 WITH eligible AS (
  SELECT s."simulatedAmount" AS gross,(s."simulatedAmount"/5)::integer AS commission,a.title,a."releaseType"::text AS kind
  FROM public.local_simulated_purchases s
  JOIN public.listener_purchase_access a ON a.id=s."purchaseAccessId" AND a."revokedAt" IS NULL
  JOIN public.local_catalog_publications p ON p.id=s."publicationId" AND p."sourceKind"='ARTIST_RELEASE'
  JOIN public.artist_release_plans r ON r.id=p."sourceId" AND r."userId"=actor
  JOIN public.local_purchase_offers o ON o."publicationId"=p.id AND o."productId"=a."productId" AND o.amount=s."simulatedAmount" AND o.currency=s.currency
  WHERE s.currency='XAF' AND s."chargedAmount"=0
 ), grouped AS (
  SELECT title,kind,count(*) AS quantity,sum(gross) AS gross,sum(commission) AS commission,sum(gross-commission) AS net FROM eligible GROUP BY title,kind
 ), sample AS (
  SELECT * FROM grouped ORDER BY gross DESC,title,kind LIMIT 30
 )
 SELECT coalesce(sum(e.gross),0),coalesce(sum(e.commission),0),coalesce(sum(e.gross-e.commission),0),count(*),
  (SELECT coalesce(jsonb_agg(jsonb_build_object('title',title,'releaseType',kind,'purchases',quantity::text,'gross',gross::text,'commission',commission::text,'net',net::text)
    ORDER BY gross DESC,title,kind),'[]'::jsonb) FROM sample)
 INTO gross_total,commission_total,net_total,count_total,rows_data FROM eligible e;

 IF act='QUOTE' THEN
  reason:=CASE WHEN c='XOF' THEN 'CURRENCY_NOT_AVAILABLE' WHEN requested<threshold THEN 'BELOW_MINIMUM'
               WHEN requested>net_total THEN 'INSUFFICIENT_SIMULATION' ELSE 'ELIGIBLE_SIMULATION' END;
  quote_data:=jsonb_build_object('currency',c,'amount',requested,'threshold',threshold,'eligible',reason='ELIGIBLE_SIMULATION',
   'reason',reason,'simulatedDebit',0,'realDebit',0,'providerFee',NULL,'transferEnabled',false);
 END IF;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('simulation',true,'paymentEnabled',false,'payoutEnabled',false,
  'threshold',threshold,'illustrativeCommissionPercent',20,'xaf',jsonb_build_object('purchases',count_total::text,'gross',gross_total::text,'commission',commission_total::text,'net',net_total::text,'items',rows_data),
  'xof',jsonb_build_object('enabled',false,'purchases','0','gross','0','commission','0','net','0'),
  'quote',quote_data);
END $$;
ALTER FUNCTION kodoro_auth.music_pay_simulation(text,jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.music_pay_simulation(text,jsonb) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.music_pay_simulation(text,jsonb) TO kodoro_app;
COMMIT;
