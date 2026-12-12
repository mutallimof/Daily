-- 0017_recipe_photos.sql
-- A photo for each recipe, found once by the server (Unsplash) and stored here as a link. Safe to run again.
-- image_url: NULL = not looked up yet, '' = looked up, nothing found. image_credit / image_link: the photographer and the Unsplash page.

ALTER TABLE public.recipes ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE public.recipes ADD COLUMN IF NOT EXISTS image_credit text;
ALTER TABLE public.recipes ADD COLUMN IF NOT EXISTS image_link text;
