BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $local$ BEGIN IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local policy only'; END IF; END $local$;

-- Versioned planning rules only. No settlement, payout or receipt changes.
CREATE TABLE kodoro_staff.commission_policy_versions (
 version integer PRIMARY KEY CHECK(version>0),
 platform_percent integer NOT NULL CHECK(platform_percent BETWEEN 0 AND 99),
 withdrawal_threshold integer NOT NULL CHECK(withdrawal_threshold BETWEEN 5000 AND 1000000),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 staff_id uuid REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT,
 CHECK((version=1 AND staff_id IS NULL) OR (version>1 AND staff_id IS NOT NULL))
);
INSERT INTO kodoro_staff.commission_policy_versions(version,platform_percent,withdrawal_threshold) VALUES(1,20,5000);
REVOKE ALL ON kodoro_staff.commission_policy_versions FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_local_purchase_owner,kodoro_staff_owner;
GRANT SELECT,INSERT ON kodoro_staff.commission_policy_versions TO kodoro_staff_owner;

CREATE FUNCTION kodoro_staff.commission_policy(p_hash text,p_action text,p_expected integer,p_percent integer,p_threshold integer)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $policy$
DECLARE actor uuid; current_version integer; current_percent integer; current_threshold integer; history jsonb;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 actor:=kodoro_staff.read_session(p_hash);
 IF actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.staff_local_identities i WHERE i.id=actor AND i.enabled AND i.role='SUPER_ADMIN')
 THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_action IS NULL OR p_action NOT IN ('READ','SAVE') OR
  (p_action='READ' AND (p_expected IS NOT NULL OR p_percent IS NOT NULL OR p_threshold IS NOT NULL)) OR
  (p_action='SAVE' AND (p_expected IS NULL OR p_expected<1 OR p_percent IS NULL OR p_percent NOT BETWEEN 0 AND 99
   OR p_threshold IS NULL OR p_threshold NOT BETWEEN 5000 AND 1000000))
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 IF p_action='SAVE' THEN
  PERFORM pg_catalog.pg_advisory_xact_lock(9321731);
  -- Recheck authentication after waiting for concurrent policy saves.
  IF kodoro_staff.read_session(p_hash) IS DISTINCT FROM actor OR NOT EXISTS(
    SELECT 1 FROM public.staff_local_identities i WHERE i.id=actor AND i.enabled AND i.role='SUPER_ADMIN')
  THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
  SELECT v.version,v.platform_percent,v.withdrawal_threshold INTO current_version,current_percent,current_threshold
   FROM kodoro_staff.commission_policy_versions v ORDER BY v.version DESC LIMIT 1;
  IF current_version IS DISTINCT FROM p_expected THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  IF current_version>=2147483647 THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  IF current_percent<>p_percent OR current_threshold<>p_threshold THEN
   INSERT INTO kodoro_staff.commission_policy_versions(version,platform_percent,withdrawal_threshold,staff_id)
    VALUES(current_version+1,p_percent,p_threshold,actor);
  END IF;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('version',v.version,'platformPercent',v.platform_percent,
   'artistPercent',100-v.platform_percent,'withdrawalThreshold',v.withdrawal_threshold,
   'recordedAt',to_char(v.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
   'recordedBy',coalesce(i.label,'Initialisation')) ORDER BY v.version DESC),'[]'::jsonb) INTO history
 FROM (SELECT * FROM kodoro_staff.commission_policy_versions ORDER BY version DESC LIMIT 20) v
 LEFT JOIN public.staff_local_identities i ON i.id=v.staff_id;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('currency','XAF','mode','LOCAL_PLANNING','paymentEnabled',false,
   'payoutEnabled',false,'history',history);
END
$policy$;
ALTER FUNCTION kodoro_staff.commission_policy(text,text,integer,integer,integer) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.commission_policy(text,text,integer,integer,integer) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_local_purchase_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.commission_policy(text,text,integer,integer,integer) TO kodoro_app;
COMMIT;
