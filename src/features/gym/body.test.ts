import { describe, expect, it } from "vitest";
import { changeOf, latestScan, leanMass, nextScan, scanValue, type ScanLog } from "./body";

const logs: ScanLog[] = [
  { date: "2026-11-16", weight_kg: 69.1, body_fat_pct: 11.3, muscle_kg: 33.8, water_pct: 60.2 },
  { date: "2026-11-25", weight_kg: 68.5 },
  { date: "2026-11-30", weight_kg: 69.1, body_fat_pct: 11.3, muscle_kg: 33.8, water_pct: 60.0 },
  { date: "2026-12-14", weight_kg: 67.8, body_fat_pct: 12.8, muscle_kg: 33.5, water_pct: 61.8 },
];

describe("scans", () => {
  it("finds the latest scan and the change since the one before", () => {
    expect(latestScan(logs)?.date).toBe("2026-12-14");
    expect(changeOf(logs, "body_fat_pct")).toEqual({ value: 12.8, delta: 1.5, date: "2026-12-14" });
    expect(changeOf(logs, "muscle_kg")?.delta).toBe(-0.3);
    expect(changeOf(logs, "weight_kg")?.delta).toBe(-1.3);
    expect(changeOf([{ date: "2026-12-14", weight_kg: 70 }], "water_pct")).toBeNull();
  });
  it("works out lean mass", () => {
    expect(leanMass(67.8, 12.8)).toBe(59.1);
  });
  it("checks form values", () => {
    expect(scanValue("12,8", 2, 70)).toBe(12.8);
    expect(scanValue("", 2, 70)).toBeNull();
    expect(scanValue("95", 2, 70)).toBe("bad");
  });
});

describe("next scan", () => {
  const today = new Date("2026-12-14T18:00:00");
  it("moves to the first gym day after it is due", () => {
    // last scan 14 Dec + 14 days = 28 Dec; gym on 29 Dec
    expect(
      nextScan({ logs, everyDays: 14, picked: null, gymDays: ["2026-12-16", "2026-12-29"], today }),
    ).toEqual({
      date: "2026-12-29",
      why: "gym",
    });
  });
  it("keeps the due date when no gym day is near", () => {
    expect(nextScan({ logs, everyDays: 14, picked: null, gymDays: ["2027-02-01"], today })).toEqual(
      {
        date: "2026-12-28",
        why: "due",
      },
    );
  });
  it("uses a picked date, but not one in the past", () => {
    expect(nextScan({ logs, everyDays: 14, picked: "2026-12-20", gymDays: [], today }).why).toBe(
      "picked",
    );
    expect(nextScan({ logs, everyDays: 14, picked: "2026-12-01", gymDays: [], today }).date).toBe(
      "2026-12-28",
    );
  });
  it("is due now when there was never a scan, or the next gym day", () => {
    expect(nextScan({ logs: [], everyDays: 14, picked: null, gymDays: [], today }).date).toBe(
      "2026-12-14",
    );
    expect(
      nextScan({ logs: [], everyDays: 14, picked: null, gymDays: ["2026-12-16"], today }),
    ).toEqual({
      date: "2026-12-16",
      why: "gym",
    });
  });
});
