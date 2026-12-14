import { describe, expect, it } from "vitest";
import { mealTonight, nextStep, setupSteps, shoppingLine, soonLabel } from "./today";

describe("setup guide", () => {
  it("shows the first step not done, and nothing when all are done", () => {
    const steps = setupSteps({ sessions: 2, items: 0, recipes: 0, targetsSet: false, weighIns: 1 });
    expect(nextStep(steps)).toMatchObject({ n: 2, key: "fridge", to: "/pantry" });
    expect(
      nextStep(setupSteps({ sessions: 1, items: 1, recipes: 1, targetsSet: true, weighIns: 1 })),
    ).toBeNull();
  });
});

describe("mealTonight", () => {
  const base = {
    today: "2026-12-14",
    me: "me",
    members: new Map([["sheb", "Şəbnəm"]]),
    ingredients: [
      { recipe_id: "r1", name: "Rice" },
      { recipe_id: "r1", name: "Chicken breast" },
      { recipe_id: "r1", name: "Lemon" },
    ],
    pantry: [
      { name: "Basmati rice", quantity: 1 },
      { name: "Chicken breast", quantity: 600 },
      { name: "Lemon", quantity: 0 },
    ],
    meals: [
      {
        day: "2026-12-14",
        slot: "dinner",
        title: "Chicken rice bowl",
        recipe_id: "r1",
        cook_user_id: "sheb",
      },
      { day: "2026-12-14", slot: "lunch", title: "Leftovers", recipe_id: null, cook_user_id: "me" },
      { day: "2026-12-15", slot: "dinner", title: "Plov", recipe_id: null },
    ],
  };
  it("shows lunch before 15:00 and dinner after", () => {
    expect(mealTonight({ ...base, now: new Date("2026-12-14T11:00:00") })).toMatchObject({
      slot: "lunch",
      cook: "You",
    });
    expect(mealTonight({ ...base, now: new Date("2026-12-14T18:00:00") })).toEqual({
      slot: "dinner",
      title: "Chicken rice bowl",
      cook: "Şəbnəm",
      have: 2,
      total: 3,
    });
  });
  it("is empty without a meal today", () => {
    expect(
      mealTonight({ ...base, today: "2026-12-16", now: new Date("2026-12-16T18:00:00") }),
    ).toBeNull();
  });
});

it("words the small facts", () => {
  expect(soonLabel("Milk", 1)).toBe("Milk · tomorrow");
  expect(soonLabel("Eggs", 0)).toBe("Eggs · today");
  expect(soonLabel("Spinach", 2)).toBe("Spinach · 2 days");
  expect(
    shoppingLine([
      { name: "Eggs", done: false },
      { name: "Rice", done: false },
      { name: "Milk", done: true },
      { name: "Lemons", done: false },
      { name: "Salt", done: false },
    ]),
  ).toBe("Eggs, Rice, Lemons +1");
  expect(shoppingLine([])).toBe("Nothing to buy");
});
