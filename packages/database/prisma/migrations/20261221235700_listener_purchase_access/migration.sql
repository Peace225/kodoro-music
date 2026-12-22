BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

CREATE TABLE public.listener_purchase_access (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  "userId" uuid NOT NULL,
  "productId" uuid NOT NULL,
  title varchar(250) NOT NULL CHECK (pg_catalog.btrim(title) <> '' AND title !~ '[[:cntrl:]]'),
  "releaseType" public."ReleaseType" NOT NULL,
  "acquiredAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" timestamptz(3),
  CONSTRAINT "listener_purchase_access_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES public.users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "listener_purchase_access_productId_fkey" FOREIGN KEY ("productId")
    REFERENCES public.music_products(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CHECK ("revokedAt" IS NULL OR "revokedAt" >= "acquiredAt")
);
CREATE UNIQUE INDEX listener_purchase_access_active_uq ON public.listener_purchase_access("userId","productId")
  WHERE "revokedAt" IS NULL;
CREATE INDEX listener_purchase_access_user_page_idx ON public.listener_purchase_access("userId","acquiredAt" DESC,id DESC);
CREATE INDEX "listener_purchase_access_productId_idx" ON public.listener_purchase_access("productId");

REVOKE ALL ON public.listener_purchase_access FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT SELECT ON public.listener_purchase_access TO kodoro_registration_owner;

CREATE FUNCTION kodoro_auth.listener_purchases(p_session_hash text,p_before uuid)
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
    SELECT a.id,a.title,a."releaseType",a."acquiredAt"
    FROM public.listener_purchase_access a
    WHERE a."userId"=v_user AND a."revokedAt" IS NULL
      AND (p_before IS NULL OR (a."acquiredAt",a.id)<(v_before,p_before))
    ORDER BY a."acquiredAt" DESC,a.id DESC
    LIMIT 31
  ), numbered AS (
    SELECT *,pg_catalog.row_number() OVER (ORDER BY "acquiredAt" DESC,id DESC) AS n FROM page
  )
  SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'id', id, 'title',title, 'releaseType',"releaseType",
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
