BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE TABLE public.staff_promotion_audit (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 "releaseId" uuid REFERENCES public.artist_release_plans(id) ON DELETE SET NULL ON UPDATE CASCADE,
 "requestId" uuid REFERENCES public.artist_promotion_requests(id) ON DELETE SET NULL ON UPDATE CASCADE,
 "staffId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 action varchar(24) NOT NULL CHECK(action IN ('ACCEPTED','DECLINED','SPONSOR_PREPARED','SPONSOR_WITHDRAWN')),
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
REVOKE ALL ON public.staff_promotion_audit FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT INSERT ON public.staff_promotion_audit TO kodoro_staff_owner;
GRANT SELECT (note,"decidedAt"),INSERT ON public.artist_promotion_reviews TO kodoro_staff_owner;
GRANT SELECT ("releaseId",kind,status,"authorizationRef","preparedAt"),INSERT ("releaseId",kind,status,"authorizationRef"),UPDATE(status,"authorizationRef","preparedAt","withdrawnAt") ON public.artist_editorial_preparations TO kodoro_staff_owner;

CREATE FUNCTION kodoro_staff.promotion(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $promotion$
DECLARE actor uuid; staff_role text; act text; scope text; search text; page_offset int; items jsonb; more boolean;
 req uuid; rel uuid; owner_id uuid; service_name text; decision_name text; note_value text; ref_value text;
BEGIN
 actor:=kodoro_staff.read_session(p_hash);
 IF actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 SELECT role INTO staff_role FROM public.staff_local_identities WHERE id=actor;
 IF staff_role NOT IN ('SUPER_ADMIN','MARKETING_MANAGER','EDITORIAL_MANAGER') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR pg_column_size(p_input)>4096 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 act:=p_input->>'action';
 IF act IS NULL OR act NOT IN ('LIST_REQUESTS','LIST_PROJECTS','DECIDE','SPONSOR_PREPARE','SPONSOR_WITHDRAW') THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 IF act IN ('LIST_PROJECTS','SPONSOR_PREPARE','SPONSOR_WITHDRAW') AND staff_role NOT IN ('SUPER_ADMIN','MARKETING_MANAGER') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF act IN ('LIST_REQUESTS','LIST_PROJECTS') THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>(CASE act WHEN 'LIST_REQUESTS' THEN 4 ELSE 3 END)
    OR NOT p_input ?& ARRAY['action','query','offset']
    OR jsonb_typeof(p_input->'query')<>'string' OR length(p_input->>'query')>80 OR (p_input->>'query')~'[[:cntrl:]]'
    OR jsonb_typeof(p_input->'offset')<>'number' OR coalesce(p_input->>'offset','') !~ '^([0-9]{1,4}|10000)$'
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  search:=lower(trim(p_input->>'query'));page_offset:=(p_input->>'offset')::int;
  IF act='LIST_REQUESTS' THEN
   scope:=p_input->>'scope';
   IF scope IS NULL OR scope NOT IN ('MARKETING','EDITORIAL') THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   IF (scope='MARKETING' AND staff_role='EDITORIAL_MANAGER') OR (scope='EDITORIAL' AND staff_role='MARKETING_MANAGER') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
   WITH page AS (
    SELECT r.id,r."releaseId",r.service,r.amount,r."requestedAt",a."stageName",p.title,coalesce(v.decision,'PENDING') AS decision,v.note,v."decidedAt",
      row_number() OVER(ORDER BY (v.decision IS NULL) DESC,r."requestedAt" DESC,r.id) AS rn
    FROM public.artist_promotion_requests r JOIN public.artist_release_plans p ON p.id=r."releaseId" AND p."userId"=r."userId"
    JOIN public.artist_access_applications a ON a."userId"=r."userId" AND a.status='APPROVED'
    JOIN public.users u ON u.id=r."userId" AND u.status='ACTIVE'
    LEFT JOIN public.artist_promotion_reviews v ON v."requestId"=r.id
    WHERE r.status='REQUESTED' AND ((scope='MARKETING' AND r.service<>'ASSISTED_PUBLICATION') OR (scope='EDITORIAL' AND r.service='ASSISTED_PUBLICATION'))
      AND (search='' OR strpos(lower(a."stageName"),search)>0 OR strpos(lower(p.title),search)>0)
    ORDER BY (v.decision IS NULL) DESC,r."requestedAt" DESC,r.id OFFSET page_offset LIMIT 51
   )
   SELECT coalesce(jsonb_agg(jsonb_build_object('requestId',id,'releaseId',"releaseId",'service',service,'amount',amount,'artist',"stageName",'title',title,'decision',decision,'note',note,'requestedAt',"requestedAt",'decidedAt',"decidedAt") ORDER BY rn) FILTER(WHERE rn<=page_offset+50),'[]'::jsonb),count(*)>50
   INTO items,more FROM page;
  ELSE
   WITH page AS (
    SELECT p.id,p.title,a."stageName",p."updatedAt",coalesce(e.status,'NONE') AS sponsor,
    row_number() OVER(ORDER BY p."updatedAt" DESC,p.id) AS rn
    FROM public.artist_release_plans p JOIN public.artist_access_applications a ON a."userId"=p."userId" AND a.status='APPROVED'
    JOIN public.users u ON u.id=p."userId" AND u.status='ACTIVE'
    LEFT JOIN public.artist_editorial_preparations e ON e."releaseId"=p.id AND e.kind='SPONSOR'
    WHERE search='' OR strpos(lower(a."stageName"),search)>0 OR strpos(lower(p.title),search)>0
    ORDER BY p."updatedAt" DESC,p.id OFFSET page_offset LIMIT 51
   )
   SELECT coalesce(jsonb_agg(jsonb_build_object('releaseId',id,'title',title,'artist',"stageName",'sponsor',sponsor) ORDER BY rn) FILTER(WHERE rn<=page_offset+50),'[]'::jsonb),count(*)>50
   INTO items,more FROM page;
  END IF;
  RETURN QUERY SELECT 'OK'::text,jsonb_build_object('kind',act,'scope',scope,'items',items,'offset',page_offset,'hasMore',more,'paymentEnabled',false,'activationEnabled',false);
  RETURN;
 END IF;
 IF act='DECIDE' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>4 OR NOT p_input ?& ARRAY['action','requestId','decision','note']
    OR coalesce(p_input->>'requestId','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' OR coalesce(p_input->>'decision','') NOT IN ('ACCEPTED','DECLINED')
    OR jsonb_typeof(p_input->'note') NOT IN ('string','null')
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  req:=(p_input->>'requestId')::uuid;decision_name:=p_input->>'decision';note_value:=nullif(btrim(coalesce(p_input->>'note','')),'');
  IF length(coalesce(note_value,''))>500 OR coalesce(note_value,'')~'[[:cntrl:]]' OR (decision_name='DECLINED' AND length(coalesce(note_value,''))<3)
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  SELECT r."userId",r."releaseId",r.service INTO owner_id,rel,service_name FROM public.artist_promotion_requests r WHERE r.id=req;
  IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
  IF (staff_role='MARKETING_MANAGER' AND service_name='ASSISTED_PUBLICATION') OR (staff_role='EDITORIAL_MANAGER' AND service_name<>'ASSISTED_PUBLICATION')
  THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 ELSE
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>(CASE act WHEN 'SPONSOR_PREPARE' THEN 3 ELSE 2 END)
    OR NOT p_input ?& ARRAY['action','releaseId']
    OR coalesce(p_input->>'releaseId','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  rel:=(p_input->>'releaseId')::uuid;
  IF act='SPONSOR_PREPARE' THEN
   ref_value:=btrim(coalesce(p_input->>'reference',''));
   IF jsonb_typeof(p_input->'reference') IS DISTINCT FROM 'string' OR length(ref_value) NOT BETWEEN 3 AND 160 OR ref_value~'[[:cntrl:]]'
   THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  END IF;
  SELECT p."userId" INTO owner_id FROM public.artist_release_plans p WHERE p.id=rel;
  IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
 END IF;
 -- Shared user lock serializes artist withdrawal, suspension and staff decisions.
 PERFORM 1 FROM public.users u WHERE u.id=owner_id AND u.status='ACTIVE' FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.artist_access_applications a WHERE a."userId"=owner_id AND a.status='APPROVED')
  OR NOT EXISTS(SELECT 1 FROM public.artist_release_plans p WHERE p.id=rel AND p."userId"=owner_id)
 THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
 IF act='DECIDE' THEN
  IF NOT EXISTS(SELECT 1 FROM public.artist_promotion_requests r WHERE r.id=req AND r."userId"=owner_id AND r."releaseId"=rel AND r.status='REQUESTED')
    OR EXISTS(SELECT 1 FROM public.artist_promotion_reviews v WHERE v."requestId"=req)
  THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  INSERT INTO public.artist_promotion_reviews("requestId",decision,note) VALUES(req,decision_name,note_value);
  INSERT INTO public.staff_promotion_audit("releaseId","requestId","staffId",action) VALUES(rel,req,actor,decision_name);
 ELSIF act='SPONSOR_PREPARE' THEN
  IF EXISTS(SELECT 1 FROM public.artist_editorial_preparations WHERE "releaseId"=rel AND kind='SPONSOR' AND status='PREPARED') THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  INSERT INTO public.artist_editorial_preparations AS e("releaseId",kind,status,"authorizationRef") VALUES(rel,'SPONSOR','PREPARED',ref_value)
   ON CONFLICT("releaseId",kind) DO UPDATE SET status='PREPARED',"authorizationRef"=EXCLUDED."authorizationRef","preparedAt"=clock_timestamp(),"withdrawnAt"=NULL;
  INSERT INTO public.staff_promotion_audit("releaseId","staffId",action) VALUES(rel,actor,'SPONSOR_PREPARED');
 ELSE
  UPDATE public.artist_editorial_preparations SET status='WITHDRAWN',"withdrawnAt"=clock_timestamp() WHERE "releaseId"=rel AND kind='SPONSOR' AND status='PREPARED';
  IF NOT FOUND THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  INSERT INTO public.staff_promotion_audit("releaseId","staffId",action) VALUES(rel,actor,'SPONSOR_WITHDRAWN');
 END IF;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('action',act,'id',coalesce(req,rel),'done',true,'paymentEnabled',false,'activationEnabled',false);
END;
$promotion$;
ALTER FUNCTION kodoro_staff.promotion(text,jsonb) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.promotion(text,jsonb) FROM PUBLIC,kodoro_registration_owner,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_staff.promotion(text,jsonb) TO kodoro_app;
COMMIT;
