-- 0022_households_friends_progress.sql
-- 1) Households: a shared kitchen. Everyone starts in a household of their own; with an invite code a second person
--    (or more) joins. Pantry, places, categories, kitchen layout, recipes, nutrition, shopping list, meal plan, cooked
--    meals and the waste log then belong to the household and every member sees and edits them. Training, weight,
--    profile, chats and AI settings stay personal.
-- 2) Nicknames (@name, unique) and friends: send a request by exact nickname. Friends see each other's nickname,
--    avatar, level and streak, nothing else.
-- 3) One reward system: XP, level and streak are worked out here, the same for both styles and for friends.
-- Needs 0001-0021. Safe to run again.

-- ---------------------------------------------------------------- households
CREATE TABLE IF NOT EXISTS public.households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'Our kitchen' CHECK (char_length(name) BETWEEN 1 AND 40),
  invite_code text NOT NULL UNIQUE DEFAULT upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.household_members (
  user_id uuid PRIMARY KEY,
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS household_members_household_idx ON public.household_members (household_id);

GRANT SELECT ON public.households, public.household_members TO authenticated;
GRANT ALL ON public.households, public.household_members TO service_role;
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;

-- Is the signed-in person a member of this household? (SECURITY DEFINER, so policies can ask without recursion.)
CREATE OR REPLACE FUNCTION public.in_household(p_household uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.household_members WHERE household_id = p_household AND user_id = auth.uid())
$$;
REVOKE ALL ON FUNCTION public.in_household(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.in_household(uuid) TO authenticated;

DROP POLICY IF EXISTS "members read household" ON public.households;
CREATE POLICY "members read household" ON public.households FOR SELECT TO authenticated USING (public.in_household(id));
DROP POLICY IF EXISTS "members read members" ON public.household_members;
CREATE POLICY "members read members" ON public.household_members FOR SELECT TO authenticated USING (public.in_household(household_id));

-- The signed-in person's household, made on first use.
CREATE OR REPLACE FUNCTION public.my_household() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  h uuid;
BEGIN
  IF uid IS NULL THEN RETURN NULL; END IF;
  SELECT household_id INTO h FROM public.household_members WHERE user_id = uid;
  IF h IS NOT NULL THEN RETURN h; END IF;
  INSERT INTO public.households (created_by) VALUES (uid) RETURNING id INTO h;
  INSERT INTO public.household_members (user_id, household_id, role) VALUES (uid, h, 'owner')
  ON CONFLICT (user_id) DO NOTHING;
  SELECT household_id INTO h FROM public.household_members WHERE user_id = uid;
  RETURN h;
END $$;
REVOKE ALL ON FUNCTION public.my_household() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.my_household() TO authenticated;

-- Everyone who already has a profile or kitchen data gets a household of their own.
DO $$
DECLARE
  u uuid;
  h uuid;
BEGIN
  FOR u IN
    SELECT id FROM public.profiles
    UNION SELECT user_id FROM public.pantry_items
    UNION SELECT user_id FROM public.recipes
    UNION SELECT user_id FROM public.pantry_locations
  LOOP
    IF u IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.household_members WHERE user_id = u) THEN
      INSERT INTO public.households (created_by) VALUES (u) RETURNING id INTO h;
      INSERT INTO public.household_members (user_id, household_id, role) VALUES (u, h, 'owner');
    END IF;
  END LOOP;
END $$;

-- The kitchen tables move from "mine" to "our household".
DO $$
DECLARE
  t text;
  tables text[] := ARRAY['pantry_locations', 'pantry_items', 'product_aliases', 'pantry_categories', 'kitchen_zones',
                         'kitchen_layouts', 'recipes', 'recipe_ingredients', 'ingredient_nutrition', 'cooked_log',
                         'shopping_list', 'meal_plan', 'pantry_log'];
  u uuid;
  h uuid;
BEGIN
  FOREACH t IN ARRAY tables LOOP
    IF to_regclass('public.' || t) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE', t);
    -- owners of rows without a household yet (a user with no profile, say) get one
    FOR u IN EXECUTE format('SELECT DISTINCT user_id FROM public.%I WHERE household_id IS NULL', t) LOOP
      IF NOT EXISTS (SELECT 1 FROM public.household_members WHERE user_id = u) THEN
        INSERT INTO public.households (created_by) VALUES (u) RETURNING id INTO h;
        INSERT INTO public.household_members (user_id, household_id, role) VALUES (u, h, 'owner');
      END IF;
    END LOOP;
    EXECUTE format('UPDATE public.%I x SET household_id = m.household_id FROM public.household_members m
                    WHERE x.household_id IS NULL AND m.user_id = x.user_id', t);
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN household_id SET NOT NULL', t);
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN household_id SET DEFAULT public.my_household()', t);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (household_id)', t || '_household_idx', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'own ' || t, t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'household ' || t, t);
    IF t = 'recipe_ingredients' THEN
      EXECUTE 'CREATE POLICY "household recipe_ingredients" ON public.recipe_ingredients FOR ALL TO authenticated
               USING (public.in_household(household_id))
               WITH CHECK (public.in_household(household_id)
                           AND EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = recipe_id AND r.household_id = recipe_ingredients.household_id))';
    ELSE
      EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated
                      USING (public.in_household(household_id)) WITH CHECK (public.in_household(household_id))',
                     'household ' || t, t);
    END IF;
  END LOOP;
END $$;

-- One-per-person rules become one-per-household.
ALTER TABLE public.meal_plan DROP CONSTRAINT IF EXISTS meal_plan_one_per_slot;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'meal_plan_one_per_household_slot') THEN
    ALTER TABLE public.meal_plan ADD CONSTRAINT meal_plan_one_per_household_slot UNIQUE (household_id, day, slot);
  END IF;
END $$;

DROP INDEX IF EXISTS public.ingredient_nutrition_unique_idx;
CREATE UNIQUE INDEX IF NOT EXISTS ingredient_nutrition_household_unique_idx
  ON public.ingredient_nutrition (household_id, lower(name), basis);

DROP INDEX IF EXISTS public.product_aliases_unique;
CREATE UNIQUE INDEX IF NOT EXISTS product_aliases_household_unique
  ON public.product_aliases (household_id, COALESCE(store, ''), raw_text);

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'kitchen_layouts_pkey'
             AND pg_get_constraintdef(oid) LIKE '%(user_id)%') THEN
    ALTER TABLE public.kitchen_layouts DROP CONSTRAINT kitchen_layouts_pkey;
    -- a person with two layouts cannot happen (it was one per person), but keep the newest per household to be safe
    DELETE FROM public.kitchen_layouts a USING public.kitchen_layouts b
      WHERE a.household_id = b.household_id AND a.updated_at < b.updated_at;
    ALTER TABLE public.kitchen_layouts ADD CONSTRAINT kitchen_layouts_pkey PRIMARY KEY (household_id);
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pantry_categories_pkey'
             AND pg_get_constraintdef(oid) LIKE '%(user_id, key)%') THEN
    ALTER TABLE public.pantry_categories DROP CONSTRAINT pantry_categories_pkey;
    ALTER TABLE public.pantry_categories ADD CONSTRAINT pantry_categories_pkey PRIMARY KEY (household_id, key);
  END IF;
END $$;

-- Cooking and undo work on the household's pantry (same as 0012 and 0009, with the household check).
CREATE OR REPLACE FUNCTION public.cook_recipe(
  p_recipe_id uuid,
  p_title text,
  p_servings numeric,
  p_kcal numeric,
  p_protein_g numeric,
  p_kcal_missing integer,
  p_changes jsonb,
  p_carbs_g numeric DEFAULT NULL,
  p_fat_g numeric DEFAULT NULL,
  p_portions numeric DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  c jsonb;
  r public.pantry_items;
  v_after numeric;
  v_removed jsonb := '[]'::jsonb;
  v_log uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF jsonb_typeof(p_changes) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Changes must be a list'; END IF;
  FOR c IN SELECT * FROM jsonb_array_elements(p_changes) LOOP
    v_after := (c ->> 'after')::numeric;
    SELECT * INTO r FROM public.pantry_items WHERE id = (c ->> 'id')::uuid AND public.in_household(household_id) FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'A pantry item is no longer there'; END IF;
    IF v_after IS NULL OR v_after < 0 OR v_after > r.quantity THEN RAISE EXCEPTION 'Invalid amount for %', r.name; END IF;
    v_removed := v_removed || jsonb_build_array(jsonb_build_object('item', to_jsonb(r), 'after', v_after));
    IF v_after = 0 THEN
      DELETE FROM public.pantry_items WHERE id = r.id;
    ELSE
      UPDATE public.pantry_items SET quantity = v_after WHERE id = r.id;
    END IF;
  END LOOP;
  INSERT INTO public.cooked_log (recipe_id, title, servings, kcal, protein_g, carbs_g, fat_g, portions, kcal_missing, removed)
  VALUES (p_recipe_id, p_title, p_servings, p_kcal, p_protein_g, p_carbs_g, p_fat_g, p_portions, p_kcal_missing, v_removed)
  RETURNING id INTO v_log;
  RETURN v_log;
END $$;

CREATE OR REPLACE FUNCTION public.undo_cook(p_log_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  l public.cooked_log;
  e jsonb;
  v_back numeric;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT * INTO l FROM public.cooked_log WHERE id = p_log_id AND public.in_household(household_id) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'That meal is not in the log'; END IF;
  IF l.undone_at IS NOT NULL THEN RAISE EXCEPTION 'Already undone'; END IF;
  IF l.cooked_at < now() - interval '10 minutes' THEN RAISE EXCEPTION 'Too late to undo'; END IF;
  FOR e IN SELECT * FROM jsonb_array_elements(l.removed) LOOP
    v_back := (e -> 'item' ->> 'quantity')::numeric - (e ->> 'after')::numeric;
    UPDATE public.pantry_items SET quantity = quantity + v_back
      WHERE id = (e -> 'item' ->> 'id')::uuid AND public.in_household(household_id);
    IF NOT FOUND THEN
      INSERT INTO public.pantry_items (id, user_id, household_id, name, quantity, unit, category, location_id, added_at, expires_on, note, icon, shelf)
      SELECT s.id, s.user_id, coalesce(s.household_id, l.household_id), s.name, s.quantity, s.unit, s.category,
             CASE WHEN EXISTS (SELECT 1 FROM public.pantry_locations pl WHERE pl.id = s.location_id) THEN s.location_id END,
             s.added_at, s.expires_on, s.note, s.icon, s.shelf
      FROM jsonb_populate_record(NULL::public.pantry_items, e -> 'item') s;
    END IF;
  END LOOP;
  UPDATE public.cooked_log SET undone_at = now() WHERE id = l.id;
END $$;

-- ---------------------------------------------------------------- nicknames
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS nickname text;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_nickname_check') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_nickname_check CHECK (nickname IS NULL OR nickname ~ '^[A-Za-z0-9_.]{3,20}$');
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_nickname_unique ON public.profiles (lower(nickname)) WHERE nickname IS NOT NULL;

-- ---------------------------------------------------------------- progress (XP, level, streak)
-- XP: 50 per finished workout, 20 per meal cooked, 10 per weigh-in. Level n needs 100 * n * (n - 1) / 2 XP in total
-- (level 2 at 100, 3 at 300, 4 at 600 ...). Streak: days in a row with any of those, up to today or yesterday.
CREATE OR REPLACE FUNCTION public.progress_of(p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  w integer;
  c integer;
  b integer;
  xp integer;
  lvl integer;
  days date[];
  d date;
  streak integer := 0;
BEGIN
  SELECT count(*) INTO w FROM public.workout_logs WHERE user_id = p_user;
  SELECT count(*) INTO c FROM public.cooked_log WHERE user_id = p_user AND undone_at IS NULL;
  SELECT count(*) INTO b FROM public.body_weight_logs WHERE user_id = p_user;
  xp := w * 50 + c * 20 + b * 10;
  lvl := floor((1 + sqrt(1 + 8 * xp / 100.0)) / 2);
  days := ARRAY(
    SELECT finished_at::date FROM public.workout_logs WHERE user_id = p_user AND finished_at > now() - interval '400 days'
    UNION SELECT cooked_at::date FROM public.cooked_log WHERE user_id = p_user AND undone_at IS NULL AND cooked_at > now() - interval '400 days'
    UNION SELECT date FROM public.body_weight_logs WHERE user_id = p_user AND date > current_date - 400);
  d := CASE WHEN current_date = ANY (days) THEN current_date ELSE current_date - 1 END;
  WHILE d = ANY (days) LOOP
    streak := streak + 1;
    d := d - 1;
  END LOOP;
  RETURN jsonb_build_object(
    'xp', xp, 'level', lvl,
    'level_start', 100 * lvl * (lvl - 1) / 2, 'next_level', 100 * (lvl + 1) * lvl / 2,
    'streak', streak, 'workouts', w, 'meals', c, 'weigh_ins', b);
END $$;
REVOKE ALL ON FUNCTION public.progress_of(uuid) FROM PUBLIC, authenticated, anon;

CREATE OR REPLACE FUNCTION public.my_progress() RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN auth.uid() IS NULL THEN NULL ELSE public.progress_of(auth.uid()) END
$$;
REVOKE ALL ON FUNCTION public.my_progress() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.my_progress() TO authenticated;

-- ---------------------------------------------------------------- friends
CREATE TABLE IF NOT EXISTS public.friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  addressee uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (requester <> addressee)
);
CREATE UNIQUE INDEX IF NOT EXISTS friendships_pair_unique
  ON public.friendships (least(requester, addressee), greatest(requester, addressee));

GRANT SELECT, DELETE ON public.friendships TO authenticated;
GRANT ALL ON public.friendships TO service_role;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own friendships read" ON public.friendships;
CREATE POLICY "own friendships read" ON public.friendships FOR SELECT TO authenticated
  USING (auth.uid() IN (requester, addressee));
DROP POLICY IF EXISTS "own friendships delete" ON public.friendships;
CREATE POLICY "own friendships delete" ON public.friendships FOR DELETE TO authenticated
  USING (auth.uid() IN (requester, addressee));

-- Sends a friend request to an exact nickname; if they already asked you, it becomes a friendship.
CREATE OR REPLACE FUNCTION public.request_friend(p_nickname text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  me uuid := auth.uid();
  them uuid;
  f public.friendships;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) THEN RAISE EXCEPTION 'Create an account to add friends'; END IF;
  SELECT id INTO them FROM public.profiles WHERE lower(nickname) = lower(trim(leading '@' from trim(p_nickname)));
  IF them IS NULL THEN RAISE EXCEPTION 'Nobody has that nickname'; END IF;
  IF them = me THEN RAISE EXCEPTION 'That is you'; END IF;
  SELECT * INTO f FROM public.friendships
    WHERE least(requester, addressee) = least(me, them) AND greatest(requester, addressee) = greatest(me, them);
  IF FOUND THEN
    IF f.status = 'accepted' THEN RETURN 'friends'; END IF;
    IF f.addressee = me THEN
      UPDATE public.friendships SET status = 'accepted' WHERE id = f.id;
      RETURN 'friends';
    END IF;
    RETURN 'pending';
  END IF;
  INSERT INTO public.friendships (requester, addressee) VALUES (me, them);
  RETURN 'pending';
END $$;
REVOKE ALL ON FUNCTION public.request_friend(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_friend(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.accept_friend(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.friendships SET status = 'accepted' WHERE id = p_id AND addressee = auth.uid() AND status = 'pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'No such request'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.accept_friend(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_friend(uuid) TO authenticated;

-- Your friends and requests, with what friends may see: nickname, avatars, level and streak.
CREATE OR REPLACE FUNCTION public.friend_cards() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', f.id,
    'user_id', p.id,
    'nickname', p.nickname,
    'avatar_widgets', p.avatar_widgets,
    'avatar_voxel', p.avatar_voxel,
    'status', f.status,
    'incoming', f.addressee = auth.uid(),
    'progress', CASE WHEN f.status = 'accepted' THEN public.progress_of(p.id) END
  ) ORDER BY f.status, p.nickname), '[]'::jsonb)
  FROM public.friendships f
  JOIN public.profiles p ON p.id = CASE WHEN f.requester = auth.uid() THEN f.addressee ELSE f.requester END
  WHERE auth.uid() IN (f.requester, f.addressee)
$$;
REVOKE ALL ON FUNCTION public.friend_cards() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.friend_cards() TO authenticated;

-- ---------------------------------------------------------------- household actions
-- Your household: name, invite code and members (nickname and avatars).
CREATE OR REPLACE FUNCTION public.household_info() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  h uuid := public.my_household();
BEGIN
  IF h IS NULL THEN RETURN NULL; END IF;
  RETURN (
    SELECT jsonb_build_object(
      'id', hh.id, 'name', hh.name, 'invite_code', hh.invite_code,
      'members', (SELECT jsonb_agg(jsonb_build_object(
                    'user_id', m.user_id, 'role', m.role, 'me', m.user_id = auth.uid(),
                    'nickname', p.nickname, 'avatar_widgets', p.avatar_widgets, 'avatar_voxel', p.avatar_voxel)
                    ORDER BY m.joined_at)
                  FROM public.household_members m LEFT JOIN public.profiles p ON p.id = m.user_id
                  WHERE m.household_id = hh.id))
    FROM public.households hh WHERE hh.id = h);
END $$;
REVOKE ALL ON FUNCTION public.household_info() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.household_info() TO authenticated;

CREATE OR REPLACE FUNCTION public.rename_household(p_name text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.households SET name = left(trim(p_name), 40) WHERE id = public.my_household() AND trim(p_name) <> ''
$$;
REVOKE ALL ON FUNCTION public.rename_household(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rename_household(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.new_invite_code() RETURNS text
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.households SET invite_code = upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))
  WHERE id = public.my_household() RETURNING invite_code
$$;
REVOKE ALL ON FUNCTION public.new_invite_code() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.new_invite_code() TO authenticated;

-- Joins the household with that code and brings your kitchen along: places with the same name are merged, your
-- items move into the shared places, and where both kitchens have the same meal slot, nutrition row, category or
-- receipt word, the shared one is kept. Only possible while you are alone in your own household.
CREATE OR REPLACE FUNCTION public.join_household(p_code text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  me uuid := auth.uid();
  target uuid;
  cur uuid;
  t text;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) THEN RAISE EXCEPTION 'Create an account to share a kitchen'; END IF;
  SELECT id INTO target FROM public.households WHERE invite_code = upper(trim(p_code));
  IF target IS NULL THEN RAISE EXCEPTION 'No kitchen has that code'; END IF;
  cur := public.my_household();
  IF cur = target THEN RETURN target; END IF;
  IF (SELECT count(*) FROM public.household_members WHERE household_id = cur) > 1 THEN
    RAISE EXCEPTION 'Leave your shared kitchen first';
  END IF;

  -- places: same name (case-insensitive) and kind -> use the shared one
  UPDATE public.pantry_items i SET location_id = s.id
    FROM public.pantry_locations mine, public.pantry_locations s
    WHERE i.household_id = cur AND i.location_id = mine.id AND mine.household_id = cur
      AND s.household_id = target AND lower(s.name) = lower(mine.name) AND s.kind = mine.kind;
  UPDATE public.pantry_locations c SET parent_id = s.id
    FROM public.pantry_locations mine, public.pantry_locations s
    WHERE c.household_id = cur AND c.parent_id = mine.id AND mine.household_id = cur
      AND s.household_id = target AND lower(s.name) = lower(mine.name) AND s.kind = mine.kind;
  DELETE FROM public.pantry_locations mine USING public.pantry_locations s
    WHERE mine.household_id = cur AND s.household_id = target AND lower(s.name) = lower(mine.name) AND s.kind = mine.kind;

  -- one-per-household rows: the shared kitchen wins
  DELETE FROM public.meal_plan a USING public.meal_plan b
    WHERE a.household_id = cur AND b.household_id = target AND b.day = a.day AND b.slot = a.slot;
  DELETE FROM public.ingredient_nutrition a USING public.ingredient_nutrition b
    WHERE a.household_id = cur AND b.household_id = target AND lower(b.name) = lower(a.name) AND b.basis = a.basis;
  DELETE FROM public.product_aliases a USING public.product_aliases b
    WHERE a.household_id = cur AND b.household_id = target AND COALESCE(b.store, '') = COALESCE(a.store, '') AND b.raw_text = a.raw_text;
  DELETE FROM public.pantry_categories a USING public.pantry_categories b
    WHERE a.household_id = cur AND b.household_id = target AND b.key = a.key;
  IF EXISTS (SELECT 1 FROM public.kitchen_layouts WHERE household_id = target) THEN
    DELETE FROM public.kitchen_layouts WHERE household_id = cur;
  END IF;

  FOREACH t IN ARRAY ARRAY['pantry_locations', 'pantry_items', 'product_aliases', 'pantry_categories', 'kitchen_zones',
                           'kitchen_layouts', 'recipes', 'recipe_ingredients', 'ingredient_nutrition', 'cooked_log',
                           'shopping_list', 'meal_plan', 'pantry_log'] LOOP
    EXECUTE format('UPDATE public.%I SET household_id = $1 WHERE household_id = $2', t) USING target, cur;
  END LOOP;

  UPDATE public.household_members SET household_id = target, role = 'member', joined_at = now() WHERE user_id = me;
  DELETE FROM public.households WHERE id = cur;
  -- the shared kitchen is already set up: do not add default places, nutrition or receipt words again
  UPDATE public.pantry_settings SET locations_seeded = true, nutrition_seeded = true, aliases_seeded = true,
    layout_upgraded = true WHERE user_id = me;
  RETURN target;
END $$;
REVOKE ALL ON FUNCTION public.join_household(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_household(text) TO authenticated;

-- Leaves a shared kitchen: the kitchen stays with the others, you start a new empty one.
CREATE OR REPLACE FUNCTION public.leave_household() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  me uuid := auth.uid();
  cur uuid := public.my_household();
  h uuid;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF (SELECT count(*) FROM public.household_members WHERE household_id = cur) < 2 THEN
    RAISE EXCEPTION 'This kitchen is only yours';
  END IF;
  IF (SELECT role FROM public.household_members WHERE user_id = me) = 'owner' THEN
    UPDATE public.household_members SET role = 'owner'
      WHERE user_id = (SELECT user_id FROM public.household_members WHERE household_id = cur AND user_id <> me ORDER BY joined_at LIMIT 1);
  END IF;
  INSERT INTO public.households (created_by) VALUES (me) RETURNING id INTO h;
  UPDATE public.household_members SET household_id = h, role = 'owner', joined_at = now() WHERE user_id = me;
  UPDATE public.pantry_settings SET locations_seeded = false, nutrition_seeded = false, aliases_seeded = false,
    layout_upgraded = false WHERE user_id = me;
  RETURN h;
END $$;
REVOKE ALL ON FUNCTION public.leave_household() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.leave_household() TO authenticated;

-- ---------------------------------------------------------------- demo clean-up also removes empty households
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
  DELETE FROM public.households h WHERE NOT EXISTS (SELECT 1 FROM public.household_members m WHERE m.household_id = h.id);
  RETURN cardinality(ids);
END $$;
