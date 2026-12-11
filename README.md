# Lifeplan

A personal life planner for the gym and the kitchen: plan and log workouts, keep track of what is in your pantry from receipts, and get cooking ideas from what you have. Phone and desktop are equal, it installs as an app, and every user's data is private.

Built as a full-stack TypeScript project: React 19 on TanStack Start, Supabase (sign-in and Postgres with row-level security), and an optional AI layer that works on free tiers.

## What it does

**Gym**
- Training plan as sessions, with sets, reps and weight; swap, add, reorder and duplicate exercises
- Start a workout, tick sets, log real reps and weight; per-exercise progress charts and a "ready to go up" marker
- Exercise library with muscle and equipment filters and a tappable body diagram; week and month calendar with drag-and-drop
- Body-weight log, profile, installable on a phone (PWA) with an offline copy of the plan
- AI coach that edits the plan through tools (add, swap, update, schedule)

**Pantry and kitchen**
- An illustrated kitchen: tap a cabinet, the door opens and the products stand on its shelves with quantity and expiry markers
- Receipt import: paste text, PDF, HTML or take a photo (OCR runs in the browser; the photo never leaves your device); review screen; the app learns your corrections
- Places that accept categories, an "Organize" assistant, a shopping list

**Cooking**
- Your own recipes with calories and protein computed from a nutrition table (USDA data), never from an AI
- Week plan: a meal calendar for breakfast, lunch and dinner, and "Plan my week" for N days and 1 to 6 people from recipes and the food in your pantry, with what is missing
- Calories and protein per meal, per day and per week, from a nutrition table; "Food at home" shows how many days the pantry feeds you
- "What can I cook": recipes ranked against your pantry, food that expires soon first
- "Cook this" removes used food in one all-or-nothing database transaction, with undo
- Optional AI cooking chat

## Why it is built this way
- **Private by design.** Every table has row-level security; the browser only ever holds the public Supabase key. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- **AI is optional and honest.** Off by default, only the minimum text is sent, answers are validated, and numbers such as calories never come from the model.
- **Free tiers survive.** A provider chain (Gemini, then Groq, Mistral, ...) with quota cool-downs, a small model for easy jobs, a cache for repeated receipt lines, and a queue that retries a chat message once quota returns.
- **Tested logic.** About 1,000 automated tests, including the SQL migrations run on an in-memory Postgres.

## Tech stack

| Area | Choice |
| --- | --- |
| App | TanStack Start (React 19), file-based routing, server functions, Vite |
| UI | Tailwind CSS v4, shadcn/Radix, lucide icons |
| Data | Supabase (Auth, Postgres, row-level security), TanStack Query |
| AI | Any OpenAI-compatible provider through one server-side layer (Gemini default) |
| OCR | tesseract.js in the browser, with a photo-cleanup helper |
| Tests | Vitest, Testing Library, PGlite (Postgres in memory) |
| Hosting | Vercel or Cloudflare Pages |

## Quick start
```sh
npm install
cp .env.example .env     # then fill in your Supabase URL and publishable key
npm run dev
```
Before the first sign-in, create the database tables (`setup.sql` and `migrations/`). The full guide, including hosting and the free AI setup, is in [docs/SETUP.md](docs/SETUP.md).

```sh
npm test          # unit and component tests
npx tsc --noEmit  # type check
npm run build     # production build
```

## Documentation

| File | What is in it |
| --- | --- |
| [docs/SETUP.md](docs/SETUP.md) | Database, sign-in, AI keys, hosting |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the pieces fit, data flow, security |
| [docs/kitchen-layout.md](docs/kitchen-layout.md) | The kitchen layout file format |
| [docs/EXERCISE-IMPORT.md](docs/EXERCISE-IMPORT.md) | Optional import of about 850 exercises |

## Project layout
```
src/routes/            pages (file-based; routeTree.gen.ts is generated, do not edit)
src/features/gym/      plan, workouts, progress, exercise library, AI provider layer and tools
src/features/pantry/   items, dictionary, receipt parsing, OCR and photo helper, review screen
src/features/cook/     week plan, recipes, nutrition, what can I cook, cooking chat, shopping
src/features/kitchen/  the illustrated kitchen: layout file, open/zoom view, interiors
src/integrations/      Supabase client, auth middleware, generated types
migrations/            SQL to run by hand in the Supabase SQL editor (setup.sql is the base)
scripts/               icon download, nutrition import, OCR evaluation, screenshots
docs/                  guides
```

## Honest limits
- Receipt OCR was tuned and measured on invented test receipts. Real thermal-paper photos are harder; `npm run ocr:eval` measures your own.
- Calories and protein are rough: generic foods, raw weights, no cooking losses. Foods the table lacks are left out and the label says so.
- Fallback AI providers can differ in quality and in how well they follow strict formats; free tiers change their limits and data policies, so check them.
- The offline mode covers the app shell and the last loaded plan; logging a workout offline is not supported.
- A chat message waiting for quota is only retried while the app is open.

## Credits and licences
- Product pictures: [Twemoji](https://github.com/jdecked/twemoji) (CC-BY 4.0), copied into `public/icons/food`.
- Nutrition data: USDA FoodData Central, Foundation Foods and SR Legacy (public domain, CC0 1.0).
- Exercise data and pictures: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense), pictures loaded from its public repository.
- OCR: [tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0).

## Author and licence
Written by Fikrat Mutallimov, 2026. Released under the [MIT License](LICENSE).
