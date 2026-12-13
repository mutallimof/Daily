import { describe, expect, it } from "vitest";
import { heatmapWeeks, weekStreaks } from "./heatmap";

describe("heatmapWeeks", () => {
  const today = new Date(2026, 11, 10, 18); // Thursday
  const grid = heatmapWeeks(
    [
      new Date(2026, 11, 8, 9).toISOString(),
      new Date(2026, 11, 8, 19).toISOString(),
      new Date(2026, 11, 1, 9).toISOString(),
    ],
    today,
  );
  it("has 53 weeks of 7 days, Monday first, ending this week", () => {
    expect(grid).toHaveLength(53);
    expect(grid.every((c) => c.length === 7)).toBe(true);
    expect(grid[52]![0]!.day).toBe("2026-12-07");
    expect(grid[52]![1]!.count).toBe(2);
    expect(grid[52]![4]!.future).toBe(true);
  });
  it("counts week streaks", () => {
    expect(weekStreaks(grid)).toEqual({ current: 2, best: 2 });
  });
});
