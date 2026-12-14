# Setup and deployment

Everything you need to run your own copy: a Supabase project (database and sign-in), a host (Vercel or Cloudflare Pages) and, optionally, a free AI provider key.

## 1. What you need

- Node 22 or newer and npm
- A free [Supabase](https://supabase.com) project
- A free account on [Vercel](https://vercel.com) or [Cloudflare Pages](https://pages.cloudflare.com) to host it
- Optional: a free AI key (see section 5)

## 2. Run it locally

1. `npm install`
2. Copy `.env.example` to `.env` and fill in your Supabase URL and publishable key (Supabase > Project Settings > API).
3. `npm run dev`, open the address it prints, create an account.

`.env` is git-ignored. Never commit it, and never put the `service_role` / `sb_secret_` key anywhere: the app does not use it.

## 3. Database (Supabase SQL editor)

1. Open your project, then **SQL Editor > New query**.
2. Run `setup.sql` once (base schema and exercise library).
3. Run every file in `migrations/` in numeric order, once each: open the file, copy everything, paste, **Run**. Each file is safe to run again and ends with "Success. No rows returned".
4. Check: **Table Editor** lists the tables, each with an "RLS enabled" badge.

| File                                   | Adds                                                                       | Used by                                                                                                                                                                          |
| -------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0002_workout_logs.sql`                | `workout_logs`, `workout_sets`                                             | Start workout, progress, next suggested session                                                                                                                                  |
| `0003_body_weight_logs.sql`            | `body_weight_logs`                                                         | Weigh-ins on the Profile page                                                                                                                                                    |
| `0004_pantry.sql`                      | `pantry_locations`, `pantry_items`, `pantry_settings`                      | Pantry items                                                                                                                                                                     |
| `0005_product_aliases.sql`             | `product_aliases`                                                          | Dictionary, receipt matching and learning                                                                                                                                        |
| `0006_pantry_ai_check.sql`             | AI check columns                                                           | Optional AI check on receipt import                                                                                                                                              |
| `0007_kitchen_zones.sql`               | `kitchen_zones`                                                            | Original kitchen map                                                                                                                                                             |
| `0008_recipes.sql`                     | recipes, ingredients, nutrition, cooked log, `cook_recipe` and `undo_cook` | Cooking                                                                                                                                                                          |
| `0009_kitchen_scene.sql`               | `kitchen_layouts`, icons and shelves                                       | Illustrated kitchen                                                                                                                                                              |
| `0010_categories_places.sql`           | categories, places that accept categories                                  | Receipt placement, Organize                                                                                                                                                      |
| `0011_ai_chat_shopping.sql`            | AI chat settings, `shopping_list`                                          | Cooking chat, Shopping                                                                                                                                                           |
| `0012_nutrition_macros.sql`            | carbs, fat and portions                                                    | Nutrition "Eaten" section                                                                                                                                                        |
| `0016_meal_plan.sql`                   | `meal_plan`                                                                | Cook > Plan (meal calendar)                                                                                                                                                      |
| `0017_recipe_photos.sql`               | `recipes` (photo columns)                                                  | Cook > recipe and meal photos                                                                                                                                                    |
| `0018_avatars.sql`                     | `profiles` (avatar columns)                                                | Profile > avatar, kept per account                                                                                                                                               |
| `0019_pet_and_waste.sql`               | `profiles.birthday`, `pantry_log`                                          | Avatar party hat, Pantry waste tracker                                                                                                                                           |
| `0020_ai_limits_and_demo.sql`          | `ai_usage`, `use_ai()`, `cleanup_demo_users()`                             | Daily AI limits per account, demo clean-up                                                                                                                                       |
| `0021_lower_ai_limits.sql`             | `ai_daily_limit()`                                                         | Lower AI limits (edit the numbers to tune)                                                                                                                                       |
| `0022_households_friends_progress.sql` | `households`, `friendships`, `my_progress()`                               | Shared kitchen (pantry, shopping, plan, recipes) by invite code; nicknames and friends; one XP/level/streak for both styles. **Run before deploying the app code that uses it.** |
| `0023_food_log.sql`                    | `food_log`, target columns on `profiles`                                   | Food log (recipe portion, restaurant, barcode, planned meal) and daily kcal/macro targets. **Run before deploying the app code that uses it.**                                   |
| `0024_body_composition.sql`           | body fat, muscle and water on `body_weight_logs`; scan schedule on `profiles` | Body scans on weigh-ins and the "next scan" day. **Run before deploying the app code that uses it.** |
| `0025_calendar.sql`                   | `calendar_events`; `cook_user_id` on `meal_plan`                         | The shared calendar (your own entries, shared with the kitchen if you want) and who cooks a planned meal. **Run before deploying the app code that uses it.** |
| `0015_ai_cache.sql`                    | `ai_cache`                                                                 | Cached AI answers for receipt lines                                                                                                                                              |

Numbers 0013 and 0014 are intentionally missing: they belonged to a removed feature. Until a file is run, the screen that needs it shows "Could not load this". The rest of the app keeps working.

## 4. Sign-in and redirect addresses

In Supabase > **Authentication > URL Configuration**:

1. **Site URL:** your live address, `https://YOUR-DOMAIN`.
2. **Redirect URLs:** add `https://YOUR-DOMAIN/**` and `http://localhost:5173/**` (use the port `npm run dev` prints).

**Google sign-in (optional):** Supabase > Authentication > Providers > Google, paste the Client ID and Secret from Google Cloud Console (APIs & Services > Credentials). In that OAuth client add `https://<your-ref>.supabase.co/auth/v1/callback` as an authorized redirect URI.

**Password reset:** Authentication > Email Templates > Reset Password must use `{{ .ConfirmationURL }}` (the default does). The built-in mail sender allows only a few emails an hour; add your own SMTP under Authentication > SMTP for more.

## 4a. "Try the demo" (optional)

The landing page has a **Try the demo** button: each visitor gets a throwaway account filled with sample data.

1. Supabase → **Authentication → Sign In / Providers → Allow anonymous sign-ins**: on.
2. Run `migrations/0020_ai_limits_and_demo.sql` (demo visitors get a small daily AI allowance).
3. Clean-up of demo accounts older than 3 days: turn on **Database → Extensions → pg_cron**, then run migration 0020 again (it schedules a nightly job). Without pg_cron, run `select public.cleanup_demo_users();` now and then.
4. Optional: set `VITE_SITE_URL` on the host to your public address, so link previews (LinkedIn, WhatsApp) show the share image `public/og.png`.

## 4c. Bot check on sign-up (optional, recommended)

Cloudflare Turnstile, free. Do the steps in this order, or sign-in stops working in between:

1. Cloudflare dashboard → **Turnstile → Add widget**: name "Daily", add your domain(s) (for example `personal-plan-nine.vercel.app`, and `localhost` for testing), mode **Managed**. Copy the **Site key** and the **Secret key**.
2. Vercel → Settings → Environment Variables: add `VITE_TURNSTILE_SITE_KEY` = the site key (public, safe in the browser). Redeploy and check that the sign-in page shows the check.
3. Supabase → **Authentication → Attack Protection** (Bot and Abuse Protection) → **Enable CAPTCHA protection** → provider **Turnstile** → paste the **secret** key → Save.
   Sign-in, sign-up, password reset and "Try the demo" then all send the token. Vercel preview addresses are not on the Turnstile list, so sign in on the main address.

## 4b. Recipe pictures

Nothing to set up: recipes show drawn dishes (clay or voxel) matched from the title. The old Unsplash photo search is no longer used, so `UNSPLASH_ACCESS_KEY` can be removed from the host.

## 5. AI (optional)

The app works without AI. With a key, you get the gym coach, plan generation, the cooking chat and the AI check on receipt lines. All calls go through the server (`src/features/gym/ai-provider.server.ts`); keys never reach the browser. Do not use a `VITE_` prefix for AI keys.

Main provider (default Gemini, free tier from [Google AI Studio](https://aistudio.google.com/apikey)):

| Variable                     | Meaning                                                      |
| ---------------------------- | ------------------------------------------------------------ |
| `AI_API_KEY`                 | your key                                                     |
| `AI_PROVIDER`, `AI_BASE_URL` | provider and its OpenAI-style address (see `.env.example`)   |
| `AI_MODEL`                   | main model, default `gemini-3.6-flash`                       |
| `AI_LIGHT_MODEL`             | smaller model for easy jobs such as receipt lines (optional) |
| `AI_FALLBACK_MODEL`          | tried when the main model has no quota                       |

**Free-tier fallback chain.** Free quotas run out. You can add up to four more providers; when one is out of quota the next answers, and the exhausted one is skipped for a while:

| Variable             | Example                           |
| -------------------- | --------------------------------- |
| `AI_FB1_BASE_URL`    | `https://api.groq.com/openai/v1`  |
| `AI_FB1_API_KEY`     | your Groq key                     |
| `AI_FB1_MODEL`       | `llama-3.3-70b-versatile`         |
| `AI_FB1_LIGHT_MODEL` | `llama-3.1-8b-instant` (optional) |

Repeat as `AI_FB2_*` to `AI_FB4_*`. A set with a missing value is ignored. Check each provider's data policy: some free tiers may use prompts for training unless you opt out.

If the cooking chat cannot be answered because every provider is out of quota, the message waits and is sent again by itself once the quota is back (only while the app is open).

**Which data is sent:** your message and, for the cooking chat, your stock names, amounts, units and recipe titles. Never receipts, photos or dates.

## 6. Deploy

Both hosts build the same code.

- **Build command:** `npm run build` · **Install command:** `npm install` · **Node:** 22 or newer
- Set the environment variables in the host's dashboard _before_ the first build. The `VITE_*` ones are baked into the build.

| Name                                                        | Value                                           |
| ----------------------------------------------------------- | ----------------------------------------------- |
| `VITE_SUPABASE_URL`, `SUPABASE_URL`                         | `https://<ref>.supabase.co`                     |
| `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` (or the legacy `anon` key) |
| `AI_*`                                                      | optional, see section 5                         |

**Vercel:** Add New > Project, import the GitHub repo, framework preset **Other**, leave the output directory empty, add the variables, Deploy.

**Cloudflare Pages:** Workers & Pages > Create > Pages > Connect to Git. Framework preset **None**, build command `npm run build`, output directory `dist`, add the variables and `NODE_VERSION` = `22`, Save and Deploy.

After the first deploy, put the live address into Supabase (section 4).

## 7. Install on a phone

Open the deployed address over https. Android Chrome: menu > **Install app**. iPhone Safari: Share > **Add to Home Screen**. The offline shell only runs on the production build, not on `npm run dev`.

## 8. Optional features

- **Receipts (photo OCR):** the first photo downloads the OCR engine and German data once from a CDN. The photo never leaves your device. The in-app camera needs https or localhost. The thresholds for "too dark / blurry / small" are in `src/features/pantry/photo-config.ts`.
- **Measure OCR on your own photos:** put photos and expected text in `scripts/ocr-eval/samples/` (git-ignored) and run `npm run ocr:eval`. See `scripts/ocr-eval/README.md`.
- **Nutrition data:** filled once from USDA FoodData Central the first time you open the Cook tab. It holds energy and protein only; add carbs, fat and foods it lacks under Cook > Nutrition.
- **Kitchen layout:** starts with a default template. Edit it in Pantry > Settings, or import a layout file (`docs/kitchen-layout.md`).
- **Screenshots and overlap check:** `node scripts/kitchen-shots/shoot.mjs screenshots/kitchen` and `npx tsx scripts/kitchen-shots/layout-check.ts` (need Microsoft Edge; set `EDGE_PATH` otherwise).
- **Shopping rows added by the AI:** nothing is deleted for you. Remove them with the trash button in Cook > Shopping.
