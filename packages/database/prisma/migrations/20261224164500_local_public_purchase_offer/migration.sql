BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $local$ BEGIN IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local simulated purchase only'; END IF; END $local$;
-- Only offer availability and nominal price are exposed; no private purchase identifiers or actor details.
CREATE FUNCTION kodoro_staff.public_simulated_offer(p_release uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $quote$
 SELECT CASE WHEN current_database()='kodoro_music_dev' AND p_release IS NOT NULL THEN
   jsonb_build_object('releaseId',p_release,'available',q.amount IS NOT NULL,'amount',q.amount,
     'currency','XAF','chargedAmount',0,'simulation',true)
 ELSE NULL::jsonb END
 FROM (SELECT CASE WHEN current_database()='kodoro_music_dev' THEN
   (SELECT x.amount FROM kodoro_staff.local_purchase_quote(p_release) x) END AS amount) q
$quote$;
ALTER FUNCTION kodoro_staff.public_simulated_offer(uuid) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.public_simulated_offer(uuid) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_local_purchase_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.public_simulated_offer(uuid) TO kodoro_app;
COMMIT;
