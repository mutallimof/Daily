-- 0016_meal_plan.sql
-- The meal calendar: what you plan to eat on which day (breakfast, lunch or dinner). One meal per day and slot.
-- Safe to run again. Rows are private to their owner. A deleted recipe leaves its planned meals in place (the title stays).

CREATE TABLE IF NOT EXISTS public.meal_plan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL,
  slot text NOT NULL,
  recipe_id uuid REFERENCES public.recipes(id) ON DELETE SET NULL,
  title text NOT NULL,
  people numeric NOT NULL DEFAULT 1,
  kcal numeric,
  protein_g numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT meal_plan_slot_check CHECK (slot IN ('breakfast', 'lunch', 'dinner')),
  CONSTRAINT meal_plan_title_check CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  CONSTRAINT meal_plan_people_check CHECK (people > 0 AND people <= 50),
  CONSTRAINT meal_plan_one_per_slot UNIQUE (user_id, day, slot)
);

CREATE INDEX IF NOT EXISTS meal_plan_day_idx ON public.meal_plan (user_id, day);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.meal_plan TO authenticated;
GRANT ALL ON public.meal_plan TO service_role;

ALTER TABLE public.meal_plan ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own meal_plan" ON public.meal_plan;
CREATE POLICY "own meal_plan" ON public.meal_plan
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
