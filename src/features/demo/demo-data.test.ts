import { describe, expect, it } from "vitest";
import {
  DEMO_ITEMS,
  DEMO_PLAN,
  DEMO_RECIPES,
  progressWeight,
  topReps,
  weightTrend,
  workoutDays,
} from "./demo-data";
import { isBuiltinCategory } from "@/features/pantry/categories";

describe("demo data", () => {
  it("uses real categories and planned recipes exist", () => {
    for (const i of DEMO_ITEMS) expect(isBuiltinCategory(i.category)).toBe(true);
    const titles = new Set(DEMO_RECIPES.map((r) => r.title));
    for (const [, , t] of DEMO_PLAN) expect(titles.has(t)).toBe(true);
  });
  it("has workout days in the past, about three a week", () => {
    const today = new Date(2026, 11, 13, 9); // Sunday
    const days = workoutDays(today);
    expect(days.every((d) => d < today)).toBe(true);
    expect(days.length).toBeGreaterThanOrEqual(20);
    expect(days.map((d) => d.getTime())).toEqual(
      [...days.map((d) => d.getTime())].sort((a, b) => a - b),
    );
  });
  it("progresses weights and reads reps", () => {
    expect(progressWeight(40, 0)).toBe(34);
    expect(progressWeight(40, 1)).toBe(42);
    expect(topReps("8-10")).toBe(10);
    expect(topReps("12")).toBe(12);
    expect(topReps("45 s")).toBeNull();
    expect(weightTrend(new Date(2026, 11, 13))).toHaveLength(8);
  });
});
