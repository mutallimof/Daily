import { describe, expect, it } from "vitest";
import type { CookedLog } from "@/features/cook/cooked";
import { parseNutriments } from "@/features/pantry/barcode";
import {
  canGoBack,
  canGoForward,
  eatenAtFor,
  entriesForDay,
  macrosFor,
  openPlans,
  parseTargets,
  parseTypedMeal,
  progressOf,
  scannedAmounts,
  shiftDay,
  slotAt,
  suggestTargets,
  sumEntries,
  targetsOf,
  type FoodRow,
  type MealPlanLike,
} from "./log";

const ME = "u1";
const DAY = new Date("2026-12-14T15:00:00");

let n = 0;
const food = (p: Partial<FoodRow> = {}): FoodRow => ({
  id: `f${++n}`,
  user_id: ME,
  eaten_at: "2026-12-14T12:30:00",
  slot: "lunch",
  source: "restaurant",
  title: "Döner box",
  recipe_id: null,
  plan_id: null,
  barcode: null,
  grams: null,
  portions: null,
  kcal: 850,
  protein_g: 48,
  carbs_g: 70,
  fat_g: 40,
  created_at: "2026-12-14T12:30:00",
  ...p,
});
const cooked = (p: Partial<CookedLog> = {}): CookedLog => ({
  id: `c${++n}`,
  user_id: ME,
  household_id: "h",
  recipe_id: "r-oats",
  title: "Overnight oats",
  servings: 2,
  kcal: 420,
  protein_g: 24,
  carbs_g: 60,
  fat_g: 10,
  portions: 1,
  kcal_missing: 0,
  cooked_at: "2026-12-14T08:00:00",
  removed: [],
  undone_at: null,
  ...p,
});

describe("entriesForDay", () => {
  it("joins the food log and my cooked meals for the day, in meal order", () => {
    const list = entriesForDay(
      [
        food(),
        food({
          slot: "snack",
          source: "barcode",
          title: "Skyr",
          eaten_at: "2026-12-14T10:00:00",
          kcal: 150,
        }),
      ],
      [cooked()],
      ME,
      DAY,
    );
    expect(list.map((e) => [e.title, e.slot, e.source])).toEqual([
      ["Overnight oats", "breakfast", "cooked"],
      ["Döner box", "lunch", "restaurant"],
      ["Skyr", "snack", "barcode"],
    ]);
  });

  it("leaves out other days, undone meals and what someone else in the kitchen cooked", () => {
    const list = entriesForDay(
      [food({ eaten_at: "2026-12-13T12:00:00" })],
      [cooked({ undone_at: "2026-12-14T08:05:00" }), cooked({ user_id: "partner" })],
      ME,
      DAY,
    );
    expect(list).toEqual([]);
  });

  it("adds up, counting a missing macro as nothing", () => {
    const list = entriesForDay(
      [food(), food({ carbs_g: null, fat_g: null, kcal: 100, protein_g: null })],
      [cooked()],
      ME,
      DAY,
    );
    expect(sumEntries(list)).toEqual({ kcal: 1370, protein_g: 72, carbs_g: 130, fat_g: 50 });
  });
});

describe("openPlans", () => {
  const plan = (p: Partial<MealPlanLike>): MealPlanLike => ({
    id: "p1",
    day: "2026-12-14",
    slot: "dinner",
    title: "Chicken rice bowl",
    recipe_id: "r-bowl",
    kcal: 650,
    protein_g: 45,
    ...p,
  });
  it("shows today's planned meals that are not logged yet", () => {
    const plans = [
      plan({}),
      plan({ id: "p2", slot: "breakfast", recipe_id: "r-oats" }),
      plan({ id: "p3", day: "2026-12-15" }),
    ];
    const entries = entriesForDay([], [cooked()], ME, DAY);
    expect(openPlans(plans, entries, DAY).map((p) => p.id)).toEqual(["p1"]);
  });
  it("hides one once it was eaten", () => {
    const entries = entriesForDay(
      [food({ plan_id: "p1", source: "plan", slot: "dinner" })],
      [],
      ME,
      DAY,
    );
    expect(openPlans([plan({ recipe_id: null })], entries, DAY)).toEqual([]);
  });
});

describe("days and slots", () => {
  it("guesses the meal from the time", () => {
    const at = (h: number) => slotAt(new Date(2026, 11, 14, h, 30));
    expect([at(7), at(12), at(16), at(19), at(23), at(2)]).toEqual([
      "breakfast",
      "lunch",
      "snack",
      "dinner",
      "snack",
      "snack",
    ]);
  });
  it("goes back two weeks and not into the future", () => {
    expect(canGoForward(DAY, DAY)).toBe(false);
    expect(canGoForward(shiftDay(DAY, -1), DAY)).toBe(true);
    expect(canGoBack(shiftDay(DAY, -12), DAY)).toBe(true);
    expect(canGoBack(shiftDay(DAY, -13), DAY)).toBe(false);
  });
  it("puts a past day's entry at noon", () => {
    expect(eatenAtFor(DAY, DAY)).toBe(DAY);
    expect(eatenAtFor(shiftDay(DAY, -2), DAY).getHours()).toBe(12);
  });
});

describe("targets", () => {
  it("suggests about 30 kcal per kg, rounded, with protein from weight", () => {
    expect(suggestTargets({ weight_kg: 77 })).toEqual({
      kcal: 2300,
      protein_g: 125,
      carbs_g: 295,
      fat_g: 70,
    });
    expect(suggestTargets({}).kcal).toBe(2000);
    expect(suggestTargets({ weight_kg: 30 }).kcal).toBe(1400);
  });
  it("uses lean mass and training days when there is a body scan", () => {
    // 67.8 kg at 12.8 % fat: lean 59.1 kg → 370 + 21.6 × 59.1 = 1,647 × 1.55 (4 days) = 2,553 → 2,550
    const t = suggestTargets({ weight_kg: 67.8, body_fat_pct: 12.8, sessions_per_week: 4 });
    expect(t.kcal).toBe(2550);
    expect(t.protein_g).toBe(110); // 1.6 g per kg of body weight
    expect(suggestTargets({ weight_kg: 67.8, body_fat_pct: 12.8, sessions_per_week: 2 }).kcal).toBe(
      2250,
    );
  });
  it("macros never go negative and add up to about the energy", () => {
    for (const kcal of [800, 1500, 2300, 4000, 6000]) {
      const m = macrosFor(kcal, 120);
      expect(m.carbs_g).toBeGreaterThanOrEqual(0);
      expect(m.protein_g * 4 + m.carbs_g * 4 + m.fat_g * 9).toBeLessThanOrEqual(kcal + 60);
    }
  });
  it("uses saved targets and fills a missing macro", () => {
    const t = targetsOf({
      kcal_target: 2300,
      protein_target_g: 150,
      carbs_target_g: null,
      fat_target_g: 75,
    });
    expect(t).toMatchObject({ kcal: 2300, protein_g: 150, fat_g: 75, suggested: false });
    expect(t.carbs_g).toBeGreaterThan(0);
    expect(targetsOf(null).suggested).toBe(true);
  });
  it("shows progress, what is left and how much over", () => {
    expect(progressOf(1420, 2300)).toEqual({ share: 1420 / 2300, left: 880, over: 0 });
    expect(progressOf(2500, 2300)).toEqual({ share: 1, left: 0, over: 200 });
    expect(progressOf(10, 0).share).toBe(0);
  });
  it("checks the targets form", () => {
    expect(parseTargets({ kcal: "2300", protein: "150", carbs: "", fat: "75" })).toMatchObject({
      ok: true,
      value: { kcal: 2300, protein_g: 150, fat_g: 75 },
    });
    expect(parseTargets({ kcal: "300", protein: "", carbs: "", fat: "" }).ok).toBe(false);
    expect(parseTargets({ kcal: "2000", protein: "abc", carbs: "", fat: "" }).ok).toBe(false);
  });
});

describe("typed and scanned meals", () => {
  it("needs a name and kcal; macros are optional", () => {
    expect(
      parseTypedMeal({ title: "  Döner   box ", kcal: "850", protein: "48", carbs: "", fat: "" }),
    ).toEqual({
      ok: true,
      value: { title: "Döner box", kcal: 850, protein_g: 48, carbs_g: null, fat_g: null },
    });
    expect(parseTypedMeal({ title: "", kcal: "850", protein: "", carbs: "", fat: "" }).ok).toBe(
      false,
    );
    expect(parseTypedMeal({ title: "Pizza", kcal: "", protein: "", carbs: "", fat: "" }).ok).toBe(
      false,
    );
    expect(
      parseTypedMeal({ title: "Pizza", kcal: "900", protein: "-3", carbs: "", fat: "" }).ok,
    ).toBe(false);
  });
  it("works out a scanned product for the grams eaten", () => {
    const per100 = parseNutriments({
      "energy-kcal_100g": 63,
      proteins_100g: 11,
      carbohydrates_100g: 4,
      fat_100g: "0,2",
    });
    expect(per100).toEqual({ kcal: 63, protein_g: 11, carbs_g: 4, fat_g: 0.2 });
    expect(scannedAmounts(per100!, 150)).toMatchObject({
      kcal: 95,
      protein_g: 16.5,
      carbs_g: 6,
      fat_g: 0.3,
    });
  });
  it("turns kJ into kcal and skips products without energy", () => {
    expect(parseNutriments({ "energy-kj_100g": 418.4 })?.kcal).toBe(100);
    expect(parseNutriments({ proteins_100g: 3 })).toBeNull();
    expect(parseNutriments(null)).toBeNull();
  });
});
