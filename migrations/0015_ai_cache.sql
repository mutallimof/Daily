-- 0015_ai_cache.sql
-- A small per-person cache of AI answers (for example the guess for one receipt line), so the same question does not
-- use the free quota twice. Safe to run again. Rows are private to their owner.

CREATE TABLE IF NOT EXISTS public.ai_cache (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  key text NOT NULL,
  value jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key),
  CONSTRAINT ai_cache_key_check CHECK (char_length(key) BETWEEN 1 AND 300)
);

CREATE INDEX IF NOT EXISTS ai_cache_created_idx ON public.ai_cache (created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_cache TO authenticated;
GRANT ALL ON public.ai_cache TO service_role;

ALTER TABLE public.ai_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own ai_cache" ON public.ai_cache;
CREATE POLICY "own ai_cache" ON public.ai_cache
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
