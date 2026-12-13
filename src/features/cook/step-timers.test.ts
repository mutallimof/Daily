import { describe, expect, it } from "vitest";
import { clock, stepTimers } from "./step-timers";

describe("stepTimers", () => {
  it("reads minutes, hours, seconds and ranges", () => {
    expect(stepTimers("Simmer for 10 min, then rest 30 seconds")).toEqual([600, 30]);
    expect(stepTimers("Im Ofen 1,5 Stunden backen")).toEqual([5400]);
    expect(stepTimers("10–12 Minuten kochen")).toEqual([720]);
    expect(stepTimers("Mix everything")).toEqual([]);
  });
  it("formats a clock", () => {
    expect(clock(605)).toBe("10:05");
  });
});
