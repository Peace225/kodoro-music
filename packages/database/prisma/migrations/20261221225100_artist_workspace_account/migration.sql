BEGIN;

CREATE TABLE public.artist_workspace_profiles (
  "userId" uuid PRIMARY KEY REFERENCES public.listener_profiles("userId") ON DELETE CASCADE ON UPDATE CASCADE,
  biography varchar(500) NOT NULL DEFAULT '',
  "updatedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE public.artist_release_plans (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  "userId" uuid NOT NULL REFERENCES public.listener_profiles("userId") ON DELETE CASCADE ON UPDATE CASCADE,
  title varchar(160) NOT NULL CHECK (pg_catalog.char_length(title) BETWEEN 2 AND 160),
  kind varchar(6) NOT NULL CHECK (kind IN ('SINGLE','EP','ALBUM')),
  "updatedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "artist_release_plans_id_userId_key" UNIQUE(id,"userId")
);
CREATE INDEX "artist_release_plans_userId_updatedAt_idx" ON public.artist_release_plans("userId","updatedAt" DESC);
ALTER TABLE public.artist_studio_drafts ADD CONSTRAINT "artist_studio_drafts_id_userId_key" UNIQUE(id,"userId");
CREATE TABLE public.artist_release_plan_tracks (
  "releaseId" uuid NOT NULL,
  "draftId" uuid NOT NULL,
  "userId" uuid NOT NULL,
  position integer NOT NULL CHECK(position BETWEEN 1 AND 30),
  PRIMARY KEY ("releaseId","draftId"),
  CONSTRAINT "artist_release_plan_tracks_releaseId_position_key" UNIQUE("releaseId",position),
  CONSTRAINT "artist_release_plan_tracks_releaseId_userId_fkey" FOREIGN KEY ("releaseId","userId")
    REFERENCES public.artist_release_plans(id,"userId") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "artist_release_plan_tracks_draftId_userId_fkey" FOREIGN KEY ("draftId","userId")
    REFERENCES public.artist_studio_drafts(id,"userId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "artist_release_plan_tracks_draftId_userId_idx" ON public.artist_release_plan_tracks("draftId","userId");
REVOKE ALL ON TABLE public.artist_workspace_profiles,public.artist_release_plans,public.artist_release_plan_tracks FROM PUBLIC,kodoro_app;
GRANT SELECT,INSERT,UPDATE ON TABLE public.artist_workspace_profiles TO kodoro_registration_owner;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public.artist_release_plans TO kodoro_registration_owner;
GRANT SELECT,INSERT,DELETE ON TABLE public.artist_release_plan_tracks TO kodoro_registration_owner;

CREATE FUNCTION kodoro_auth.artist_account_workspace(p_session_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $workspace$
DECLARE
  v_user uuid; v_app public.artist_access_applications%ROWTYPE;
  v_action text; v_bio text; v_title text; v_kind text;
  v_release uuid; v_tracks uuid[]; v_count integer;
  uuid_pattern constant text := '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
  SELECT a.* INTO v_app FROM public.artist_access_applications a WHERE a."userId"=v_user AND a.status='APPROVED';
  IF NOT FOUND THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
  IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR pg_column_size(p_input)>12288 THEN
    RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
  END IF;
  v_action:=p_input->>'action';
  IF v_action='PROFILE' THEN
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) AS x(key) WHERE x.key NOT IN ('action','biography'))
      OR jsonb_typeof(p_input->'biography') IS DISTINCT FROM 'string' THEN
        RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
    END IF;
    v_bio:=btrim(p_input->>'biography',E' \n\t\r');
    IF char_length(v_bio)>500 OR translate(v_bio,E'\n\t','') ~ '[[:cntrl:]]' THEN
      RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
    END IF;
    INSERT INTO public.artist_workspace_profiles AS p("userId",biography)
    VALUES(v_user,v_bio)
    ON CONFLICT("userId") DO UPDATE SET biography=EXCLUDED.biography,"updatedAt"=clock_timestamp()
      WHERE p.biography IS DISTINCT FROM EXCLUDED.biography;

  ELSIF v_action='SAVE_RELEASE' THEN
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) AS x(key) WHERE x.key NOT IN ('action','id','title','kind','trackIds'))
       OR jsonb_typeof(p_input->'title') IS DISTINCT FROM 'string'
       OR jsonb_typeof(p_input->'trackIds') IS DISTINCT FROM 'array'
       OR (p_input ? 'id' AND ((p_input->>'id') IS NULL OR (p_input->>'id') !~* uuid_pattern))
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    v_title:=btrim(p_input->>'title',E' \n\t\r');
    v_kind:=p_input->>'kind';
    v_count:=jsonb_array_length(p_input->'trackIds');
    IF v_kind IS NULL OR v_kind NOT IN ('SINGLE','EP','ALBUM') OR v_count>30
       OR (v_kind='SINGLE' AND v_count>1) OR (v_kind='EP' AND v_count>6)
       OR char_length(v_title) NOT BETWEEN 2 AND 160 OR v_title ~ '[[:cntrl:]]'
       OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_input->'trackIds') AS x(value)
                    WHERE jsonb_typeof(x.value)<>'string' OR (x.value #>> '{}') !~* uuid_pattern)
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    SELECT coalesce(array_agg(x.id::uuid ORDER BY x.ord),ARRAY[]::uuid[])
      INTO v_tracks FROM jsonb_array_elements_text(p_input->'trackIds') WITH ORDINALITY AS x(id,ord);
    IF (SELECT count(DISTINCT x.id) FROM unnest(v_tracks) AS x(id))<>v_count
       OR (SELECT count(*) FROM public.artist_studio_drafts d WHERE d."userId"=v_user AND d.id=ANY(v_tracks))<>v_count
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    v_release:=(p_input->>'id')::uuid;
    IF v_release IS NULL THEN
      IF (SELECT count(*) FROM public.artist_release_plans p WHERE p."userId"=v_user)>=30 THEN
        RETURN QUERY SELECT 'LIMIT'::text,NULL::jsonb; RETURN;
      END IF;
      INSERT INTO public.artist_release_plans("userId",title,kind) VALUES(v_user,v_title,v_kind) RETURNING id INTO v_release;
    ELSE
      UPDATE public.artist_release_plans p SET title=v_title,kind=v_kind,"updatedAt"=clock_timestamp()
       WHERE p.id=v_release AND p."userId"=v_user;
      IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
    END IF;
    DELETE FROM public.artist_release_plan_tracks t WHERE t."releaseId"=v_release AND t."userId"=v_user;
    INSERT INTO public.artist_release_plan_tracks("releaseId","draftId","userId",position)
      SELECT v_release,x.id,v_user,x.ord::integer FROM unnest(v_tracks) WITH ORDINALITY AS x(id,ord);

  ELSIF v_action='REMOVE_RELEASE' THEN
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) AS x(key) WHERE x.key NOT IN ('action','id'))
      OR (p_input->>'id') IS NULL OR (p_input->>'id') !~* uuid_pattern
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    DELETE FROM public.artist_release_plans p WHERE p.id=(p_input->>'id')::uuid AND p."userId"=v_user;
    IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;

  ELSIF v_action IS DISTINCT FROM 'READ' OR p_input <> '{"action":"READ"}'::jsonb THEN
    RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
  END IF;

  RETURN QUERY SELECT 'OK'::text,jsonb_build_object(
    'stageName',v_app."stageName",'countryCode',v_app."countryCode",
    'biography',coalesce((SELECT p.biography FROM public.artist_workspace_profiles p WHERE p."userId"=v_user),''),
    'drafts',coalesce((SELECT jsonb_agg(jsonb_build_object('id',d.id,'title',d.title) ORDER BY d."createdAt" DESC,d.id)
      FROM public.artist_studio_drafts d WHERE d."userId"=v_user),'[]'::jsonb),
    'releases',coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'kind',p.kind,'trackIds',
      coalesce((SELECT jsonb_agg(t."draftId" ORDER BY t.position)
        FROM public.artist_release_plan_tracks t WHERE t."releaseId"=p.id AND t."userId"=v_user),'[]'::jsonb))
      ORDER BY p."updatedAt" DESC,p.id) FROM public.artist_release_plans p WHERE p."userId"=v_user),'[]'::jsonb)
  );
END
$workspace$;
ALTER FUNCTION kodoro_auth.artist_account_workspace(text,jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_account_workspace(text,jsonb) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_account_workspace(text,jsonb) TO kodoro_app;
COMMIT;
