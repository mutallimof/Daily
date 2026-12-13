import { describe, expect, it } from "vitest";
import { wasteKind, wasteSummary } from "./waste";

const today = new Date(2026, 11, 13, 10);
describe("waste", () => {
  it("removed after the date is wasted", () => {
    expect(wasteKind("2026-12-12", today)).toBe("wasted");
    expect(wasteKind("2026-12-13", today)).toBe("used");
    expect(wasteKind(null, today)).toBe("used");
  });
  it("sums this month only, with cooked meals as used", () => {
    const s = wasteSummary(
      [
        { kind: "wasted", name: "Milk", at: new Date(2026, 11, 2).toISOString() },
        { kind: "wasted", name: "Milk", at: new Date(2026, 11, 5).toISOString() },
        { kind: "used", name: "Rice", at: new Date(2026, 11, 3).toISOString() },
        { kind: "wasted", name: "Old", at: new Date(2026, 10, 30).toISOString() },
      ],
      5,
      today,
    );
    expect(s).toEqual({ used: 6, wasted: 2, score: 75, wastedNames: ["Milk"] });
    expect(wasteSummary([], 0, today).score).toBeNull();
  });
});
