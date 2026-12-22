BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $local$ BEGIN IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local simulated purchase only'; END IF; END $local$;
CREATE ROLE kodoro_local_purchase_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT;
GRANT USAGE ON SCHEMA public,kodoro_auth,kodoro_staff TO kodoro_local_purchase_owner;
CREATE TABLE public.local_purchase_offers (
 "publicationId" uuid PRIMARY KEY REFERENCES public.local_catalog_publications(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "productId" uuid NOT NULL UNIQUE REFERENCES public.music_products(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 amount integer NOT NULL CHECK(amount IN (500,1000,2000)),
 currency char(3) NOT NULL DEFAULT 'XAF' CHECK(currency='XAF'),
 enabled boolean NOT NULL DEFAULT true,
 "staffId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "attestedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE public.local_simulated_purchases (
 "purchaseAccessId" uuid PRIMARY KEY REFERENCES public.listener_purchase_access(id) ON DELETE CASCADE ON UPDATE CASCADE,
 "publicationId" uuid NOT NULL REFERENCES public.local_catalog_publications(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "simulatedAmount" integer NOT NULL CHECK("simulatedAmount" IN (500,1000,2000)),
 "chargedAmount" integer NOT NULL DEFAULT 0 CHECK("chargedAmount"=0),
 currency char(3) NOT NULL DEFAULT 'XAF' CHECK(currency='XAF'),
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
REVOKE ALL ON public.local_purchase_offers,public.local_simulated_purchases FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT SELECT,INSERT,UPDATE(enabled,"staffId","attestedAt") ON public.local_purchase_offers TO kodoro_staff_owner;
GRANT SELECT,INSERT ON public.local_simulated_purchases TO kodoro_local_purchase_owner;
GRANT SELECT ("purchaseAccessId","simulatedAmount") ON public.local_simulated_purchases TO kodoro_registration_owner;
GRANT SELECT,INSERT ON public.listener_purchase_access TO kodoro_local_purchase_owner;
GRANT INSERT ON public.music_products TO kodoro_staff_owner;
GRANT SELECT ON public.artist_release_commerce TO kodoro_staff_owner;
GRANT SELECT(type) ON public.releases TO kodoro_staff_owner;

-- Current offer eligibility is rechecked for every quote and acquisition.
CREATE FUNCTION kodoro_staff.local_sale_price(p_pub uuid)
RETURNS integer LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $price$
DECLARE p public.local_catalog_publications%ROWTYPE; doc jsonb; expected integer;
BEGIN
 IF NOT kodoro_staff.local_publication_visible(p_pub) THEN RETURN NULL; END IF;
 SELECT * INTO p FROM public.local_catalog_publications WHERE id=p_pub;
 doc:=kodoro_staff.local_publication_manifest(p."sourceKind",p."sourceId");
 expected:=CASE doc->>'kind' WHEN 'SINGLE' THEN 500 WHEN 'EP' THEN 1000 WHEN 'ALBUM' THEN 2000 END;
 IF p."sourceKind"='ARTIST_RELEASE' THEN
  IF NOT EXISTS(SELECT 1 FROM public.artist_release_commerce c WHERE c."releaseId"=p."sourceId" AND c.mode='PAID' AND c.currency='XAF' AND c.amount=expected)
    OR EXISTS(SELECT 1 FROM jsonb_array_elements(doc->'rightsSnapshot'->'tracks') t WHERE coalesce((t->'rights'->>'sale')::boolean,false)=false OR coalesce((t->'rights'->>'streaming')::boolean,false)=false)
  THEN RETURN NULL; END IF;
 END IF;
 RETURN expected;
END;
$price$;
ALTER FUNCTION kodoro_staff.local_sale_price(uuid) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.local_sale_price(uuid) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_local_purchase_owner;

CREATE FUNCTION kodoro_staff.local_offer(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $offer$
DECLARE actor uuid; act text; pub uuid; p public.local_catalog_publications%ROWTYPE; price integer; product uuid; active boolean;
BEGIN
 actor:=kodoro_staff.read_session(p_hash);
 IF actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.staff_local_identities WHERE id=actor AND role='SUPER_ADMIN') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF current_database()<>'kodoro_music_dev' OR p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR coalesce(p_input->>'publicationId','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 act:=p_input->>'action';pub:=(p_input->>'publicationId')::uuid;
 IF act IS NULL OR act NOT IN ('READ','ENABLE','DISABLE') OR (SELECT count(*) FROM jsonb_object_keys(p_input))<>(CASE act WHEN 'ENABLE' THEN 3 ELSE 2 END)
 OR (act='ENABLE' AND p_input->'rightsAttested' IS DISTINCT FROM 'true'::jsonb) THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kodoro:local-offer:'||pub::text,0));
 SELECT * INTO p FROM public.local_catalog_publications WHERE id=pub;
 IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
 price:=kodoro_staff.local_sale_price(pub);
 IF act='ENABLE' THEN
  IF price IS NULL THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  SELECT o."productId" INTO product FROM public.local_purchase_offers o WHERE o."publicationId"=pub;
  IF NOT FOUND THEN
   product:=gen_random_uuid();
   INSERT INTO public.music_products(id,sku,type,status,"releaseId","updatedAt") VALUES(product,'local-test-'||product::text,'RELEASE','DRAFT',p."releaseId",clock_timestamp());
   INSERT INTO public.local_purchase_offers("publicationId","productId",amount,"staffId") VALUES(pub,product,price,actor);
  ELSE
   UPDATE public.local_purchase_offers SET enabled=true,"staffId"=actor,"attestedAt"=clock_timestamp() WHERE "publicationId"=pub;
  END IF;
 ELSIF act='DISABLE' THEN
  UPDATE public.local_purchase_offers SET enabled=false WHERE "publicationId"=pub AND enabled;
  IF NOT FOUND THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
 END IF;
 SELECT coalesce(o.enabled,false) INTO active FROM public.local_purchase_offers o WHERE o."publicationId"=pub;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('publicationId',pub,'eligible',price IS NOT NULL,'amount',price,'enabled',coalesce(active,false) AND price IS NOT NULL,'currency','XAF','localOnly',true,'chargedAmount',0);
END;
$offer$;
ALTER FUNCTION kodoro_staff.local_offer(text,jsonb) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.local_offer(text,jsonb) FROM PUBLIC,kodoro_registration_owner,kodoro_app,kodoro_local_purchase_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.local_offer(text,jsonb) TO kodoro_app;

-- Only dedicated purchase role can obtain the concrete offer/product metadata.
CREATE FUNCTION kodoro_staff.local_purchase_quote(p_release uuid)
RETURNS TABLE(publication_id uuid,product_id uuid,title text,release_type text,amount integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $quote$
 SELECT p.id,o."productId",r.title::text,r.type::text,o.amount FROM public.local_catalog_publications p
 JOIN public.local_purchase_offers o ON o."publicationId"=p.id AND o.enabled JOIN public.releases r ON r.id=p."releaseId"
 WHERE p."releaseId"=p_release AND kodoro_staff.local_sale_price(p.id)=o.amount
$quote$;
ALTER FUNCTION kodoro_staff.local_purchase_quote(uuid) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.local_purchase_quote(uuid) FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.local_purchase_quote(uuid) TO kodoro_local_purchase_owner;

CREATE FUNCTION kodoro_auth.local_purchase_actor(p_hash text)
RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $actor$
 SELECT kodoro_auth.lock_listener_account(p_hash)
$actor$;
ALTER FUNCTION kodoro_auth.local_purchase_actor(text) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.local_purchase_actor(text) FROM PUBLIC,kodoro_app,kodoro_staff_owner;
GRANT EXECUTE ON FUNCTION kodoro_auth.local_purchase_actor(text) TO kodoro_local_purchase_owner;

CREATE FUNCTION kodoro_auth.local_simulated_purchase(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $purchase$
DECLARE buyer uuid; act text; rel uuid; quote record; access_id uuid; acquired boolean; expected integer;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 buyer:=kodoro_auth.local_purchase_actor(p_hash);
 IF buyer IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR coalesce(p_input->>'releaseId','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 act:=p_input->>'action';rel:=(p_input->>'releaseId')::uuid;
 IF act IS NULL OR act NOT IN ('READ','ACQUIRE') OR (SELECT count(*) FROM jsonb_object_keys(p_input))<>(CASE act WHEN 'ACQUIRE' THEN 4 ELSE 2 END)
 OR (act='ACQUIRE' AND (p_input->>'confirm' IS DISTINCT FROM 'ACHAT-SIMULE' OR jsonb_typeof(p_input->'expectedAmount') IS DISTINCT FROM 'number' OR p_input->>'expectedAmount' NOT IN ('500','1000','2000')))
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 SELECT * INTO quote FROM kodoro_staff.local_purchase_quote(rel);
 IF NOT FOUND THEN
  IF act='ACQUIRE' THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  RETURN QUERY SELECT 'OK'::text,jsonb_build_object('releaseId',rel,'available',false,'amount',NULL,'acquired',false,'purchaseId',NULL,'currency','XAF','chargedAmount',0,'simulation',true);RETURN;
 END IF;
 -- The offer may be withdrawn concurrently. Serialize against enable/disable.
 PERFORM pg_advisory_xact_lock(hashtextextended('kodoro:local-offer:'||quote.publication_id::text,0));
 SELECT * INTO quote FROM kodoro_staff.local_purchase_quote(rel);
 IF NOT FOUND THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
 SELECT a.id INTO access_id FROM public.listener_purchase_access a JOIN public.local_simulated_purchases s ON s."purchaseAccessId"=a.id
 WHERE a."userId"=buyer AND a."productId"=quote.product_id AND a."revokedAt" IS NULL;
 acquired:=FOUND;
 IF act='ACQUIRE' AND (p_input->>'expectedAmount')::integer<>quote.amount THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
 IF act='ACQUIRE' AND NOT acquired THEN
  IF EXISTS(SELECT 1 FROM public.listener_purchase_access a WHERE a."userId"=buyer AND a."productId"=quote.product_id)
  THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  INSERT INTO public.listener_purchase_access("userId","productId",title,"releaseType")
  VALUES(buyer,quote.product_id,quote.title,quote.release_type::public."ReleaseType") RETURNING id INTO access_id;
  INSERT INTO public.local_simulated_purchases("purchaseAccessId","publicationId","simulatedAmount") VALUES(access_id,quote.publication_id,quote.amount);
  acquired:=true;
 END IF;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('releaseId',rel,'available',true,'amount',quote.amount,'acquired',acquired,'purchaseId',access_id,'currency','XAF','chargedAmount',0,'simulation',true);
END;
$purchase$;
-- Owner change needs temporary CREATE privilege on schema.
GRANT CREATE ON SCHEMA kodoro_auth TO kodoro_local_purchase_owner;
ALTER FUNCTION kodoro_auth.local_simulated_purchase(text,jsonb) OWNER TO kodoro_local_purchase_owner;
REVOKE CREATE ON SCHEMA kodoro_auth FROM kodoro_local_purchase_owner;
REVOKE ALL ON FUNCTION kodoro_auth.local_simulated_purchase(text,jsonb) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_staff_owner;
GRANT EXECUTE ON FUNCTION kodoro_auth.local_simulated_purchase(text,jsonb) TO kodoro_app;
CREATE OR REPLACE FUNCTION kodoro_auth.listener_purchases(p_session_hash text,p_before uuid)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $purchases$
DECLARE
  v_user uuid; v_before timestamptz; v_items jsonb; v_next uuid;
BEGIN
  v_user := kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;

  IF p_before IS NOT NULL THEN
    SELECT a."acquiredAt" INTO v_before
      FROM public.listener_purchase_access a WHERE a."userId"=v_user AND a.id=p_before;
    IF NOT FOUND THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  END IF;

  WITH page AS (
    SELECT a.id,a.title,a."releaseType",a."acquiredAt",s."simulatedAmount",s."purchaseAccessId" IS NOT NULL AS simulation
    FROM public.listener_purchase_access a LEFT JOIN public.local_simulated_purchases s ON s."purchaseAccessId"=a.id
    WHERE a."userId"=v_user AND a."revokedAt" IS NULL
      AND (p_before IS NULL OR (a."acquiredAt",a.id)<(v_before,p_before))
    ORDER BY a."acquiredAt" DESC,a.id DESC
    LIMIT 31
  ), numbered AS (
    SELECT *,pg_catalog.row_number() OVER (ORDER BY "acquiredAt" DESC,id DESC) AS n FROM page
  )
  SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'id', id, 'title',title, 'releaseType',"releaseType",'simulation',simulation,'simulatedAmount',"simulatedAmount",
    'acquiredAt',pg_catalog.to_char("acquiredAt" AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  ) ORDER BY n) FILTER(WHERE n<=30),'[]'::jsonb),
  CASE WHEN pg_catalog.count(*)>30 THEN (pg_catalog.array_agg(id ORDER BY n))[30] ELSE NULL END
  INTO v_items,v_next FROM numbered;

  RETURN QUERY SELECT 'OK'::text, pg_catalog.jsonb_build_object('items',v_items,'nextCursor',v_next,'playbackEnabled',false);
END;
$purchases$;
ALTER FUNCTION kodoro_auth.listener_purchases(text,uuid) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.listener_purchases(text,uuid) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.listener_purchases(text,uuid) TO kodoro_app;
COMMIT;
