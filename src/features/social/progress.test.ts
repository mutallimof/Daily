import { describe, expect, it } from "vitest";
import {
  joinGoals,
  levelShare,
  nicknameError,
  parseGoals,
  readProgress,
  toggleGoal,
} from "./progress";

describe("progress", () => {
  it("reads the database answer", () => {
    const p = readProgress({
      xp: 150,
      level: 2,
      level_start: 100,
      next_level: 300,
      streak: 4,
      workouts: 3,
      meals: 0,
      weigh_ins: 0,
    });
    expect(p?.level).toBe(2);
    expect(levelShare(p!)).toBe(0.25);
    expect(readProgress(null)).toBeNull();
    expect(readProgress({ error: "x" })).toBeNull();
  });
});

describe("goals", () => {
  it("keeps up to three, as one text", () => {
    expect(parseGoals("Legs, General fitness")).toEqual(["Legs", "General fitness"]);
    expect(parseGoals(null)).toEqual([]);
    expect(toggleGoal(["Legs"], "Legs")).toEqual([]);
    expect(toggleGoal(["A", "B", "C"], "D")).toEqual(["B", "C", "D"]);
    expect(joinGoals(["Legs", "Bigger arms"])).toBe("Legs, Bigger arms");
  });
});

describe("nicknames", () => {
  it("checks the same rule as the database", () => {
    expect(nicknameError("shabnam")).toBeNull();
    expect(nicknameError("@sh_ab.nam")).toBeNull();
    expect(nicknameError("ab")).toBe("At least 3 characters");
    expect(nicknameError("no spaces")).toBe("Only letters, numbers, _ and .");
  });
});
