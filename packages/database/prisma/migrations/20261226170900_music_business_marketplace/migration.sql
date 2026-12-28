BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $$ BEGIN IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local marketplace only'; END IF; END $$;

CREATE TABLE public.music_business_offers (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 "ownerId" uuid NOT NULL REFERENCES public.listener_profiles("userId") ON DELETE CASCADE ON UPDATE CASCADE,
 "providerKind" varchar(16) NOT NULL CHECK("providerKind" IN ('PROFESSIONAL','ORGANIZATION')),
 "displayName" varchar(120) NOT NULL CHECK(char_length("displayName") BETWEEN 2 AND 120 AND "displayName" !~ '^[[:space:]]|[[:space:]]$|[[:cntrl:]]'),
 "countryCode" char(2) NOT NULL CHECK("countryCode" ~ '^[A-Z]{2}$'),
 title varchar(120) NOT NULL CHECK(char_length(title) BETWEEN 2 AND 120 AND title !~ '^[[:space:]]|[[:space:]]$|[[:cntrl:]]'),
 description varchar(800) NOT NULL CHECK(char_length(description) BETWEEN 2 AND 800 AND description !~ '[[:cntrl:]]'),
 "priceMode" varchar(8) NOT NULL CHECK("priceMode" IN ('QUOTE','FREE','FIXED')),
 amount integer,
 currency char(3),
 status varchar(8) NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','HIDDEN')),
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK (("priceMode" IN ('QUOTE','FREE') AND amount IS NULL AND currency IS NULL) OR
 ("priceMode"='FIXED' AND amount BETWEEN 1 AND 10000000 AND amount IS NOT NULL AND currency IS NOT NULL AND currency IN ('XAF','XOF')))
);
CREATE INDEX "music_business_offers_ownerId_status_idx" ON public.music_business_offers("ownerId",status);
CREATE INDEX "music_business_offers_status_createdAt_idx" ON public.music_business_offers(status,"createdAt");
CREATE TABLE public.music_business_requests (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 "offerId" uuid NOT NULL REFERENCES public.music_business_offers(id) ON DELETE CASCADE ON UPDATE CASCADE,
 "requesterId" uuid NOT NULL REFERENCES public.listener_profiles("userId") ON DELETE CASCADE ON UPDATE CASCADE,
 "requesterName" varchar(120) NOT NULL CHECK(char_length("requesterName") BETWEEN 2 AND 120 AND "requesterName" !~ '^[[:space:]]|[[:space:]]$|[[:cntrl:]]'),
 message varchar(600) NOT NULL CHECK(char_length(message) BETWEEN 2 AND 600 AND message !~ '[[:cntrl:]]'),
 status varchar(12) NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACCEPTED','DECLINED','CANCELLED')),
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE("offerId","requesterId")
);
CREATE INDEX "music_business_requests_requesterId_createdAt_idx" ON public.music_business_requests("requesterId","createdAt");
REVOKE ALL ON public.music_business_offers,public.music_business_requests FROM PUBLIC,kodoro_app,kodoro_staff_owner,kodoro_registration_owner;
GRANT SELECT,INSERT,UPDATE(status) ON public.music_business_offers,public.music_business_requests TO kodoro_registration_owner;

CREATE FUNCTION kodoro_auth.marketplace_provider(p_user uuid,p_kind text,p_country text)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM public.users u WHERE u.id=p_user AND u.status='ACTIVE')
 AND CASE p_kind WHEN 'PROFESSIONAL' THEN EXISTS(SELECT 1 FROM public.professional_workspace_requests w WHERE w."userId"=p_user AND w.status='APPROVED' AND w."countryCode"=p_country)
 WHEN 'ORGANIZATION' THEN EXISTS(SELECT 1 FROM public.organization_workspace_requests w WHERE w."userId"=p_user AND w.status='APPROVED' AND w."countryCode"=p_country AND w."authorityConfirmed")
 ELSE false END
$$;
ALTER FUNCTION kodoro_auth.marketplace_provider(uuid,text,text) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.marketplace_provider(uuid,text,text) FROM PUBLIC,kodoro_app;

CREATE FUNCTION kodoro_auth.marketplace_public(p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE q text; country text; result jsonb;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR NOT p_input ?& ARRAY['action','query','countryCode'] OR (SELECT count(*) FROM jsonb_object_keys(p_input))<>3
 OR p_input->>'action' IS DISTINCT FROM 'PUBLIC' OR jsonb_typeof(p_input->'query') IS DISTINCT FROM 'string' OR char_length(p_input->>'query')>80 OR p_input->>'query'~'[[:cntrl:]]'
 OR jsonb_typeof(p_input->'countryCode') IS DISTINCT FROM 'string' OR p_input->>'countryCode' !~ '^([A-Z]{2})?$'
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 q:=lower(trim(p_input->>'query')); country:=p_input->>'countryCode';
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',o.id,'providerKind',o."providerKind",'displayName',o."displayName",'countryCode',o."countryCode",'title',o.title,'description',o.description,'priceMode',o."priceMode",'amount',o.amount,'currency',o.currency,'status',o.status) ORDER BY o."createdAt" DESC,o.id),'[]'::jsonb)
 INTO result FROM (SELECT * FROM public.music_business_offers a WHERE a.status='ACTIVE' AND kodoro_auth.marketplace_provider(a."ownerId",a."providerKind",a."countryCode")
 AND (country='' OR a."countryCode"=country) AND (q='' OR strpos(lower(a.title||' '||a.description||' '||a."displayName"),q)>0)
 ORDER BY a."createdAt" DESC,a.id LIMIT 50) o;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('offers',result,'paymentsEnabled',false);
END $$;
ALTER FUNCTION kodoro_auth.marketplace_public(jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.marketplace_public(jsonb) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.marketplace_public(jsonb) TO kodoro_app;

CREATE FUNCTION kodoro_auth.marketplace_private(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE u uuid; act text; k text; country text; market text; mode text; value integer; cur text; oid uuid; rid uuid; changed uuid; target record; offers jsonb; incoming jsonb; outgoing jsonb;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 u:=kodoro_auth.lock_listener_account(p_hash);
 IF u IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 act:=p_input->>'action';
 IF act='READ' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>1 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 ELSIF act='PUBLISH' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>9 OR NOT p_input ?& ARRAY['action','providerKind','displayName','title','description','priceMode','amount','currency','sharePublic']
   OR p_input->'sharePublic' IS DISTINCT FROM 'true'::jsonb OR coalesce(p_input->>'providerKind','') NOT IN ('PROFESSIONAL','ORGANIZATION')
   OR jsonb_typeof(p_input->'displayName') IS DISTINCT FROM 'string' OR length(p_input->>'displayName') NOT BETWEEN 2 AND 120 OR p_input->>'displayName'~'^[[:space:]]|[[:space:]]$|[[:cntrl:]]'
   OR jsonb_typeof(p_input->'title') IS DISTINCT FROM 'string' OR length(p_input->>'title') NOT BETWEEN 2 AND 120 OR p_input->>'title'~'^[[:space:]]|[[:space:]]$|[[:cntrl:]]'
   OR jsonb_typeof(p_input->'description') IS DISTINCT FROM 'string' OR length(p_input->>'description') NOT BETWEEN 2 AND 800 OR p_input->>'description'~'[[:cntrl:]]'
   OR coalesce(p_input->>'priceMode','') NOT IN ('QUOTE','FREE','FIXED')
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  k:=p_input->>'providerKind'; mode:=p_input->>'priceMode';
  IF k='PROFESSIONAL' THEN SELECT w."countryCode" INTO country FROM public.professional_workspace_requests w WHERE w."userId"=u AND w.status='APPROVED';
  ELSE SELECT w."countryCode" INTO country FROM public.organization_workspace_requests w WHERE w."userId"=u AND w.status='APPROVED' AND w."authorityConfirmed"; END IF;
  IF country IS NULL THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
  market:=CASE WHEN country IN ('CF','CM','TD','CG','GA','GQ') THEN 'XAF' WHEN country IN ('CI','SN','BJ','TG','BF','ML','NE','GW') THEN 'XOF' END;
  IF mode='FIXED' THEN
   IF jsonb_typeof(p_input->'amount') IS DISTINCT FROM 'number' OR coalesce(p_input->>'amount','') !~ '^[1-9][0-9]{0,7}$' OR market IS NULL OR p_input->>'currency' IS DISTINCT FROM market THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   value:=(p_input->>'amount')::int;cur:=market;
   IF value>10000000 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  ELSIF p_input->'amount' IS DISTINCT FROM 'null'::jsonb OR p_input->'currency' IS DISTINCT FROM 'null'::jsonb THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  IF (SELECT count(*) FROM public.music_business_offers WHERE "ownerId"=u)>=50 THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  INSERT INTO public.music_business_offers("ownerId","providerKind","displayName","countryCode",title,description,"priceMode",amount,currency)
  VALUES(u,k,p_input->>'displayName',country,p_input->>'title',p_input->>'description',mode,value,cur);
 ELSIF act='HIDE' OR act='REQUEST' THEN
  IF coalesce(p_input->>'offerId','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  oid:=(p_input->>'offerId')::uuid;
  IF act='HIDE' THEN
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>3 OR p_input->'confirm' IS DISTINCT FROM 'true'::jsonb THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   UPDATE public.music_business_offers SET status='HIDDEN' WHERE id=oid AND "ownerId"=u AND status='ACTIVE' RETURNING id INTO changed;
   IF changed IS NULL THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
  ELSE
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>5 OR p_input->'confirm' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(p_input->'requesterName') IS DISTINCT FROM 'string'
    OR length(p_input->>'requesterName') NOT BETWEEN 2 AND 120 OR p_input->>'requesterName'~'^[[:space:]]|[[:space:]]$|[[:cntrl:]]'
    OR jsonb_typeof(p_input->'message') IS DISTINCT FROM 'string' OR length(p_input->>'message') NOT BETWEEN 2 AND 600 OR p_input->>'message'~'[[:cntrl:]]'
   THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   SELECT * INTO target FROM public.music_business_offers o WHERE o.id=oid AND o.status='ACTIVE' AND o."ownerId"<>u AND kodoro_auth.marketplace_provider(o."ownerId",o."providerKind",o."countryCode") FOR SHARE;
   IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
   PERFORM pg_advisory_xact_lock(hashtextextended('kodoro:business-inbox:'||target."ownerId"::text,0));
   IF (SELECT count(*) FROM public.music_business_requests WHERE "requesterId"=u)>=50 OR (SELECT count(*) FROM public.music_business_requests r JOIN public.music_business_offers o ON o.id=r."offerId" WHERE o."ownerId"=target."ownerId")>=100 THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   INSERT INTO public.music_business_requests("offerId","requesterId","requesterName",message) VALUES(oid,u,p_input->>'requesterName',p_input->>'message') ON CONFLICT DO NOTHING RETURNING id INTO changed;
   IF changed IS NULL THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  END IF;
 ELSIF act IN ('ACCEPT','DECLINE','CANCEL') THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>3 OR p_input->'confirm' IS DISTINCT FROM 'true'::jsonb OR coalesce(p_input->>'requestId','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  rid:=(p_input->>'requestId')::uuid;
  UPDATE public.music_business_requests r SET status=CASE act WHEN 'ACCEPT' THEN 'ACCEPTED' WHEN 'DECLINE' THEN 'DECLINED' ELSE 'CANCELLED' END
  FROM public.music_business_offers o WHERE r.id=rid AND r."offerId"=o.id AND r.status='PENDING'
    AND ((act='CANCEL' AND r."requesterId"=u) OR (act IN ('ACCEPT','DECLINE') AND o."ownerId"=u AND (act='DECLINE' OR (o.status='ACTIVE' AND kodoro_auth.marketplace_provider(u,o."providerKind",o."countryCode") AND EXISTS(SELECT 1 FROM public.users ru WHERE ru.id=r."requesterId" AND ru.status='ACTIVE')))))
  RETURNING r.id INTO changed;
  IF changed IS NULL THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
 ELSE RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',o.id,'providerKind',o."providerKind",'displayName',o."displayName",'countryCode',o."countryCode",'title',o.title,'description',o.description,'priceMode',o."priceMode",'amount',o.amount,'currency',o.currency,'status',o.status) ORDER BY o."createdAt" DESC,o.id),'[]'::jsonb) INTO offers FROM public.music_business_offers o WHERE o."ownerId"=u;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'offerTitle',o.title,'requesterName',r."requesterName",'message',r.message,'status',r.status,'createdAt',r."createdAt") ORDER BY r."createdAt" DESC,r.id),'[]'::jsonb) INTO incoming
 FROM (SELECT r.* FROM public.music_business_requests r JOIN public.music_business_offers o ON o.id=r."offerId" WHERE o."ownerId"=u ORDER BY r."createdAt" DESC,r.id LIMIT 100) r JOIN public.music_business_offers o ON o.id=r."offerId";
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'offerTitle',o.title,'requesterName',r."requesterName",'message',r.message,'status',r.status,'createdAt',r."createdAt") ORDER BY r."createdAt" DESC,r.id),'[]'::jsonb) INTO outgoing
 FROM public.music_business_requests r JOIN public.music_business_offers o ON o.id=r."offerId" WHERE r."requesterId"=u;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('offers',offers,'incoming',incoming,'outgoing',outgoing,'paymentsEnabled',false);
END $$;
ALTER FUNCTION kodoro_auth.marketplace_private(text,jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.marketplace_private(text,jsonb) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.marketplace_private(text,jsonb) TO kodoro_app;
COMMIT;
