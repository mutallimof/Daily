-- 0023_food_log.sql
-- The food log: what one person ate, besides the meals they cooked (cooked_log). Three ways in: a portion of a
-- recipe (no pantry change), a restaurant or takeout meal (name and kcal), or a scanned product (grams of it).
-- "Ate it" on a planned meal is logged here too, with the plan row it came from.
-- Daily targets (kcal, protein, carbs, fat) are kept on the profile.
-- Private to each person, also inside a shared kitchen. Needs 0001-0022. Safe to run again.

CREATE TABLE IF NOT EXISTS public.food_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  eaten_at timestamptz NOT NULL DEFAULT now(),
  slot text NOT NULL,
  source text NOT NULL,
  title text NOT NULL,
  recipe_id uuid REFERENCES public.recipes(id) ON DELETE SET NULL,
  plan_id uuid REFERENCES public.meal_plan(id) ON DELETE SET NULL,
  barcode text,
  grams numeric,
  portions numeric,
  kcal numeric NOT NULL,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT food_log_slot_check CHECK (slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
  CONSTRAINT food_log_source_check CHECK (source IN ('recipe', 'restaurant', 'barcode', 'plan')),
  CONSTRAINT food_log_title_check CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  CONSTRAINT food_log_barcode_check CHECK (barcode IS NULL OR barcode ~ '^[0-9]{8,14}$'),
  CONSTRAINT food_log_grams_check CHECK (grams IS NULL OR (grams > 0 AND grams <= 5000)),
  CONSTRAINT food_log_portions_check CHECK (portions IS NULL OR (portions > 0 AND portions <= 50)),
  CONSTRAINT food_log_kcal_check CHECK (kcal >= 0 AND kcal <= 10000),
  CONSTRAINT food_log_protein_check CHECK (protein_g IS NULL OR (protein_g >= 0 AND protein_g <= 1000)),
  CONSTRAINT food_log_carbs_check CHECK (carbs_g IS NULL OR (carbs_g >= 0 AND carbs_g <= 1000)),
  CONSTRAINT food_log_fat_check CHECK (fat_g IS NULL OR (fat_g >= 0 AND fat_g <= 1000))
);

CREATE INDEX IF NOT EXISTS food_log_user_idx ON public.food_log (user_id, eaten_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.food_log TO authenticated;
GRANT ALL ON public.food_log TO service_role;

ALTER TABLE public.food_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own food_log" ON public.food_log;
CREATE POLICY "own food_log" ON public.food_log
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Daily targets. Empty means "not set": the app suggests numbers from weight and goals.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS kcal_target integer;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS protein_target_g integer;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS carbs_target_g integer;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS fat_target_g integer;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_kcal_target_check') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_kcal_target_check
      CHECK (kcal_target IS NULL OR kcal_target BETWEEN 800 AND 6000);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_macro_targets_check') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_macro_targets_check CHECK (
      (protein_target_g IS NULL OR protein_target_g BETWEEN 0 AND 500)
      AND (carbs_target_g IS NULL OR carbs_target_g BETWEEN 0 AND 1000)
      AND (fat_target_g IS NULL OR fat_target_g BETWEEN 0 AND 400));
  END IF;
END $$;
