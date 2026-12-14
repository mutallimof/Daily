import { describe, expect, it } from "vitest";
import {
  epley1RM,
  estimateWeight,
  latestBest,
  roundDown,
  toHistory,
  weightForReps,
  type ExerciseInfo,
  type HistorySet,
} from "./estimate";

const lib: ExerciseInfo[] = [
  { id: "bb-bench", name: "Bench press", family: "flat-press", equipment: "barbell" },
  { id: "db-bench", name: "Flat dumbbell press", family: "flat-press", equipment: "dumbbell" },
  { id: "m-chest", name: "Machine chest press", family: "flat-press", equipment: "machine" },
  { id: "pulldown", name: "Lat pulldown", family: "vertical-pull", equipment: "cable" },
  { id: "pulldown-cg", name: "Close-grip pulldown", family: "vertical-pull", equipment: "cable" },
  { id: "shrug", name: "Dumbbell shrug", family: "shrug", equipment: "dumbbell" },
  { id: "squat", name: "Back squat", family: "squat", equipment: "barbell" },
  {
    id: "incline-db",
    name: "Incline dumbbell press",
    family: "incline-press",
    equipment: "dumbbell",
    muscle_group: "chest",
  },
  {
    id: "db-fly",
    name: "Dumbbell fly",
    family: "fly",
    equipment: "dumbbell",
    muscle_group: "chest",
  },
  { id: "cable-fly", name: "Cable fly", family: "fly", equipment: "cable", muscle_group: "chest" },
];
const set = (p: Partial<HistorySet>): HistorySet => ({
  exercise_id: "pulldown",
  weight_kg: 45,
  reps: 10,
  done: true,
  date: "2026-12-12",
  ...p,
});

describe("formulas", () => {
  it("Epley goes both ways", () => {
    expect(epley1RM(100, 10)).toBeCloseTo(133.33, 1);
    expect(weightForReps(epley1RM(100, 10), 10)).toBeCloseTo(100, 5);
  });
  it("rounds down to weights a gym has", () => {
    expect(roundDown(47.4, "cable")).toBe(45);
    expect(roundDown(9.7, "dumbbell")).toBe(9);
    expect(roundDown(17.9, "dumbbell")).toBe(16);
    expect(roundDown(0, "barbell")).toBe(0);
  });
});

describe("latestBest", () => {
  it("uses the last day, finished sets of up to 12 reps only", () => {
    const h = [
      set({ date: "2026-12-01", weight_kg: 60, reps: 10 }),
      set({ weight_kg: 40, reps: 12 }),
      set({ weight_kg: 45, reps: 10 }),
      set({ weight_kg: 50, reps: 3, done: false }),
      set({ weight_kg: 30, reps: 20 }),
    ];
    expect(latestBest(h, "pulldown")).toMatchObject({ weight: 45, reps: 10, date: "2026-12-12" });
  });
});

describe("estimateWeight", () => {
  const pulldown = lib.find((e) => e.id === "pulldown")!;
  it("uses your own last workout first", () => {
    // 45 × 10 → 1RM 60 → 8 reps: 47.4 → 45 kg
    const e = estimateWeight(pulldown, 8, [set({ weight_kg: 45, reps: 10 })], lib);
    expect(e).toMatchObject({ weight: 45, kind: "history" });
    expect(e?.basis).toMatch(/45 kg × 10/);
  });

  it("carries a barbell press over to dumbbells (40 % each, 10 % safety)", () => {
    const h = [set({ exercise_id: "bb-bench", weight_kg: 80, reps: 8 })];
    const e = estimateWeight(
      lib.find((x) => x.id === "db-bench")!,
      10,
      h,
      lib,
    );
    // 1RM 101.3 × 0.4 × 0.9 = 36.5 → for 10 reps 27.4 → 26 kg per dumbbell
    expect(e).toMatchObject({ weight: 26, kind: "related" });
    expect(e?.basis).toMatch(/Bench press/);
  });

  it("uses a similar exercise with the same equipment", () => {
    const h = [set({ exercise_id: "pulldown", weight_kg: 50, reps: 10 })];
    const e = estimateWeight(
      lib.find((x) => x.id === "pulldown-cg")!,
      10,
      h,
      lib,
    );
    expect(e).toMatchObject({ weight: 45, kind: "related" });
  });

  it("does not guess machines from free weights, nor across movements", () => {
    const h = [
      set({ exercise_id: "bb-bench", weight_kg: 80, reps: 8 }),
      set({ exercise_id: "squat", weight_kg: 100, reps: 5 }),
    ];
    expect(
      estimateWeight(
        lib.find((x) => x.id === "m-chest")!,
        10,
        h,
        lib,
      ),
    ).toBeNull();
    expect(
      estimateWeight(
        lib.find((x) => x.id === "shrug")!,
        10,
        h,
        lib,
      ),
    ).toBeNull();
  });

  it("gives a rough guess for a new movement of the same muscles and equipment, and says to test first", () => {
    const h = [set({ exercise_id: "incline-db", weight_kg: 14, reps: 11 })];
    const e = estimateWeight(
      lib.find((x) => x.id === "db-fly")!,
      12,
      h,
      lib,
    );
    // 1RM 19.1 × 0.7 = 13.4 → for 12 reps 9.6 → 9 kg
    expect(e).toMatchObject({ weight: 9, kind: "rough" });
    expect(e?.basis).toMatch(/test set/);
    // other equipment: no guess
    expect(
      estimateWeight(
        lib.find((x) => x.id === "cable-fly")!,
        12,
        h,
        lib,
      ),
    ).toBeNull();
  });

  it("never estimates from sets that were not finished or had no weight", () => {
    const h = [set({ done: false }), set({ weight_kg: null }), set({ weight_kg: 0 })];
    expect(estimateWeight(pulldown, 8, h, lib)).toBeNull();
  });
});

it("turns records rows into dated history", () => {
  const h = toHistory(
    [
      { exercise_id: "a", log_id: "l1", weight_kg: 10, reps: 8, done: true },
      { exercise_id: "a", log_id: "gone", weight_kg: 10, reps: 8, done: true },
    ],
    new Map([["l1", "2026-12-01"]]),
  );
  expect(h).toEqual([
    { exercise_id: "a", log_id: "l1", weight_kg: 10, reps: 8, done: true, date: "2026-12-01" },
  ]);
});
