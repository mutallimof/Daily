import { describe, expect, it } from "vitest";
import type { LineStatus } from "./can-cook";
import { estimateMinutes, filterRecipes, stockOf } from "./recipe-filter";

const line = (state: LineStatus["state"]): LineStatus =>
  ({
    need: { name: "x", quantity: 1, unit: "pcs" },
    state,
    have: 0,
    short: 0,
    items: [],
    loose: false,
  }) as unknown as LineStatus;
const entry = (title: string, states: LineStatus["state"][], minutes = 30) => ({
  recipe: { title },
  lines: states.map(line),
  minutes,
});

describe("estimateMinutes", () => {
  it("adds the times the steps name and a few minutes for the rest", () => {
    expect(estimateMinutes(["Boil pasta 10 min", "Mix", "Bake 20 Minuten"])).toBe(34);
    expect(estimateMinutes(["Simmer for 1 hour"])).toBe(60);
    expect(estimateMinutes([])).toBe(0);
  });
});

describe("filterRecipes", () => {
  const all = [
    entry("B", ["ok", "missing"]),
    entry("A", ["ok", "ok"], 10),
    entry("C", ["missing", "missing", "missing"]),
    entry("D", []),
  ];
  it("sorts by how much is in the pantry", () => {
    expect(filterRecipes(all, "all").map((e) => e.recipe.title)).toEqual(["A", "B", "C", "D"]);
  });
  it("filters", () => {
    expect(filterRecipes(all, "now").map((e) => e.recipe.title)).toEqual(["A"]);
    expect(filterRecipes(all, "almost").map((e) => e.recipe.title)).toEqual(["B"]);
    expect(filterRecipes(all, "quick").map((e) => e.recipe.title)).toEqual(["A"]);
  });
  it("counts stock", () => {
    expect(stockOf(all[0]!.lines)).toEqual({ have: 1, total: 2 });
  });
});
