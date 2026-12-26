BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $$ BEGIN IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local supervision only'; END IF; END $$;

-- Aggregate-only access. No titles, private notes, personal contact details,
-- audio bytes, payment references or account identities are exposed by this function.
GRANT SELECT ("userId") ON public.listener_profiles TO kodoro_staff_owner;
GRANT SELECT (id,status) ON public.users TO kodoro_staff_owner;
GRANT SELECT (status) ON public.artist_access_applications,public.professional_workspace_requests,public.organization_workspace_requests TO kodoro_staff_owner;
GRANT SELECT (id) ON public.artist_studio_drafts,public.artist_release_plans TO kodoro_staff_owner;
GRANT SELECT ("draftId","assetVersion") ON public.artist_draft_audio_files TO kodoro_staff_owner;
GRANT SELECT ("draftId","assetVersion",verdict) ON public.artist_draft_audio_analyses TO kodoro_staff_owner;
GRANT SELECT (status) ON public.artist_release_reviews TO kodoro_staff_owner;
GRANT SELECT (id,status,"discardedAt","submissionVersion") ON public.official_catalog_tracks TO kodoro_staff_owner;
GRANT SELECT ("trackId","assetVersion") ON public.official_catalog_audio TO kodoro_staff_owner;
GRANT SELECT ("trackId","assetVersion",verdict) ON public.official_audio_quality TO kodoro_staff_owner;
GRANT SELECT ("trackId","submissionVersion",decision) ON public.official_catalog_reviews TO kodoro_staff_owner;
GRANT SELECT (id,status) ON public.local_catalog_publications TO kodoro_staff_owner;
GRANT SELECT (id,status) ON public.artist_promotion_requests TO kodoro_staff_owner;
GRANT SELECT ("requestId",decision) ON public.artist_promotion_reviews TO kodoro_staff_owner;
GRANT SELECT (kind,status) ON public.professional_business_entries,public.organization_business_entries TO kodoro_staff_owner;
GRANT SELECT ("staffId",action,"createdAt") ON public.staff_account_audit,public.official_catalog_audit,public.artist_staff_publication_audit TO kodoro_staff_owner;
GRANT SELECT ("staffId",decision,"createdAt") ON public.professional_workspace_review_audit,public.organization_workspace_review_audit TO kodoro_staff_owner;
GRANT SELECT ("actorId",action,"createdAt") ON public.staff_local_role_audit TO kodoro_staff_owner;

CREATE FUNCTION kodoro_staff.platform_supervision(p_hash text)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $supervision$
DECLARE v_actor uuid; v_accounts jsonb; v_applications jsonb; v_studio jsonb; v_official jsonb; v_catalog jsonb;
 v_professional jsonb; v_organization jsonb; v_audit jsonb; v_finance_state text; v_finance jsonb; v_finance_result jsonb;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 v_actor:=kodoro_staff.read_session(p_hash);
 IF v_actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.staff_local_identities WHERE id=v_actor AND enabled AND role='SUPER_ADMIN')
 THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;

 SELECT jsonb_build_object(
 'active',count(*) FILTER(WHERE u.status::text='ACTIVE')::text,
 'suspended',count(*) FILTER(WHERE u.status::text='SUSPENDED')::text,
 'disabled',count(*) FILTER(WHERE u.status::text='DISABLED')::text,
 'staffEnabled',(SELECT count(*)::text FROM public.staff_local_identities WHERE enabled AND role<>'UNASSIGNED'))
 INTO v_accounts FROM public.users u JOIN public.listener_profiles l ON l."userId"=u.id WHERE kodoro_staff.is_moderatable_listener(u.id);

 SELECT jsonb_build_object(
 'artists',(SELECT jsonb_build_object('pending',count(*) FILTER(WHERE status='PENDING')::text,'approved',count(*) FILTER(WHERE status='APPROVED')::text,'rejected',count(*) FILTER(WHERE status='REJECTED')::text) FROM public.artist_access_applications),
 'professionals',(SELECT jsonb_build_object('pending',count(*) FILTER(WHERE status='PENDING')::text,'approved',count(*) FILTER(WHERE status='APPROVED')::text,'rejected',count(*) FILTER(WHERE status='REJECTED')::text) FROM public.professional_workspace_requests),
 'organizations',(SELECT jsonb_build_object('pending',count(*) FILTER(WHERE status='PENDING')::text,'approved',count(*) FILTER(WHERE status='APPROVED')::text,'rejected',count(*) FILTER(WHERE status='REJECTED')::text) FROM public.organization_workspace_requests)
 ) INTO v_applications;

 SELECT jsonb_build_object(
 'drafts',count(*)::text,'audio',count(*) FILTER(WHERE f."draftId" IS NOT NULL)::text,
 'pendingAnalysis',count(*) FILTER(WHERE f."draftId" IS NOT NULL AND a."draftId" IS NULL)::text,
 'passed',count(*) FILTER(WHERE a.verdict='TECHNICAL_PASSED')::text,
 'failed',count(*) FILTER(WHERE a.verdict='TECHNICAL_FAILED')::text,
 'correction',count(*) FILTER(WHERE a.verdict='CORRECTION_REQUIRED')::text,
 'manual',count(*) FILTER(WHERE a.verdict='MANUAL_REVIEW')::text,
 'releasePlans',(SELECT count(*)::text FROM public.artist_release_plans),
 'reviewPending',(SELECT count(*)::text FROM public.artist_release_reviews WHERE status='PENDING'),
 'reviewApproved',(SELECT count(*)::text FROM public.artist_release_reviews WHERE status='APPROVED_METADATA'),
 'reviewCorrection',(SELECT count(*)::text FROM public.artist_release_reviews WHERE status='CHANGES_REQUIRED'))
 INTO v_studio FROM public.artist_studio_drafts d LEFT JOIN public.artist_draft_audio_files f ON f."draftId"=d.id LEFT JOIN public.artist_draft_audio_analyses a ON a."draftId"=f."draftId" AND a."assetVersion"=f."assetVersion";

 SELECT jsonb_build_object(
 'tracks',count(*)::text,'audio',count(*) FILTER(WHERE f."trackId" IS NOT NULL)::text,
 'pendingAnalysis',count(*) FILTER(WHERE f."trackId" IS NOT NULL AND q."trackId" IS NULL)::text,
 'passed',count(*) FILTER(WHERE q.verdict='TECHNICAL_PASSED')::text,
 'failed',count(*) FILTER(WHERE q.verdict='TECHNICAL_FAILED')::text,
 'correction',count(*) FILTER(WHERE q.verdict='CORRECTION_REQUIRED')::text,
 'manual',count(*) FILTER(WHERE q.verdict='MANUAL_REVIEW')::text,
 'editorialPending',count(*) FILTER(WHERE t.status='SUBMITTED' AND r."trackId" IS NULL)::text)
 INTO v_official FROM public.official_catalog_tracks t LEFT JOIN public.official_catalog_audio f ON f."trackId"=t.id
 LEFT JOIN public.official_audio_quality q ON q."trackId"=f."trackId" AND q."assetVersion"=f."assetVersion"
 LEFT JOIN public.official_catalog_reviews r ON r."trackId"=t.id AND r."submissionVersion"=t."submissionVersion"
 WHERE t."discardedAt" IS NULL;

 SELECT jsonb_build_object('active',count(*) FILTER(WHERE p.status='ACTIVE')::text,
 'visible',count(*) FILTER(WHERE p.status='ACTIVE' AND kodoro_staff.local_publication_visible(p.id))::text,
 'withdrawn',count(*) FILTER(WHERE p.status='WITHDRAWN')::text,
 'promotionPending',(SELECT count(*)::text FROM public.artist_promotion_requests r LEFT JOIN public.artist_promotion_reviews v ON v."requestId"=r.id WHERE r.status='REQUESTED' AND v."requestId" IS NULL))
 INTO v_catalog FROM public.local_catalog_publications p;

 SELECT jsonb_build_object('total',count(*)::text,'services',count(*) FILTER(WHERE kind='SERVICE')::text,
 'projects',count(*) FILTER(WHERE kind='PROJECT')::text,'collaborations',count(*) FILTER(WHERE kind='COLLABORATION')::text,
 'opportunities',count(*) FILTER(WHERE kind='OPPORTUNITY')::text,'archived',count(*) FILTER(WHERE status='ARCHIVED')::text)
 INTO v_professional FROM public.professional_business_entries;

 SELECT jsonb_build_object('total',count(*)::text,'services',count(*) FILTER(WHERE kind='SERVICE')::text,
 'team',count(*) FILTER(WHERE kind='TEAM')::text,'roster',count(*) FILTER(WHERE kind='ROSTER')::text,
 'catalog',count(*) FILTER(WHERE kind='CATALOG')::text,'events',count(*) FILTER(WHERE kind='EVENT')::text,
 'partnerships',count(*) FILTER(WHERE kind='PARTNERSHIP')::text,'archived',count(*) FILTER(WHERE status='ARCHIVED')::text)
 INTO v_organization FROM public.organization_business_entries;

 SELECT f.state,f.payload INTO v_finance_state,v_finance FROM kodoro_staff.finance_summary(p_hash) f;
 IF v_finance_state='OK' THEN
  v_finance_result:=jsonb_build_object('state','OK','offers',v_finance->'simulation'->'offersEnabled','simulations',v_finance->'simulation'->'purchases','activeRights',v_finance->'simulation'->'activeRights','charged',v_finance->'simulation'->'charged');
 ELSIF v_finance_state='INTEGRITY' THEN v_finance_result:=jsonb_build_object('state','INTEGRITY');
 ELSE v_finance_result:=jsonb_build_object('state','UNAVAILABLE'); END IF;

 WITH recent AS (
  SELECT 'ACCOUNT'::text AS scope,action::text AS action,"staffId" AS actor,"createdAt" AS at FROM public.staff_account_audit
  UNION ALL SELECT 'PROFESSIONAL',decision,"staffId","createdAt" FROM public.professional_workspace_review_audit
  UNION ALL SELECT 'ORGANIZATION',decision,"staffId","createdAt" FROM public.organization_workspace_review_audit
  UNION ALL SELECT 'STAFF',action,"actorId","createdAt" FROM public.staff_local_role_audit
  UNION ALL SELECT 'OFFICIAL',action,"staffId","createdAt" FROM public.official_catalog_audit
  UNION ALL SELECT 'ARTIST_PUBLICATION',action,"staffId","createdAt" FROM public.artist_staff_publication_audit
 ), page AS (
 SELECT r.scope,r.action,r.at,i.label FROM recent r JOIN public.staff_local_identities i ON i.id=r.actor ORDER BY r.at DESC,r.scope,r.action,i.label LIMIT 25
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('scope',scope,'action',action,'at',at,'staff',label) ORDER BY at DESC,scope,action,label),'[]'::jsonb)
 INTO v_audit FROM page;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('accounts',v_accounts,'applications',v_applications,'studio',v_studio,'official',v_official,'catalog',v_catalog,
 'professional',v_professional,'organization',v_organization,'finance',v_finance_result,'audit',v_audit,'checkedAt',statement_timestamp(),'paymentEnabled',false,'payoutEnabled',false);
END;
$supervision$;
ALTER FUNCTION kodoro_staff.platform_supervision(text) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.platform_supervision(text) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_local_purchase_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.platform_supervision(text) TO kodoro_app;
COMMIT;
