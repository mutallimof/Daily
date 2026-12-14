# Daily

[![CI](https://github.com/mutallimof/Daily/actions/workflows/ci.yml/badge.svg)](https://github.com/mutallimof/Daily/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-orange.svg)](LICENSE)

**Your gym and your kitchen in one app.** Plan and log workouts, see everything in your fridge and shelves, cook from what you have, and ask an AI coach when you are stuck. It installs on a phone, works offline, and comes in two complete looks: phone widgets or a voxel town.

**[Live app](https://personal-plan-nine.vercel.app)** · **[Try the demo, no sign-up](https://personal-plan-nine.vercel.app/demo)**

![Daily landing page](docs/screenshots/landing.webp)

## What it does

**Gym**

- A training plan of sessions with sets, reps and weight; swap, add, reorder and schedule exercises on a week and month calendar
- Log a workout set by set, with a rest timer that can notify you on the lock screen
- Progress per exercise, a "ready to go up" hint, personal records with a trophy, and a year heatmap with your week streak
- An exercise library (about 850 exercises) with muscle and equipment filters and a tappable body map

**Pantry**

- An illustrated kitchen: fridge, freezer and shelves with every product, its amount and how soon it expires
- Add products by receipt (text, PDF or photo, read in the browser), by **barcode** (camera, Open Food Facts) or by hand
- A monthly **waste score**: what you used versus what you threw away

**Cooking**

- Recipes with calories and protein from a nutrition table (USDA data, never from the AI)
- Filters for **Can cook now**, **Missing 1–2** and **Quick**, with "6/8 in pantry" on every card
- A meal calendar, "Plan my week" from your recipes and pantry, and **Shop the week** for what the planned meals still need
- **Cook mode**: one step at a time in big type, timers read from the steps, the screen kept on
- "Cook this" takes the food out of the pantry in one database transaction, with undo
- **Shared kitchen**: invite who you live with by code; pantry, shopping list, meal plan and recipes are shared, workouts and AI stay yours

**You**

- Two complete styles, switched with an animation: **Widgets** (LED type, clay pictures) and **Voxel** (a small pixel town)
- **100 avatars** (50 per style, some unlocked by training and cooking). Your avatar walks around the app: it hops onto cards, gives tips ("Milk expires tomorrow →"), naps, cheers on a finished set and eats what you cook
- One **XP, level and streak** for both styles, a nickname, and **friends** who see only your level and streak
- A weekly recap picture to share, sounds and vibration (off by default), home-screen shortcuts and an app badge for food that goes off

![The 100 avatars](docs/screenshots/avatars.webp)

## AI features

All language-model calls run on the server through one provider layer that speaks the OpenAI-style API. Requests go through RouteLLM and a fallback chain over free tiers (Gemini, Groq, Mistral): when one provider is out of quota, the next one is tried, so the app never needs a paid key.

| Feature               | What the AI does                                                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Gym coach chat        | Reads and **changes your training plan with tools** (about 14: swap or add exercises, change sets and weights, schedule sessions, update your profile) |
| Plan generator        | Builds your first training plan from your goal, experience and sessions per week                                                                       |
| Receipt reading (OCR) | A neural text recogniser (tesseract.js, LSTM) reads receipt photos **on your device**; the photo never leaves it                                       |
| Receipt check         | A language model matches receipt lines to real products and categories (answers are cached per line)                                                   |
| Cooking chat          | Suggests recipes from what is in your pantry, and saves the ones you like                                                                              |
| Model routing         | RouteLLM plus a provider fallback chain with quota cool-downs; easy jobs go to a small, cheaper model                                                  |

Not AI, on purpose: calories and protein (USDA nutrition table), barcode lookups (Open Food Facts), recipe pictures (drawn, matched from the title).

## Why it is built this way

- **Private by design.** Every table has row-level security; the browser only ever holds the public Supabase key. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- **AI stays cheap and safe.** AI is off until you turn it on, only the minimum text is sent, answers are validated, and every account has a **daily AI limit** checked in the database, so a few busy users cannot use up the shared free quota.
- **A demo that cannot break.** "Try the demo" makes a throwaway account with sample data for each visitor; it is cleaned up after three days.
- **Free tiers survive.** A provider chain with quota cool-downs, a small model for easy jobs, a cache for repeated receipt lines.
- **Tested.** About 1,050 automated tests, including the SQL migrations run on an in-memory Postgres, checked on every push.

## Tech stack

| Area           | Choice                                                                                                                       |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| App            | TanStack Start (React 19), file-based routing, server functions, Vite                                                        |
| UI             | Tailwind CSS v4, Radix, lucide icons; three.js and a small voxel renderer for the avatar sprites                             |
| Data           | Supabase (Auth, Postgres, row-level security), TanStack Query, Zod                                                           |
| Security       | Cloudflare Turnstile bot check, per-account AI limits, security headers                                                      |
| AI             | RouteLLM over free tiers of Gemini, Groq and Mistral (any OpenAI-compatible provider works); tesseract.js OCR in the browser |
| In the browser | tesseract.js (OCR), ZXing / BarcodeDetector (barcodes), Web Audio, Wake Lock, Notifications                                  |
| Tests          | Vitest, Testing Library, PGlite (Postgres in memory), GitHub Actions                                                         |
| Hosting        | Vercel (works on Cloudflare Pages too)                                                                                       |

## Quick start

```sh
npm install
cp .env.example .env.local   # then fill in your Supabase URL and publishable key
npm run dev
```

Before the first sign-in, create the database tables (`setup.sql`, then `migrations/` in order). The full guide, including hosting, the demo and the free AI setup, is in [docs/SETUP.md](docs/SETUP.md).

```sh
npm test            # unit, component and migration tests
npm run typecheck   # TypeScript
npm run lint        # ESLint + Prettier
npm run build       # production build
```

## Project layout

```
src/routes/            pages (file-based; routeTree.gen.ts is generated)
src/features/gym/      plan, workouts, records, heatmap, AI provider layer, tools and limits
src/features/pantry/   items, receipts, OCR, barcode, waste tracker
src/features/cook/     recipes, week plan, nutrition, cook mode, cooking chat, shopping
src/features/pet/      avatars, the walking avatar, tips, unlocks
src/features/skins/    the two styles: art, heroes, kitchen and plan screens
src/features/demo/     sample data for "Try the demo"
migrations/            SQL to run in the Supabase SQL editor (setup.sql is the base)
docs/                  guides and screenshots
```

## More pictures

| Dishes, in both styles                  | Weekly recap                                 |
| --------------------------------------- | -------------------------------------------- |
| ![Dishes](docs/screenshots/dishes.webp) | ![Weekly recap](docs/screenshots/recap.webp) |

## Honest limits

- Receipt OCR was tuned on invented test receipts; real thermal-paper photos are harder.
- Calories and protein are rough: generic foods, raw weights, no cooking losses.
- The rest-timer notification needs the app open in the background; a fully closed app cannot run a timer.
- Offline mode covers the app shell and the last loaded plan; logging a workout offline is not supported.

## Credits

- Avatars: [100 Avatars](https://polygonalmind.itch.io/) by Polygonal Mind (CC0), KayKit character packs by Kay Lousberg (CC0), Cute Pets & Wildlife by Vuena (CC0), RobotExpressive by Tomás Laulhé (CC0). Additional artwork by Mike Judge: Mini Mike's Metro Minis (CC BY 4.0).
- Product icons: [Twemoji](https://github.com/jdecked/twemoji) (CC-BY 4.0).
- Nutrition data: USDA FoodData Central (CC0). Exercises: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense). Product data: [Open Food Facts](https://world.openfoodfacts.org) (ODbL).
- OCR: [tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0). Barcodes: [ZXing](https://github.com/zxing-js/library) (Apache-2.0).

## Author and licence

Built by Fikrat Mutallimov, 2026. Released under the [MIT License](LICENSE).
