-- 0020_ai_limits_and_demo.sql
-- 1) A daily cap on AI calls per person, so a few busy (or abusive) accounts cannot use up the AI key's quota or
--    run up a bill. The server asks use_ai() before every AI call; the count lives in ai_usage (one row per person,
--    day and kind) and people can read but never change their own counts.
-- 2) Clean-up for "Try demo" visitors (anonymous Supabase users): their data and accounts are removed after 3 days.
--    Scheduled with pg_cron when it is available (Database > Extensions > pg_cron); otherwise run
--    select public.cleanup_demo_users(); by hand now and then.
-- Safe to run again.

CREATE TABLE IF NOT EXISTS public.ai_usage (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT current_date,
  kind text NOT NULL,
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day, kind)
);

GRANT SELECT ON public.ai_usage TO authenticated;
GRANT ALL ON public.ai_usage TO service_role;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own ai_usage read" ON public.ai_usage;
CREATE POLICY "own ai_usage read" ON public.ai_usage FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Daily limits per kind. Demo (anonymous) visitors get a small shared allowance per kind.
CREATE OR REPLACE FUNCTION public.ai_daily_limit(p_kind text, p_anonymous boolean) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN p_anonymous THEN CASE p_kind WHEN 'plan' THEN 1 ELSE 5 END
    ELSE CASE p_kind
      WHEN 'gym_chat' THEN 60
      WHEN 'cook_chat' THEN 60
      WHEN 'plan' THEN 5
      WHEN 'receipt' THEN 40
      ELSE 30
    END
  END
$$;

-- Counts one call and says whether it is allowed (false once today's limit is reached).
CREATE OR REPLACE FUNCTION public.use_ai(p_kind text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  anon boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
  n integer;
BEGIN
  IF uid IS NULL THEN RETURN false; END IF;
  IF p_kind IS NULL OR char_length(p_kind) > 40 THEN RETURN false; END IF;
  INSERT INTO public.ai_usage (user_id, day, kind, count) VALUES (uid, current_date, p_kind, 1)
  ON CONFLICT (user_id, day, kind) DO UPDATE SET count = ai_usage.count + 1
  RETURNING count INTO n;
  RETURN n <= public.ai_daily_limit(p_kind, anon);
END $$;
REVOKE ALL ON FUNCTION public.use_ai(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.use_ai(text) TO authenticated;

-- Removes demo visitors older than the given age, with everything they made.
CREATE OR REPLACE FUNCTION public.cleanup_demo_users(p_older_than interval DEFAULT interval '3 days') RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
DECLARE
  ids uuid[];
  t record;
BEGIN
  SELECT coalesce(array_agg(id), '{}') INTO ids FROM auth.users WHERE is_anonymous AND created_at < now() - p_older_than;
  IF cardinality(ids) = 0 THEN RETURN 0; END IF;
  FOR t IN
    SELECT c.table_name FROM information_schema.columns c
    JOIN information_schema.tables tb ON tb.table_schema = c.table_schema AND tb.table_name = c.table_name AND tb.table_type = 'BASE TABLE'
    WHERE c.table_schema = 'public' AND c.column_name = 'user_id'
  LOOP
    EXECUTE format('DELETE FROM public.%I WHERE user_id = ANY($1)', t.table_name) USING ids;
  END LOOP;
  DELETE FROM public.profiles WHERE id = ANY(ids);
  DELETE FROM auth.users WHERE id = ANY(ids);
  RETURN cardinality(ids);
END $$;
REVOKE ALL ON FUNCTION public.cleanup_demo_users(interval) FROM PUBLIC, authenticated, anon;

-- Every night at 03:17 UTC, if pg_cron is turned on.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'daily-cleanup-demo-users';
    PERFORM cron.schedule('daily-cleanup-demo-users', '17 3 * * *', 'select public.cleanup_demo_users()');
  END IF;
END $$;
