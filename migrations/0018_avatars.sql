-- 0018_avatars.sql
-- The avatar each person picked, one per style, so it follows them to every device. Safe to run again.
-- NULL = not picked yet (the app shows its default). The app keeps working before this is run (it then remembers the pick on this device only).

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_widgets text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_voxel text;
