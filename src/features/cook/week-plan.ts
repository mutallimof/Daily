import { expiryState } from "@/features/pantry/items";
import type { PantryItem, Unit } from "@/features/pantry/model";
import { lineStatus, type Need } from "./can-cook";
import { changesFor, planLines } from "./cook-plan";
import { sameIngredient } from "./names";
import { ingredientNutrition, recipeNutrition, type NutritionRow } from "./nutrition";
import { scaleIngredients } from "./recipes";

export const SLOTS = ["breakfast", "lunch", "dinner"] as const;
export type Slot = (typeof SLOTS)[number];
export const isSlot = (v: unknown): v is Slot => SLOTS.includes(v as Slot);
export const SLOT_LABEL: Record<Slot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};

/** A rough daily energy goal per person when none is set. Not medical advice. */
export const DEFAULT_GOAL_KCAL = 2000;

/** A local date as YYYY-MM-DD, the way the meal calendar stores days. */
export const dayKeyOf = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The day `offset` days after `start`, at local midnight. */
export const addDays = (start: Date, offset: number): Date =>
  new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);

export type PlanRecipe = { id: string; title: string; servings: number; needs: readonly Need[] };

export type ToBuy = { name: string; quantity: number; unit: Unit };

export type PlannedMeal = {
  day: string;
  slot: Slot;
  recipeId: string;
  title: string;
  /** People who eat it: the recipe is scaled to this many servings. */
  people: number;
  /** Per person, from the nutrition table (approximate); null when no ingredient has nutrition data. */
  kcal: number | null;
  protein_g: number | null;
  /** Ingredients the pantry does not cover for this meal, after the meals planned before it. */
  missing: ToBuy[];
  /** Ingredients of the recipe, and how many the pantry covers. */
  lines: number;
  covered: number;
};

export type WeekPlan = {
  meals: PlannedMeal[];
  /** Everything missing for the whole plan, one entry per food and unit. */
  toBuy: ToBuy[];
  /** Share of all ingredient lines of the plan that the pantry covers, 0 to 1. */
  coverage: number;
};

export type PlanOptions = {
  recipes: readonly PlanRecipe[];
  items: readonly PantryItem[];
  nutrition: readonly NutritionRow[];
  start: Date;
  days: number;
  people: number;
  slots: readonly Slot[];
  /** Used to prefer food that expires soon. */
  today: Date;
  /** Days and slots that already have a meal: they are kept and not planned again. */
  taken?: ReadonlySet<string>;
};

export const takenKey = (day: string, slot: Slot) => `${day}|${slot}`;

/**
 * Plans days x slots meals from the recipe book, using what the pantry has. It goes meal by meal, in order, and takes
 * the food of each chosen meal out of a copy of the pantry, so two meals never count the same flour twice. A recipe
 * scores for the share of its ingredients that are still covered and for using food that expires soon, and loses
 * points each time it is used again, so a week has variety when the recipe book allows it. Nothing is invented: only
 * saved recipes are planned. Calories come from the nutrition table, per person.
 */
export function planWeek(opts: PlanOptions): WeekPlan {
  const usable = opts.recipes.filter((r) => r.needs.length > 0 && r.servings > 0);
  const stock: PantryItem[] = opts.items.map((i) => ({ ...i }));
  const uses = new Map<string, number>();
  const meals: PlannedMeal[] = [];
  const people = opts.people > 0 ? opts.people : 1;

  for (let d = 0; d < opts.days; d++) {
    const day = dayKeyOf(addDays(opts.start, d));
    for (const slot of opts.slots) {
      if (opts.taken?.has(takenKey(day, slot))) continue;
      let best: { recipe: PlanRecipe; score: number } | null = null;
      for (const recipe of usable) {
        const factor = people / recipe.servings;
        const lines = recipe.needs.map((n) => lineStatus(n, stock, factor));
        const covered = lines.filter((l) => l.state === "ok").length / lines.length;
        const expiring = lines.filter((l) =>
          l.items.some((i) => expiryState(i.expires_on, opts.today) === "soon"),
        ).length;
        const score = covered * 10 + Math.min(expiring, 3) * 0.6 - (uses.get(recipe.id) ?? 0) * 3;
        if (
          !best ||
          score > best.score + 1e-9 ||
          (Math.abs(score - best.score) <= 1e-9 &&
            recipe.title.localeCompare(best.recipe.title) < 0)
        )
          best = { recipe, score };
      }
      if (!best) continue;
      const { recipe } = best;
      const factor = people / recipe.servings;
      const lines = recipe.needs.map((n) => lineStatus(n, stock, factor));
      const missing: ToBuy[] = lines
        .filter((l) => l.state !== "ok")
        .map((l) => ({
          name: l.need.name,
          quantity: Math.round(l.short * 1000) / 1000,
          unit: l.need.unit,
        }));
      const facts = recipeNutrition(scaleIngredients(recipe.needs, factor), opts.nutrition, people);
      const known = facts.missing.length < recipe.needs.length;
      meals.push({
        day,
        slot,
        recipeId: recipe.id,
        title: recipe.title,
        people,
        kcal: known ? Math.round(facts.perServing.kcal) : null,
        protein_g: known ? Math.round(facts.perServing.protein_g * 10) / 10 : null,
        missing,
        lines: lines.length,
        covered: lines.length - missing.length,
      });
      uses.set(recipe.id, (uses.get(recipe.id) ?? 0) + 1);
      // the food of this meal leaves the copy of the pantry
      for (const c of changesFor(planLines(recipe.needs, stock, factor), stock)) {
        const item = stock.find((i) => i.id === c.id);
        if (item) item.quantity = c.after;
      }
    }
  }

  const toBuy: ToBuy[] = [];
  for (const m of meals) {
    for (const x of m.missing) {
      const same = toBuy.find((t) => t.unit === x.unit && sameIngredient(t.name, x.name));
      if (same) same.quantity = Math.round((same.quantity + x.quantity) * 1000) / 1000;
      else toBuy.push({ ...x });
    }
  }
  const total = meals.reduce((s, m) => s + m.lines, 0);
  const covered = meals.reduce((s, m) => s + m.covered, 0);
  return { meals, toBuy, coverage: total ? covered / total : 0 };
}

export type DayPlan = { kcal: number; protein_g: number; meals: number };

/** Planned energy and protein per person for one day. Meals without nutrition data add nothing. */
export function plannedDay(
  meals: readonly { day: string; kcal: number | null; protein_g: number | null }[],
  day: string,
): DayPlan {
  const of = meals.filter((m) => m.day === day);
  return {
    kcal: of.reduce((s, m) => s + (m.kcal ?? 0), 0),
    protein_g: of.reduce((s, m) => s + (m.protein_g ?? 0), 0),
    meals: of.length,
  };
}

export type PantryEnergy = {
  kcal: number;
  /** Pantry items with no matching nutrition row: they are not in `kcal`. */
  unknown: number;
};

/** How much energy the pantry holds, from the nutrition table. Items in packs or with no nutrition row are left out. */
export function pantryEnergy(
  items: readonly PantryItem[],
  nutrition: readonly NutritionRow[],
): PantryEnergy {
  let kcal = 0;
  let unknown = 0;
  for (const i of items) {
    if (i.quantity <= 0) continue;
    const n = ingredientNutrition(
      { name: i.name, quantity: i.quantity, unit: i.unit as Unit },
      nutrition,
    );
    if (n) kcal += n.kcal;
    else unknown++;
  }
  return { kcal: Math.round(kcal), unknown };
}

/** How many days of food: pantry energy against what `people` need each day. */
export function foodDays(kcal: number, people: number, goalKcal: number): number {
  const need = people * goalKcal;
  return need > 0 ? Math.round((kcal / need) * 10) / 10 : 0;
}

/**
 * What to buy for the meals already planned from `from` to `to` (inclusive day keys): each meal takes its food from
 * a copy of the pantry in day order, and whatever is short is added up per ingredient.
 */
export function plannedToBuy(
  meals: readonly { day: string; slot: string; recipe_id: string | null; people: number }[],
  recipes: readonly PlanRecipe[],
  items: readonly PantryItem[],
  from: string,
  to: string,
): ToBuy[] {
  const stock: PantryItem[] = items.map((i) => ({ ...i }));
  const order = (s: string) => (["breakfast", "lunch", "dinner"].indexOf(s) + 4) % 4;
  const due = meals
    .filter((m) => m.day >= from && m.day <= to && m.recipe_id)
    .sort((a, b) => a.day.localeCompare(b.day) || order(a.slot) - order(b.slot));
  const toBuy: ToBuy[] = [];
  for (const m of due) {
    const recipe = recipes.find((r) => r.id === m.recipe_id);
    if (!recipe || !recipe.needs.length || recipe.servings <= 0) continue;
    const factor = (m.people > 0 ? m.people : 1) / recipe.servings;
    for (const l of recipe.needs.map((n) => lineStatus(n, stock, factor))) {
      if (l.state === "ok") continue;
      const qty = Math.round(l.short * 1000) / 1000;
      const same = toBuy.find((t) => t.unit === l.need.unit && sameIngredient(t.name, l.need.name));
      if (same) same.quantity = Math.round((same.quantity + qty) * 1000) / 1000;
      else toBuy.push({ name: l.need.name, quantity: qty, unit: l.need.unit });
    }
    for (const c of changesFor(planLines(recipe.needs, stock, factor), stock)) {
      const item = stock.find((i) => i.id === c.id);
      if (item) item.quantity = c.after;
    }
  }
  return toBuy;
}
