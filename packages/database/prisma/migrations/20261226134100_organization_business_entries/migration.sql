BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $$ BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local development database only'; END IF;
 IF NOT has_function_privilege('kodoro_registration_owner','kodoro_auth.lock_listener_account(text)','EXECUTE') THEN RAISE EXCEPTION 'Listener lock missing'; END IF;
END $$;

CREATE TABLE public.organization_business_entries (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 "userId" uuid NOT NULL REFERENCES public.organization_workspace_requests("userId") ON DELETE CASCADE ON UPDATE CASCADE,
 version uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
 kind varchar(16) NOT NULL CHECK(kind IN ('SERVICE','TEAM','ROSTER','CATALOG','EVENT','PARTNERSHIP')),
 title varchar(120) NOT NULL CHECK(char_length(title) BETWEEN 2 AND 120 AND title !~ '^[[:space:]]|[[:space:]]$|[[:cntrl:]]'),
 description varchar(800) NOT NULL DEFAULT '' CHECK(description !~ '[[:cntrl:]]'),
 status varchar(16) NOT NULL CHECK(status IN ('DRAFT','WORKING','DONE','ARCHIVED')),
 "priceMode" varchar(8),
 amount integer,
 currency char(3),
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ((kind<>'SERVICE' AND "priceMode" IS NULL AND amount IS NULL AND currency IS NULL) OR
   (kind='SERVICE' AND "priceMode" IS NOT NULL AND
    (("priceMode" IN ('QUOTE','FREE') AND amount IS NULL AND currency IS NULL) OR
     ("priceMode"='FIXED' AND amount IS NOT NULL AND amount BETWEEN 1 AND 10000000 AND currency IS NOT NULL AND currency IN ('XAF','XOF')))))
);
CREATE INDEX "organization_business_entries_userId_kind_updatedAt_idx" ON public.organization_business_entries("userId",kind,"updatedAt");
REVOKE ALL ON public.organization_business_entries FROM PUBLIC,kodoro_app,kodoro_staff_owner,kodoro_registration_owner;
GRANT SELECT,INSERT("userId",kind,title,description,status,"priceMode",amount,currency),UPDATE(title,description,status,"priceMode",amount,currency,version,"updatedAt"),DELETE ON public.organization_business_entries TO kodoro_registration_owner;

CREATE FUNCTION kodoro_auth.organization_business(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $business$
DECLARE v_user uuid; v_country text; v_action text; v_kind text; v_title text; v_description text; v_status text; v_mode text; v_amount int; v_currency text;
 v_id uuid; v_version uuid; v_changed uuid; v_entries jsonb; v_market text;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 v_user:=kodoro_auth.lock_listener_account(p_hash);
 IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 SELECT "countryCode" INTO v_country FROM public.organization_workspace_requests WHERE "userId"=v_user AND status='APPROVED';
 IF NOT FOUND THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 v_action:=p_input->>'action';
 IF v_action IS NULL OR v_action NOT IN ('READ','CREATE','UPDATE','DELETE') THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 IF v_action='READ' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>1 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 ELSE
  IF v_action IN ('UPDATE','DELETE') THEN
   IF coalesce(p_input->>'id','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' OR coalesce(p_input->>'version','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   v_id:=(p_input->>'id')::uuid; v_version:=(p_input->>'version')::uuid;
  END IF;
  IF v_action='DELETE' THEN
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>4 OR NOT p_input ?& ARRAY['action','id','version','confirm'] OR (p_input->'confirm') IS DISTINCT FROM 'true'::jsonb THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   DELETE FROM public.organization_business_entries WHERE id=v_id AND "userId"=v_user AND version=v_version RETURNING id INTO v_changed;
  ELSE
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>(CASE WHEN v_action='CREATE' THEN 8 ELSE 10 END)
    OR NOT p_input ?& ARRAY['action','kind','title','description','status','priceMode','amount','currency']
    OR jsonb_typeof(p_input->'kind') IS DISTINCT FROM 'string' OR jsonb_typeof(p_input->'title') IS DISTINCT FROM 'string' OR jsonb_typeof(p_input->'description') IS DISTINCT FROM 'string' OR jsonb_typeof(p_input->'status') IS DISTINCT FROM 'string'
   THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   v_kind:=p_input->>'kind'; v_title:=p_input->>'title'; v_description:=p_input->>'description'; v_status:=p_input->>'status'; v_mode:=p_input->>'priceMode'; v_currency:=p_input->>'currency';
   IF v_kind NOT IN ('SERVICE','TEAM','ROSTER','CATALOG','EVENT','PARTNERSHIP') OR v_status NOT IN ('DRAFT','WORKING','DONE','ARCHIVED') OR char_length(v_title) NOT BETWEEN 2 AND 120 OR v_title~'^[[:space:]]|[[:space:]]$|[[:cntrl:]]' OR char_length(v_description)>800 OR v_description~'[[:cntrl:]]'
   THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   IF v_kind<>'SERVICE' THEN
    IF p_input->'priceMode' IS DISTINCT FROM 'null'::jsonb OR p_input->'amount' IS DISTINCT FROM 'null'::jsonb OR p_input->'currency' IS DISTINCT FROM 'null'::jsonb THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   ELSE
    IF v_mode IS NULL OR v_mode NOT IN ('QUOTE','FREE','FIXED') THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    IF v_mode='FIXED' THEN
     v_market:=CASE WHEN v_country IN ('CF','CM','TD','CG','GA','GQ') THEN 'XAF' WHEN v_country IN ('CI','SN','BJ','TG','BF','ML','NE','GW') THEN 'XOF' ELSE NULL END;
     IF v_market IS NULL OR v_currency IS DISTINCT FROM v_market OR jsonb_typeof(p_input->'amount') IS DISTINCT FROM 'number' OR coalesce(p_input->>'amount','')!~'^[1-9][0-9]{0,7}$'
     THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
     v_amount:=(p_input->>'amount')::int;
     IF v_amount>10000000 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    ELSIF p_input->'amount' IS DISTINCT FROM 'null'::jsonb OR p_input->'currency' IS DISTINCT FROM 'null'::jsonb THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   END IF;
   IF v_action='CREATE' THEN
    IF (SELECT count(*) FROM public.organization_business_entries WHERE "userId"=v_user AND kind=v_kind)>=50 THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
    INSERT INTO public.organization_business_entries("userId",kind,title,description,status,"priceMode",amount,currency)
     VALUES(v_user,v_kind,v_title,v_description,v_status,v_mode,v_amount,v_currency) RETURNING id INTO v_changed;
   ELSE
    UPDATE public.organization_business_entries SET title=v_title,description=v_description,status=v_status,"priceMode"=v_mode,amount=v_amount,currency=v_currency,version=pg_catalog.gen_random_uuid(),"updatedAt"=clock_timestamp()
    WHERE id=v_id AND "userId"=v_user AND kind=v_kind AND version=v_version RETURNING id INTO v_changed;
   END IF;
  END IF;
  IF v_changed IS NULL THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'version',version,'kind',kind,'title',title,'description',description,'status',status,'priceMode',"priceMode",'amount',amount,'currency',currency,'updatedAt',"updatedAt") ORDER BY "updatedAt" DESC,id),'[]'::jsonb)
 INTO v_entries FROM public.organization_business_entries WHERE "userId"=v_user;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('countryCode',v_country,'entries',v_entries,'changedId',v_changed,'publicationEnabled',false,'paymentsEnabled',false);
END;
$business$;
ALTER FUNCTION kodoro_auth.organization_business(text,jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.organization_business(text,jsonb) FROM PUBLIC,kodoro_app,kodoro_staff_owner;
GRANT EXECUTE ON FUNCTION kodoro_auth.organization_business(text,jsonb) TO kodoro_app;
COMMIT;
