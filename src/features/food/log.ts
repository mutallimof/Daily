import type { Tables } from "@/integrations/supabase/types";
import type { CookedLog } from "@/features/cook/cooked";
import type { Per100 } from "@/features/pantry/barcode";

/**
 * The food log: one person's day of eating. Entries come from two places: the food log itself (a recipe portion, a
 * restaurant meal, a scanned product, a planned meal marked "Ate it") and the meals this person cooked (cooked_log).
 * Every number is approximate: it is what the nutrition table or the label said, or what was typed.
 */

export type FoodRow = Tables<"food_log">;
export type MealPlanLike = Pick<
  Tables<"meal_plan">,
  "id" | "day" | "slot" | "title" | "recipe_id" | "kcal" | "protein_g"
>;

export const FOOD_SLOTS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type FoodSlot = (typeof FOOD_SLOTS)[number];
export const isFoodSlot = (v: unknown): v is FoodSlot => FOOD_SLOTS.includes(v as FoodSlot);
export const FOOD_SLOT_LABEL: Record<FoodSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

/** Where an entry came from. "cooked": a meal cooked with Cook (it also took food out of the pantry). */
export type FoodSource = "recipe" | "restaurant" | "barcode" | "plan" | "cooked";
export const SOURCE_LABEL: Record<FoodSource, string> = {
  recipe: "from recipe",
  restaurant: "restaurant, typed in",
  barcode: "barcode",
  plan: "from your meal plan",
  cooked: "cooked from recipe",
};

export type Entry = {
  id: string;
  kind: "food" | "cooked";
  title: string;
  slot: FoodSlot;
  source: FoodSource;
  /** ISO time it was eaten (or cooked). */
  at: string;
  kcal: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  recipe_id: string | null;
  plan_id: string | null;
};

export type Macros = { kcal: number; protein_g: number; carbs_g: number; fat_g: number };

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const sameDay = (iso: string, d: Date) => dayKey(new Date(iso)) === dayKey(d);
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const shiftDay = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** How many days back the log goes (today included this makes two weeks). */
export const DAYS_BACK = 13;
export const canGoBack = (day: Date, now: Date) =>
  startOfDay(day).getTime() > shiftDay(startOfDay(now), -DAYS_BACK).getTime();
export const canGoForward = (day: Date, now: Date) =>
  startOfDay(day).getTime() < startOfDay(now).getTime();

/** The meal a time of day most likely is: before 11 breakfast, before 15 lunch, 17 to 22 dinner, else a snack. */
export function slotAt(d: Date): FoodSlot {
  const h = d.getHours();
  if (h >= 4 && h < 11) return "breakfast";
  if (h >= 11 && h < 15) return "lunch";
  if (h >= 17 && h < 22) return "dinner";
  return "snack";
}

/** When an entry for a past day is added, it is put at a sensible time of that day (noon), not "now". */
export function eatenAtFor(day: Date, now: Date): Date {
  if (dayKey(day) === dayKey(now)) return now;
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
}

const fromFood = (r: FoodRow): Entry => ({
  id: r.id,
  kind: "food",
  title: r.title,
  slot: isFoodSlot(r.slot) ? r.slot : "snack",
  source:
    (["recipe", "restaurant", "barcode", "plan"] as const).find((s) => s === r.source) ??
    "restaurant",
  at: r.eaten_at,
  kcal: r.kcal,
  protein_g: r.protein_g,
  carbs_g: r.carbs_g,
  fat_g: r.fat_g,
  recipe_id: r.recipe_id,
  plan_id: r.plan_id,
});

const fromCooked = (l: CookedLog): Entry => ({
  id: l.id,
  kind: "cooked",
  title: l.title,
  slot: slotAt(new Date(l.cooked_at)),
  source: "cooked",
  at: l.cooked_at,
  kcal: l.kcal ?? 0,
  protein_g: l.protein_g,
  carbs_g: l.carbs_g,
  fat_g: l.fat_g,
  recipe_id: l.recipe_id,
  plan_id: null,
});

/**
 * One person's entries for a day, in meal order and then by time. Cooked meals count only for the person who cooked
 * them (in a shared kitchen everyone sees the cooked list, but the numbers are your own), and undone ones not at all.
 */
export function entriesForDay(
  food: readonly FoodRow[],
  cooked: readonly CookedLog[],
  userId: string | null,
  day: Date,
): Entry[] {
  const mine = food.filter((r) => (!userId || r.user_id === userId) && sameDay(r.eaten_at, day));
  const ate = cooked.filter(
    (l) => !l.undone_at && (!userId || l.user_id === userId) && sameDay(l.cooked_at, day),
  );
  return [...mine.map(fromFood), ...ate.map(fromCooked)].sort(
    (a, b) => FOOD_SLOTS.indexOf(a.slot) - FOOD_SLOTS.indexOf(b.slot) || a.at.localeCompare(b.at),
  );
}

/** Adds up entries. A missing macro counts as nothing (the label or the table did not have it). */
export function sumEntries(entries: readonly Entry[]): Macros {
  return entries.reduce<Macros>(
    (s, e) => ({
      kcal: s.kcal + e.kcal,
      protein_g: s.protein_g + (e.protein_g ?? 0),
      carbs_g: s.carbs_g + (e.carbs_g ?? 0),
      fat_g: s.fat_g + (e.fat_g ?? 0),
    }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}

/** Planned meals of a day that are not logged yet ("Ate it" logs them). A cooked or logged recipe counts as done. */
export function openPlans(
  plans: readonly MealPlanLike[],
  entries: readonly Entry[],
  day: Date,
): MealPlanLike[] {
  const key = dayKey(day);
  return plans.filter(
    (p) =>
      p.day === key &&
      !entries.some((e) => e.plan_id === p.id || (p.recipe_id && e.recipe_id === p.recipe_id)),
  );
}

// ---------------------------------------------------------------- targets

export type Targets = Macros & {
  /** True when nothing was set and the numbers are a suggestion. */
  suggested: boolean;
};

export type TargetProfile = {
  weight_kg?: number | null;
  /** From the latest body scan; with it, energy comes from lean mass (Katch-McArdle). */
  body_fat_pct?: number | null;
  sessions_per_week?: number | null;
  goal?: string | null;
  kcal_target?: number | null;
  protein_target_g?: number | null;
  carbs_target_g?: number | null;
  fat_target_g?: number | null;
};

export const DEFAULT_KCAL = 2000;
export const KCAL_RANGE = [800, 6000] as const;

const round = (n: number, step: number) => Math.round(n / step) * step;

/** Macros that fit an energy target: protein 1.6 g/kg (or 25 % of energy), fat 27 % of energy, carbs the rest. */
export function macrosFor(kcal: number, weightKg?: number | null): Macros {
  const protein = weightKg && weightKg > 0 ? weightKg * 1.6 : (kcal * 0.25) / 4;
  const protein_g = Math.min(round(protein, 5), round((kcal * 0.4) / 4, 5));
  const fat_g = round((kcal * 0.27) / 9, 5);
  const carbs_g = Math.max(0, round((kcal - protein_g * 4 - fat_g * 9) / 4, 5));
  return { kcal, protein_g, carbs_g, fat_g };
}

/** Activity factor from training days a week (the usual 1.375 / 1.55 / 1.725 steps). */
export function activityFactor(sessionsPerWeek: number | null | undefined): number {
  const n = sessionsPerWeek ?? 3;
  if (n <= 2) return 1.375;
  if (n <= 5) return 1.55;
  return 1.725;
}

/**
 * Energy from lean mass: resting energy = 370 + 21.6 × lean kg (Katch-McArdle), times the activity factor. Null without
 * a weight and a body-fat reading.
 */
export function leanMassKcal(p: TargetProfile): number | null {
  const w = p.weight_kg;
  const bf = p.body_fat_pct;
  if (!w || w < 30 || w > 300 || bf == null || bf < 2 || bf > 70) return null;
  const lean = w * (1 - bf / 100);
  return (370 + 21.6 * lean) * activityFactor(p.sessions_per_week);
}

/**
 * A starting point, not advice, rounded to 50 and kept between 1,400 and 4,000. With a body scan: from lean mass and
 * training days (see `leanMassKcal`). Without: about 30 kcal per kg of body weight (2,000 without a weight). It is
 * clearly labelled as a suggestion in the app and can be changed.
 */
export function suggestTargets(p: TargetProfile, fallbackKcal = DEFAULT_KCAL): Macros {
  const w = p.weight_kg && p.weight_kg >= 30 && p.weight_kg <= 300 ? p.weight_kg : null;
  const raw = leanMassKcal(p) ?? (w ? w * 30 : fallbackKcal);
  const kcal = Math.min(4000, Math.max(1400, round(raw, 50)));
  return macrosFor(kcal, w);
}

/** The targets in use: what was saved, with any missing macro filled to fit the saved energy. */
export function targetsOf(
  p: TargetProfile | null | undefined,
  fallbackKcal = DEFAULT_KCAL,
): Targets {
  const profile = p ?? {};
  if (!profile.kcal_target) return { ...suggestTargets(profile, fallbackKcal), suggested: true };
  const fit = macrosFor(profile.kcal_target, profile.weight_kg);
  return {
    kcal: profile.kcal_target,
    protein_g: profile.protein_target_g ?? fit.protein_g,
    carbs_g: profile.carbs_target_g ?? fit.carbs_g,
    fat_g: profile.fat_target_g ?? fit.fat_g,
    suggested: false,
  };
}

/** How far along a target is: share (0 to 1, for bars), what is left and how much over. */
export function progressOf(eaten: number, target: number) {
  const share = target > 0 ? Math.min(1, Math.max(0, eaten / target)) : 0;
  return { share, left: Math.max(0, target - eaten), over: Math.max(0, eaten - target) };
}

// ---------------------------------------------------------------- forms

/** A number field: empty is null, bad text or a number outside the range is "bad". */
export function parseAmount(raw: string, min: number, max: number): number | null | "bad" {
  const s = raw.trim().replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= min && n <= max ? n : "bad";
}

export type TypedMeal = {
  title: string;
  kcal: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
};

/** The restaurant / takeout form: a name and kcal are needed, macros are optional. */
export function parseTypedMeal(f: {
  title: string;
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
}): { ok: true; value: TypedMeal } | { ok: false; error: string } {
  const title = f.title.trim().replace(/\s+/g, " ");
  if (!title) return { ok: false, error: "Give it a name" };
  if (title.length > 200) return { ok: false, error: "The name is too long" };
  const kcal = parseAmount(f.kcal, 0, 10000);
  if (kcal === null || kcal === "bad") return { ok: false, error: "kcal must be 0 to 10,000" };
  const macro = (raw: string, what: string) => {
    const v = parseAmount(raw, 0, 1000);
    if (v === "bad") throw new Error(`${what} must be 0 to 1,000 g`);
    return v;
  };
  try {
    return {
      ok: true,
      value: {
        title,
        kcal,
        protein_g: macro(f.protein, "Protein"),
        carbs_g: macro(f.carbs, "Carbs"),
        fat_g: macro(f.fat, "Fat"),
      },
    };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** The targets form. Energy is needed; an empty macro is filled to fit it. */
export function parseTargets(
  f: { kcal: string; protein: string; carbs: string; fat: string },
  weightKg?: number | null,
): { ok: true; value: Macros } | { ok: false; error: string } {
  const kcal = parseAmount(f.kcal, KCAL_RANGE[0], KCAL_RANGE[1]);
  if (kcal === null || kcal === "bad")
    return {
      ok: false,
      error: `Energy must be ${KCAL_RANGE[0]} to ${KCAL_RANGE[1].toLocaleString("en-GB")} kcal`,
    };
  const fit = macrosFor(Math.round(kcal), weightKg);
  const protein = parseAmount(f.protein, 0, 500);
  const carbs = parseAmount(f.carbs, 0, 1000);
  const fat = parseAmount(f.fat, 0, 400);
  if (protein === "bad") return { ok: false, error: "Protein must be 0 to 500 g" };
  if (carbs === "bad") return { ok: false, error: "Carbs must be 0 to 1,000 g" };
  if (fat === "bad") return { ok: false, error: "Fat must be 0 to 400 g" };
  return {
    ok: true,
    value: {
      kcal: Math.round(kcal),
      protein_g: Math.round(protein ?? fit.protein_g),
      carbs_g: Math.round(carbs ?? fit.carbs_g),
      fat_g: Math.round(fat ?? fit.fat_g),
    },
  };
}

/** A scanned product's numbers for the grams eaten (rounded: kcal whole, grams to one decimal). */
export function scannedAmounts(per100: Per100, grams: number): TypedMeal & { title: "" } {
  const f = grams / 100;
  const g = (v: number | null) => (v === null ? null : Math.round(v * f * 10) / 10);
  return {
    title: "",
    kcal: Math.round(per100.kcal * f),
    protein_g: g(per100.protein_g),
    carbs_g: g(per100.carbs_g),
    fat_g: g(per100.fat_g),
  };
}

/** "1,420" */
export const whole = (n: number) => Math.round(n).toLocaleString("en-GB");
