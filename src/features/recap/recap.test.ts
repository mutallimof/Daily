import { describe, expect, it } from "vitest";
import { weekBounds, weekRecap } from "./recap";

describe("weekRecap", () => {
  const day = new Date(2026, 11, 10, 12); // Thursday
  it("finds Monday to Sunday", () => {
    const { from, to } = weekBounds(day);
    expect(from.getDate()).toBe(7);
    expect(to.getDate()).toBe(14);
  });
  it("adds up the week", () => {
    const r = weekRecap(
      {
        logs: [
          { id: "a", finished_at: new Date(2026, 11, 8, 18).toISOString() },
          { id: "b", finished_at: new Date(2026, 11, 1, 18).toISOString() },
        ],
        sets: [
          { log_id: "a", done: true, weight_kg: 60, reps: 8 },
          { log_id: "a", done: true, weight_kg: 60, reps: 6 },
          { log_id: "a", done: false, weight_kg: 60, reps: 8 },
          { log_id: "b", done: true, weight_kg: 100, reps: 5 },
        ],
        cooked: [
          { title: "Dal", cooked_at: new Date(2026, 11, 8, 20).toISOString(), undone_at: null },
          { title: "Dal", cooked_at: new Date(2026, 11, 9, 20).toISOString(), undone_at: null },
          { title: "Soup", cooked_at: new Date(2026, 11, 9, 13).toISOString(), undone_at: null },
          { title: "Undone", cooked_at: new Date(2026, 11, 9, 13).toISOString(), undone_at: "x" },
        ],
      },
      day,
    );
    expect(r).toMatchObject({
      workouts: 1,
      sets: 2,
      volume: 840,
      meals: 3,
      topMeal: "Dal",
      activeDays: 2,
    });
  });
});
