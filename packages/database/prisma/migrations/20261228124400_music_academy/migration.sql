BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $$ BEGIN IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local Academy only'; END IF; END $$;

CREATE TABLE public.academy_courses (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 version uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
 title varchar(120) NOT NULL CHECK(char_length(title) BETWEEN 2 AND 120 AND title !~ '^[[:space:]]|[[:space:]]$|[[:cntrl:]]'),
 summary varchar(800) NOT NULL CHECK(char_length(summary) BETWEEN 2 AND 800 AND summary !~ '[[:cntrl:]]'),
 category varchar(16) NOT NULL CHECK(category IN ('PRODUCTION','MARKETING','BUSINESS','VOICE','RIGHTS','OTHER')),
 level varchar(16) NOT NULL CHECK(level IN ('BEGINNER','INTERMEDIATE','ADVANCED')),
 lessons jsonb NOT NULL CHECK(jsonb_typeof(lessons)='array' AND jsonb_array_length(lessons) BETWEEN 1 AND 8 AND pg_column_size(lessons)<=65536),
 status varchar(12) NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PUBLISHED','ARCHIVED')),
 "createdBy" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT,
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "publishedAt" timestamptz(3),
 CHECK((status='DRAFT' AND "publishedAt" IS NULL) OR (status IN ('PUBLISHED','ARCHIVED') AND "publishedAt" IS NOT NULL))
);
CREATE INDEX "academy_courses_status_updatedAt_idx" ON public.academy_courses(status,"updatedAt");
CREATE TABLE public.academy_enrollments (
 "courseId" uuid NOT NULL REFERENCES public.academy_courses(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "userId" uuid NOT NULL REFERENCES public.listener_profiles("userId") ON DELETE CASCADE ON UPDATE CASCADE,
 "completedCount" integer NOT NULL DEFAULT 0 CHECK("completedCount" BETWEEN 0 AND 8),
 "enrolledAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY("courseId","userId")
);
CREATE INDEX "academy_enrollments_userId_updatedAt_idx" ON public.academy_enrollments("userId","updatedAt");
REVOKE ALL ON public.academy_courses,public.academy_enrollments FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_staff_owner;
GRANT SELECT(id,title,summary,category,level,lessons,status,"updatedAt") ON public.academy_courses TO kodoro_registration_owner;
GRANT SELECT,INSERT("courseId","userId"),UPDATE("completedCount","updatedAt") ON public.academy_enrollments TO kodoro_registration_owner;
GRANT SELECT,INSERT(title,summary,category,level,lessons,"createdBy"),UPDATE(title,summary,category,level,lessons,status,version,"updatedAt","publishedAt"),DELETE ON public.academy_courses TO kodoro_staff_owner;
GRANT SELECT("courseId","completedCount") ON public.academy_enrollments TO kodoro_staff_owner;

CREATE FUNCTION kodoro_staff.academy_valid_fields(p jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE lesson jsonb;
BEGIN
 IF jsonb_typeof(p->'title') IS DISTINCT FROM 'string' OR char_length(p->>'title') NOT BETWEEN 2 AND 120 OR p->>'title'~'^[[:space:]]|[[:space:]]$|[[:cntrl:]]'
 OR jsonb_typeof(p->'summary') IS DISTINCT FROM 'string' OR char_length(p->>'summary') NOT BETWEEN 2 AND 800 OR p->>'summary'~'[[:cntrl:]]'
 OR coalesce(p->>'category','') NOT IN ('PRODUCTION','MARKETING','BUSINESS','VOICE','RIGHTS','OTHER')
 OR coalesce(p->>'level','') NOT IN ('BEGINNER','INTERMEDIATE','ADVANCED')
 OR jsonb_typeof(p->'lessons') IS DISTINCT FROM 'array' OR jsonb_array_length(p->'lessons') NOT BETWEEN 1 AND 8 THEN RETURN false; END IF;
 FOR lesson IN SELECT value FROM jsonb_array_elements(p->'lessons') LOOP
  IF jsonb_typeof(lesson) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(lesson))<>2
   OR jsonb_typeof(lesson->'title') IS DISTINCT FROM 'string' OR char_length(lesson->>'title') NOT BETWEEN 2 AND 120 OR lesson->>'title'~'^[[:space:]]|[[:space:]]$|[[:cntrl:]]'
   OR jsonb_typeof(lesson->'content') IS DISTINCT FROM 'string' OR char_length(btrim(lesson->>'content')) NOT BETWEEN 10 AND 2500 OR regexp_replace(lesson->>'content',E'[\n\r\t]','','g')~'[[:cntrl:]]'
  THEN RETURN false; END IF;
 END LOOP;
 RETURN true;
END $$;
ALTER FUNCTION kodoro_staff.academy_valid_fields(jsonb) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.academy_valid_fields(jsonb) FROM PUBLIC,kodoro_app,kodoro_registration_owner;

CREATE FUNCTION kodoro_staff.academy_manage(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor uuid; act text; cid uuid; ver uuid; changed uuid; result jsonb;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 actor:=kodoro_staff.read_session(p_hash);
 IF actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.staff_local_identities WHERE id=actor AND enabled AND role='SUPER_ADMIN') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 act:=p_input->>'action';
 IF act='LIST' AND (SELECT count(*) FROM jsonb_object_keys(p_input))=1 THEN NULL;
 ELSIF act='CREATE' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>6 OR NOT p_input ?& ARRAY['action','title','summary','category','level','lessons']
   OR NOT kodoro_staff.academy_valid_fields(p_input) THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('kodoro:academy-create',0));
  IF kodoro_staff.read_session(p_hash) IS DISTINCT FROM actor THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
  IF (SELECT count(*) FROM public.academy_courses)>=50 THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  INSERT INTO public.academy_courses(title,summary,category,level,lessons,"createdBy") VALUES(p_input->>'title',p_input->>'summary',p_input->>'category',p_input->>'level',p_input->'lessons',actor) RETURNING id INTO changed;
 ELSIF act IN ('UPDATE','PUBLISH','ARCHIVE','DISCARD') THEN
  IF coalesce(p_input->>'courseId','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' OR coalesce(p_input->>'version','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  cid:=(p_input->>'courseId')::uuid;ver:=(p_input->>'version')::uuid;
  PERFORM pg_advisory_xact_lock(hashtextextended('kodoro:academy-course:'||cid::text,0));
  IF kodoro_staff.read_session(p_hash) IS DISTINCT FROM actor THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
  IF act='UPDATE' THEN
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>8 OR NOT p_input ?& ARRAY['action','courseId','version','title','summary','category','level','lessons'] OR NOT kodoro_staff.academy_valid_fields(p_input) THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   UPDATE public.academy_courses SET title=p_input->>'title',summary=p_input->>'summary',category=p_input->>'category',level=p_input->>'level',lessons=p_input->'lessons',version=gen_random_uuid(),"updatedAt"=clock_timestamp() WHERE id=cid AND version=ver AND status='DRAFT' RETURNING id INTO changed;
  ELSIF act='PUBLISH' THEN
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>5 OR p_input->'confirm' IS DISTINCT FROM 'true'::jsonb OR p_input->'rightsAttested' IS DISTINCT FROM 'true'::jsonb THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   UPDATE public.academy_courses SET status='PUBLISHED',version=gen_random_uuid(),"updatedAt"=clock_timestamp(),"publishedAt"=clock_timestamp() WHERE id=cid AND version=ver AND status='DRAFT' RETURNING id INTO changed;
  ELSIF act='ARCHIVE' THEN
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>4 OR p_input->'confirm' IS DISTINCT FROM 'true'::jsonb THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   UPDATE public.academy_courses SET status='ARCHIVED',version=gen_random_uuid(),"updatedAt"=clock_timestamp() WHERE id=cid AND version=ver AND status='PUBLISHED' RETURNING id INTO changed;
  ELSE
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>4 OR p_input->'confirm' IS DISTINCT FROM 'true'::jsonb THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   DELETE FROM public.academy_courses WHERE id=cid AND version=ver AND status='DRAFT' RETURNING id INTO changed;
  END IF;
  IF changed IS NULL THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
 ELSE RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'version',c.version,'title',c.title,'summary',c.summary,'category',c.category,'level',c.level,'status',c.status,'lessons',c.lessons,
  'enrolled',(SELECT count(*)::text FROM public.academy_enrollments e WHERE e."courseId"=c.id),'completed',(SELECT count(*)::text FROM public.academy_enrollments e WHERE e."courseId"=c.id AND e."completedCount"=jsonb_array_length(c.lessons))) ORDER BY c."updatedAt" DESC,c.id),'[]'::jsonb)
 INTO result FROM public.academy_courses c;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('courses',result,'changedId',changed,'paymentEnabled',false,'certificationEnabled',false);
END $$;
ALTER FUNCTION kodoro_staff.academy_manage(text,jsonb) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.academy_manage(text,jsonb) FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.academy_manage(text,jsonb) TO kodoro_app;

CREATE FUNCTION kodoro_auth.academy_public(p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS DISTINCT FROM '{"action":"CATALOG"}'::jsonb THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'summary',c.summary,'category',c.category,'level',c.level,'lessonCount',jsonb_array_length(c.lessons)) ORDER BY c."updatedAt" DESC,c.id),'[]'::jsonb)
 INTO result FROM public.academy_courses c WHERE c.status='PUBLISHED';
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('courses',result,'free',true,'paymentEnabled',false,'certificationEnabled',false);
END $$;
ALTER FUNCTION kodoro_auth.academy_public(jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.academy_public(jsonb) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.academy_public(jsonb) TO kodoro_app;

CREATE FUNCTION kodoro_auth.academy_learner(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE u uuid; act text; cid uuid; course_state text; n integer; done integer; lesson_index integer; result jsonb; detail jsonb:=NULL;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 u:=kodoro_auth.lock_listener_account(p_hash);
 IF u IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 act:=p_input->>'action';
 IF act='READ' AND (SELECT count(*) FROM jsonb_object_keys(p_input))=1 THEN NULL;
 ELSIF act IN ('ENROLL','DETAIL','COMPLETE') THEN
  IF coalesce(p_input->>'courseId','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  cid:=(p_input->>'courseId')::uuid;
  PERFORM pg_advisory_xact_lock(hashtextextended('kodoro:academy-course:'||cid::text,0));
  SELECT c.status,jsonb_array_length(c.lessons) INTO course_state,n FROM public.academy_courses c WHERE c.id=cid;
  IF NOT FOUND OR course_state='DRAFT' THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
  SELECT e."completedCount" INTO done FROM public.academy_enrollments e WHERE e."courseId"=cid AND e."userId"=u;
  IF act='ENROLL' THEN
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>3 OR p_input->'confirm' IS DISTINCT FROM 'true'::jsonb THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   IF done IS NULL THEN
    IF course_state<>'PUBLISHED' THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
    IF (SELECT count(*) FROM public.academy_enrollments WHERE "userId"=u)>=50 THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
    INSERT INTO public.academy_enrollments("courseId","userId") VALUES(cid,u) ON CONFLICT DO NOTHING;
   END IF;
  ELSIF act='DETAIL' THEN
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>2 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   IF done IS NULL THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
  ELSE
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>4 OR p_input->'confirm' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(p_input->'lessonNumber') IS DISTINCT FROM 'number' OR coalesce(p_input->>'lessonNumber','')!~'^[1-8]$' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   IF done IS NULL THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
   lesson_index:=(p_input->>'lessonNumber')::integer;
   IF lesson_index>n OR lesson_index>done+1 THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   IF lesson_index=done+1 THEN UPDATE public.academy_enrollments SET "completedCount"=lesson_index,"updatedAt"=clock_timestamp() WHERE "courseId"=cid AND "userId"=u; END IF;
  END IF;
  SELECT jsonb_build_object('id',c.id,'title',c.title,'summary',c.summary,'category',c.category,'level',c.level,'status',c.status,'lessonCount',jsonb_array_length(c.lessons),'lessons',c.lessons,'completedCount',e."completedCount")
  INTO detail FROM public.academy_courses c JOIN public.academy_enrollments e ON e."courseId"=c.id WHERE c.id=cid AND e."userId"=u;
 ELSE RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'summary',c.summary,'category',c.category,'level',c.level,'status',c.status,'lessonCount',jsonb_array_length(c.lessons),'completedCount',e."completedCount") ORDER BY e."updatedAt" DESC,c.id),'[]'::jsonb)
 INTO result FROM public.academy_enrollments e JOIN public.academy_courses c ON c.id=e."courseId" WHERE e."userId"=u;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('courses',result,'detail',detail,'free',true,'paymentEnabled',false,'certificationEnabled',false);
END $$;
ALTER FUNCTION kodoro_auth.academy_learner(text,jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.academy_learner(text,jsonb) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.academy_learner(text,jsonb) TO kodoro_app;
COMMIT;
