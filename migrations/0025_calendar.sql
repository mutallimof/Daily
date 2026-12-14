-- 0025_calendar.sql
-- One calendar for everything. Workouts (planned and done), meals (planned and eaten) and body scans already live in
-- their own tables; this adds the rest: your own entries (work, meetings, study, university, friends, reservations,
-- flights, rides, notes, other) with an optional time, a repeat and a note. An entry is private unless you share it
-- with your kitchen (household). Planned meals get a cook: who in the kitchen makes it.
-- Needs 0001-0024. Safe to run again.

CREATE TABLE IF NOT EXISTS public.calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  household_id uuid REFERENCES public.households(id) ON DELETE SET NULL DEFAULT public.my_household(),
  category text NOT NULL,
  title text NOT NULL,
  date date NOT NULL,
  start_time time,
  end_time time,
  repeat text NOT NULL DEFAULT 'none',
  repeat_until date,
  note text,
  shared boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT calendar_events_category_check CHECK (category IN
    ('work', 'meeting', 'study', 'university', 'friends', 'reservation', 'flight', 'ride', 'note', 'other')),
  CONSTRAINT calendar_events_title_check CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  CONSTRAINT calendar_events_note_check CHECK (note IS NULL OR char_length(note) <= 1000),
  CONSTRAINT calendar_events_repeat_check CHECK (repeat IN ('none', 'weekdays', 'weekly')),
  CONSTRAINT calendar_events_times_check CHECK (end_time IS NULL OR (start_time IS NOT NULL AND end_time > start_time)),
  CONSTRAINT calendar_events_until_check CHECK (repeat_until IS NULL OR repeat_until >= date)
);

CREATE INDEX IF NOT EXISTS calendar_events_user_idx ON public.calendar_events (user_id, date);
CREATE INDEX IF NOT EXISTS calendar_events_household_idx ON public.calendar_events (household_id) WHERE shared;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.calendar_events TO authenticated;
GRANT ALL ON public.calendar_events TO service_role;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

-- Read: your own, and entries your kitchen shared. Write: only your own.
DROP POLICY IF EXISTS "read calendar_events" ON public.calendar_events;
CREATE POLICY "read calendar_events" ON public.calendar_events FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR (shared AND household_id IS NOT NULL AND public.in_household(household_id)));
DROP POLICY IF EXISTS "insert calendar_events" ON public.calendar_events;
CREATE POLICY "insert calendar_events" ON public.calendar_events FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND (household_id IS NULL OR public.in_household(household_id)));
DROP POLICY IF EXISTS "update calendar_events" ON public.calendar_events;
CREATE POLICY "update calendar_events" ON public.calendar_events FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND (household_id IS NULL OR public.in_household(household_id)));
DROP POLICY IF EXISTS "delete calendar_events" ON public.calendar_events;
CREATE POLICY "delete calendar_events" ON public.calendar_events FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Who cooks a planned meal: a member of the kitchen, or nobody picked yet.
ALTER TABLE public.meal_plan ADD COLUMN IF NOT EXISTS cook_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.meal_plan_cook_in_kitchen() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.cook_user_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.household_members WHERE user_id = NEW.cook_user_id AND household_id = NEW.household_id
  ) THEN
    RAISE EXCEPTION 'The cook must be in your kitchen';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS meal_plan_cook_in_kitchen ON public.meal_plan;
CREATE TRIGGER meal_plan_cook_in_kitchen BEFORE INSERT OR UPDATE OF cook_user_id, household_id ON public.meal_plan
  FOR EACH ROW EXECUTE FUNCTION public.meal_plan_cook_in_kitchen();
