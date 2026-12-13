-- 0019_pet_and_waste.sql
-- Your birthday (month and day are what the app uses: the pet wears a party hat) and the waste log: one row each
-- time something leaves the pantry, "used" or "wasted" (removed after its date). Safe to run again. Rows are private.
-- The app keeps working before this is run (birthday stays on the device, the waste card stays empty).

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS birthday date;

CREATE TABLE IF NOT EXISTS public.pantry_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL,
  quantity numeric,
  unit text,
  at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pantry_log_kind_check CHECK (kind IN ('used', 'wasted')),
  CONSTRAINT pantry_log_name_check CHECK (char_length(btrim(name)) BETWEEN 1 AND 200)
);

CREATE INDEX IF NOT EXISTS pantry_log_at_idx ON public.pantry_log (user_id, at);

GRANT SELECT, INSERT, DELETE ON public.pantry_log TO authenticated;
GRANT ALL ON public.pantry_log TO service_role;

ALTER TABLE public.pantry_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own pantry_log" ON public.pantry_log;
CREATE POLICY "own pantry_log" ON public.pantry_log
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
