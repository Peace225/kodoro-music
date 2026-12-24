BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $local$ BEGIN IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local finance only'; END IF; END $local$;

-- Read-only aggregates. Do not grant raw artist identity, buyer identity,
-- payment references, beneficiary numbers, or any posting/payout permission.
GRANT SELECT ("purchaseAccessId","publicationId","simulatedAmount","chargedAmount") ON public.local_simulated_purchases TO kodoro_staff_owner;
GRANT SELECT (id,"productId","revokedAt") ON public.listener_purchase_access TO kodoro_staff_owner;
GRANT SELECT ("purchaseAccessId",gross,fee,tax,commission,"artistNet","confirmedAt","settledAt","reversedAt") ON public.artist_sale_receipts TO kodoro_staff_owner;
GRANT SELECT (status) ON public.artist_mobile_money_drafts TO kodoro_staff_owner;

CREATE FUNCTION kodoro_staff.finance_summary(p_hash text)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $finance$
DECLARE actor uuid; simulation jsonb; ledger jsonb; beneficiaries bigint;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 actor:=kodoro_staff.read_session(p_hash);
 IF actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.staff_local_identities i WHERE i.id=actor AND i.enabled AND i.role IN ('SUPER_ADMIN','FINANCE_MANAGER'))
 THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;

 -- A simulation may neither charge real funds nor create a real sale receipt.
 IF EXISTS(SELECT 1 FROM public.local_simulated_purchases s WHERE s."chargedAmount"<>0)
    OR EXISTS(SELECT 1 FROM public.artist_sale_receipts r JOIN public.local_simulated_purchases s ON s."purchaseAccessId"=r."purchaseAccessId")
 THEN RETURN QUERY SELECT 'INTEGRITY'::text,NULL::jsonb; RETURN; END IF;

 SELECT jsonb_build_object(
  'offersEnabled',(SELECT count(*)::text FROM public.local_purchase_offers o WHERE o.enabled AND kodoro_staff.local_sale_price(o."publicationId")=o.amount),
  'purchases',count(*)::text,
  'activeRights',count(*) FILTER(WHERE a."revokedAt" IS NULL AND a."productId"=o."productId" AND kodoro_staff.local_publication_visible(s."publicationId"))::text,
  'simulatedGross',coalesce(sum(s."simulatedAmount"),0)::text,
  'charged','0')
 INTO simulation
 FROM public.local_simulated_purchases s
 JOIN public.listener_purchase_access a ON a.id=s."purchaseAccessId"
 LEFT JOIN public.local_purchase_offers o ON o."publicationId"=s."publicationId";
 SELECT jsonb_build_object(
  'sales',count(*) FILTER(WHERE r."reversedAt" IS NULL)::text,
  'reversed',count(*) FILTER(WHERE r."reversedAt" IS NOT NULL)::text,
  'gross',coalesce(sum(r.gross) FILTER(WHERE r."reversedAt" IS NULL),0)::text,
  'fees',coalesce(sum(r.fee) FILTER(WHERE r."reversedAt" IS NULL),0)::text,
  'taxes',coalesce(sum(r.tax) FILTER(WHERE r."reversedAt" IS NULL),0)::text,
  'commission',coalesce(sum(r.commission) FILTER(WHERE r."reversedAt" IS NULL),0)::text,
  'artistNet',coalesce(sum(r."artistNet") FILTER(WHERE r."reversedAt" IS NULL),0)::text,
  'pending',coalesce(sum(r."artistNet") FILTER(WHERE r."reversedAt" IS NULL AND r."settledAt" IS NULL),0)::text,
  'available',coalesce(sum(r."artistNet") FILTER(WHERE r."reversedAt" IS NULL AND r."settledAt" IS NOT NULL),0)::text)
 INTO ledger FROM public.artist_sale_receipts r;

 SELECT count(*) INTO beneficiaries FROM public.artist_mobile_money_drafts WHERE status='UNVERIFIED';
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object(
  'currency','XAF','simulation',simulation,'ledger',ledger,
  'unverifiedBeneficiaries',beneficiaries::text,
  'withdrawalThreshold',5000,'paymentEnabled',false,'payoutEnabled',false);
END
$finance$;
ALTER FUNCTION kodoro_staff.finance_summary(text) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.finance_summary(text) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_local_purchase_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.finance_summary(text) TO kodoro_app;
COMMIT;
