-- 0024_body_composition.sql
-- Body scans (like the BasicFit scale): body fat %, muscle mass and body water on a weigh-in, all optional.
-- When the next scan is due: every N days (default 14), moved to the next gym day, or a date the person picks.
-- Needs 0003 and 0001 (profiles). Safe to run again.

ALTER TABLE public.body_weight_logs ADD COLUMN IF NOT EXISTS body_fat_pct numeric;
ALTER TABLE public.body_weight_logs ADD COLUMN IF NOT EXISTS muscle_kg numeric;
ALTER TABLE public.body_weight_logs ADD COLUMN IF NOT EXISTS water_pct numeric;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS next_measure_on date;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS measure_every_days integer NOT NULL DEFAULT 14;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'body_weight_logs_body_fat_check') THEN
    ALTER TABLE public.body_weight_logs ADD CONSTRAINT body_weight_logs_body_fat_check
      CHECK (body_fat_pct IS NULL OR body_fat_pct BETWEEN 2 AND 70);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'body_weight_logs_muscle_check') THEN
    ALTER TABLE public.body_weight_logs ADD CONSTRAINT body_weight_logs_muscle_check
      CHECK (muscle_kg IS NULL OR (muscle_kg BETWEEN 5 AND 150 AND muscle_kg < weight_kg));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'body_weight_logs_water_check') THEN
    ALTER TABLE public.body_weight_logs ADD CONSTRAINT body_weight_logs_water_check
      CHECK (water_pct IS NULL OR water_pct BETWEEN 20 AND 80);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_measure_every_check') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_measure_every_check
      CHECK (measure_every_days BETWEEN 7 AND 90);
  END IF;
END $$;
