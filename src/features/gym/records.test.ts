import { describe, expect, it } from "vitest";
import { newRecords, personalRecords } from "./records";

const dates = new Map([
  ["l1", "2026-11-01"],
  ["l2", "2026-12-01"],
]);
describe("personalRecords", () => {
  it("keeps the heaviest done set per exercise", () => {
    const prs = personalRecords(
      [
        { exercise_id: "bench", log_id: "l1", weight_kg: 60, reps: 8, done: true },
        { exercise_id: "bench", log_id: "l2", weight_kg: 62.5, reps: 5, done: true },
        { exercise_id: "bench", log_id: "l2", weight_kg: 70, reps: 1, done: false },
        { exercise_id: "squat", log_id: "l1", weight_kg: 80, reps: 5, done: true },
        { exercise_id: "squat", log_id: "l2", weight_kg: 80, reps: 6, done: true },
        { exercise_id: "plank", log_id: "l2", weight_kg: null, reps: 1, done: true },
      ],
      dates,
    );
    expect(prs).toEqual([
      { exerciseId: "squat", weight: 80, reps: 6, date: "2026-12-01" },
      { exerciseId: "bench", weight: 62.5, reps: 5, date: "2026-12-01" },
    ]);
  });
});

describe("newRecords", () => {
  it("finds sets that beat the last best", () => {
    const prev = new Map([
      ["bench", 60],
      ["row", 50],
    ]);
    const performed = [
      { exerciseId: "bench", sets: [{ done: true, weight: 62.5 }] },
      {
        exerciseId: "row",
        sets: [
          { done: false, weight: 70 },
          { done: true, weight: 50 },
        ],
      },
      { exerciseId: "curl", sets: [{ done: true, weight: 20 }] },
    ];
    expect(newRecords(performed, prev)).toEqual(["bench"]);
  });
});
