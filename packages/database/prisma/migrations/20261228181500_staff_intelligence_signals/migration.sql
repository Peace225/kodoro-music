BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $$ BEGIN IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local intelligence only'; END IF; END $$;

-- No raw audio, document, user, or financial reference is exposed in this read.
GRANT SELECT (sha256) ON public.artist_draft_audio_files,public.official_catalog_audio TO kodoro_staff_owner;
GRANT SELECT ("fileSha256") ON public.artist_draft_audio_analyses,public.official_audio_quality TO kodoro_staff_owner;
GRANT SELECT (currency) ON public.local_simulated_purchases TO kodoro_staff_owner;
CREATE FUNCTION kodoro_staff.intelligence_signals(p_hash text)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $signals$
DECLARE actor uuid; audio jsonb; fraud jsonb;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 actor:=kodoro_staff.read_session(p_hash);
 IF actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.staff_local_identities i WHERE i.id=actor AND i.enabled AND i.role='SUPER_ADMIN')
 THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;

 -- Only the current private source version and its exact digest are eligible.
 WITH files AS (
  SELECT 'ARTIST'::text AS scope,f.sha256::text AS digest,
   CASE WHEN a."draftId" IS NOT NULL AND a."assetVersion"=f."assetVersion" AND a."fileSha256"=f.sha256 THEN a.verdict ELSE NULL END AS verdict,
   (a."draftId" IS NOT NULL AND (a."assetVersion"<>f."assetVersion" OR a."fileSha256"<>f.sha256)) AS stale
  FROM public.artist_draft_audio_files f LEFT JOIN public.artist_draft_audio_analyses a ON a."draftId"=f."draftId"
  UNION ALL
  SELECT 'OFFICIAL',f.sha256::text,
   CASE WHEN q."trackId" IS NOT NULL AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256 THEN q.verdict ELSE NULL END,
   (q."trackId" IS NOT NULL AND (q."assetVersion"<>f."assetVersion" OR q."fileSha256"<>f.sha256))
  FROM public.official_catalog_audio f JOIN public.official_catalog_tracks t ON t.id=f."trackId"
  LEFT JOIN public.official_audio_quality q ON q."trackId"=f."trackId"
  WHERE t."discardedAt" IS NULL
 ), duplicates AS (
  SELECT count(*) AS n FROM files GROUP BY digest HAVING count(*)>1
 )
 SELECT jsonb_build_object(
  'artistFiles',count(*) FILTER(WHERE scope='ARTIST')::text,
  'officialFiles',count(*) FILTER(WHERE scope='OFFICIAL')::text,
  'pending',count(*) FILTER(WHERE verdict IS NULL)::text,
  'stale',count(*) FILTER(WHERE stale)::text,
  'passed',count(*) FILTER(WHERE verdict='TECHNICAL_PASSED')::text,
  'review',count(*) FILTER(WHERE verdict IS NOT NULL AND verdict<>'TECHNICAL_PASSED')::text,
  'duplicateGroups',(SELECT count(*)::text FROM duplicates),
  'duplicateFiles',(SELECT coalesce(sum(n),0)::text FROM duplicates)
 ) INTO audio FROM files;

 -- These are integrity signals, not allegations about individuals. Disabled
 -- offers and revoked rights are ordinary states. A price can change later:
 -- never compare the historical amount to a current price.
 SELECT jsonb_build_object(
  'simulations',count(*)::text,
  'chargedRows',count(*) FILTER(WHERE s."chargedAmount"<>0)::text,
  'invalidAmountRows',count(*) FILTER(WHERE s."simulatedAmount" NOT IN (500,1000,2000) OR s.currency<>'XAF')::text,
  'offerMismatchRows',count(*) FILTER(WHERE o."publicationId" IS NULL OR a.id IS NULL OR a."productId"<>o."productId")::text,
  'receiptLinkedRows',count(*) FILTER(WHERE r."purchaseAccessId" IS NOT NULL)::text,
  'revokedRights',count(*) FILTER(WHERE a."revokedAt" IS NOT NULL)::text
 ) INTO fraud
 FROM public.local_simulated_purchases s
 LEFT JOIN public.listener_purchase_access a ON a.id=s."purchaseAccessId"
 LEFT JOIN public.local_purchase_offers o ON o."publicationId"=s."publicationId"
 LEFT JOIN public.artist_sale_receipts r ON r."purchaseAccessId"=s."purchaseAccessId";
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('mode','RULES_ONLY','audio',audio,'fraud',fraud,
 'checkedAt',statement_timestamp(),'audioModelEnabled',false,'fraudModelEnabled',false,'paymentEnabled',false,'payoutEnabled',false,'automaticSanctions',false);
END;
$signals$;
ALTER FUNCTION kodoro_staff.intelligence_signals(text) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.intelligence_signals(text) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_local_purchase_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.intelligence_signals(text) TO kodoro_app;
COMMIT;
