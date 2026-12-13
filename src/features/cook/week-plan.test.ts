import { describe, expect, it } from "vitest";
import { item } from "@/features/pantry/fixtures";
import type { Need } from "./can-cook";
import type { NutritionRow } from "./nutrition";
import {
  addDays,
  dayKeyOf,
  foodDays,
  pantryEnergy,
  planWeek,
  plannedDay,
  plannedToBuy,
  takenKey,
  type PlanRecipe,
} from "./week-plan";

const today = new Date("2026-03-09T12:00:00");
const need = (name: string, quantity: number, unit: Need["unit"]): Need => ({
  name,
  quantity,
  unit,
});
const nutrition: NutritionRow[] = [
  { name: "Rice", basis: "100g", kcal: 130, protein_g: 2.7 },
  { name: "Lentils", basis: "100g", kcal: 116, protein_g: 9 },
  { name: "Eggs", basis: "piece", kcal: 78, protein_g: 6 },
];
const dal: PlanRecipe = {
  id: "dal",
  title: "Dal",
  servings: 2,
  needs: [need("Lentils", 200, "g"), need("Rice", 200, "g")],
};
const omelette: PlanRecipe = {
  id: "omelette",
  title: "Omelette",
  servings: 2,
  needs: [need("Eggs", 4, "pieces"), need("Cheese", 100, "g")],
};

const stock = [
  item({ id: "r", name: "Rice", quantity: 1, unit: "kg" }),
  item({ id: "l", name: "Lentils", quantity: 400, unit: "g" }),
  item({ id: "e", name: "Eggs", quantity: 6, unit: "pieces" }),
];
const base = {
  recipes: [dal, omelette],
  items: stock,
  nutrition,
  start: today,
  days: 3,
  people: 2,
  slots: ["dinner"] as const,
  today,
};

describe("planWeek", () => {
  it("plans one meal per day and slot, in order", () => {
    const plan = planWeek(base);
    expect(plan.meals.map((m) => m.day)).toEqual(["2026-03-09", "2026-03-10", "2026-03-11"]);
    expect(plan.meals.every((m) => m.slot === "dinner")).toBe(true);
  });

  it("prefers the recipe the pantry covers", () => {
    expect(planWeek({ ...base, days: 1 }).meals[0]?.recipeId).toBe("dal");
  });

  it("does not count the same food twice: the second dal needs more lentils than are left", () => {
    const plan = planWeek({ ...base, days: 3, recipes: [dal] });
    expect(plan.meals[0]?.missing).toEqual([]);
    expect(plan.meals[1]?.missing).toEqual([]);
    // 400 g of lentils feed two dals for two people; the third has none left
    expect(plan.meals[2]?.missing.map((m) => m.name)).toContain("Lentils");
  });

  it("adds up what is missing over the whole plan", () => {
    const plan = planWeek({ ...base, days: 3, recipes: [dal] });
    expect(plan.toBuy.find((t) => t.name === "Lentils")?.quantity).toBe(200);
    expect(plan.coverage).toBeLessThan(1);
  });

  it("scales the recipe to the number of people and reports energy per person", () => {
    const plan = planWeek({ ...base, days: 1, people: 4 });
    const dal4 = plan.meals[0];
    expect(dal4?.people).toBe(4);
    // 400 g lentils and 400 g rice for 4 people: (4 x 116 + 4 x 130) / 4 people
    expect(dal4?.kcal).toBe(246);
  });

  it("leaves days and slots that are already taken alone", () => {
    const plan = planWeek({ ...base, days: 2, taken: new Set([takenKey("2026-03-09", "dinner")]) });
    expect(plan.meals.map((m) => m.day)).toEqual(["2026-03-10"]);
  });

  it("plans nothing when there are no usable recipes", () => {
    expect(planWeek({ ...base, recipes: [] })).toEqual({ meals: [], toBuy: [], coverage: 0 });
  });

  it("varies the meals when the recipe book allows it", () => {
    const rich = [...stock, item({ id: "c", name: "Cheese", quantity: 500, unit: "g" })];
    const plan = planWeek({ ...base, items: rich, days: 2 });
    expect(new Set(plan.meals.map((m) => m.recipeId)).size).toBe(2);
  });
});

describe("plannedDay", () => {
  it("adds the meals of one day", () => {
    const meals = [
      { day: "2026-03-09", kcal: 400, protein_g: 20 },
      { day: "2026-03-09", kcal: null, protein_g: null },
      { day: "2026-03-10", kcal: 900, protein_g: 40 },
    ];
    expect(plannedDay(meals, "2026-03-09")).toEqual({ kcal: 400, protein_g: 20, meals: 2 });
  });
});

describe("pantryEnergy and foodDays", () => {
  it("adds the energy of the pantry and counts what has no data", () => {
    const e = pantryEnergy(
      [...stock, item({ id: "x", name: "Mystery", quantity: 1, unit: "pack" })],
      nutrition,
    );
    // 1000 g rice 1300 + 400 g lentils 464 + 6 eggs 468
    expect(e).toEqual({ kcal: 2232, unknown: 1 });
  });

  it("turns energy into days of food", () => {
    expect(foodDays(8000, 2, 2000)).toBe(2);
    expect(foodDays(8000, 0, 2000)).toBe(0);
  });
});

describe("dates", () => {
  it("keeps local days", () => {
    expect(dayKeyOf(addDays(today, 3))).toBe("2026-03-12");
  });
});

describe("plannedToBuy", () => {
  it("adds up what the planned meals still need, using the pantry in day order", () => {
    const meals = [
      { day: "2026-03-11", slot: "dinner", recipe_id: "dal", people: 2 },
      { day: "2026-03-10", slot: "dinner", recipe_id: "dal", people: 2 },
      { day: "2026-03-10", slot: "lunch", recipe_id: "omelette", people: 2 },
      { day: "2026-03-20", slot: "dinner", recipe_id: "omelette", people: 2 },
    ];
    const buy = plannedToBuy(meals, [dal, omelette], stock, "2026-03-09", "2026-03-15");
    // lentils: 400 g covers both dals; cheese: none in stock
    expect(buy).toEqual([{ name: "Cheese", quantity: 100, unit: "g" }]);
  });
  it("counts the shortfall once stock runs out", () => {
    const meals = [1, 2, 3].map((d) => ({
      day: `2026-03-1${d}`,
      slot: "dinner",
      recipe_id: "dal",
      people: 2,
    }));
    expect(plannedToBuy(meals, [dal], stock, "2026-03-10", "2026-03-16")).toEqual([
      { name: "Lentils", quantity: 200, unit: "g" },
    ]);
  });
});
