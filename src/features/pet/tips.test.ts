import { describe, expect, it } from "vitest";
import { hatFor, petTips, type TipInput } from "./tips";

const base: TipInput = {
  today: new Date(2026, 5, 10, 9),
  items: [],
  weekDone: 0,
  perWeek: 3,
  workedOutToday: false,
  nextSession: null,
  shopping: 0,
  birthday: null,
};

describe("petTips", () => {
  it("warns about food going off, soonest first", () => {
    const tips = petTips({
      ...base,
      items: [
        { id: "a", name: "Milk", expires_on: "2026-06-11", quantity: 1 },
        { id: "b", name: "Spinach", expires_on: "2026-06-09", quantity: 1 },
        { id: "c", name: "Rice", expires_on: "2026-07-01", quantity: 1 },
        { id: "d", name: "Empty", expires_on: "2026-06-10", quantity: 0 },
      ],
    });
    expect(tips.map((t) => t.text)).toEqual(["Spinach has gone off", "Milk expires tomorrow"]);
    expect(tips[0]!.mood).toBe("sniff");
    expect(tips[0]!.href).toBe("/pantry?item=b");
  });
  it("says rest day once the week goal is met, else the next session", () => {
    expect(petTips({ ...base, weekDone: 3 }).map((t) => t.id)).toEqual(["rest"]);
    expect(petTips({ ...base, nextSession: "Legs" })[0]!.text).toBe("Legs is next. Ready?");
    expect(petTips({ ...base, nextSession: "Legs", workedOutToday: true })).toEqual([]);
  });
  it("mentions the list and birthdays", () => {
    expect(petTips({ ...base, shopping: 2, birthday: "06-10" }).map((t) => t.id)).toEqual([
      "birthday",
      "shopping",
    ]);
  });
});

describe("hatFor", () => {
  it("party on the birthday, beanie in winter", () => {
    expect(hatFor(new Date(2026, 5, 10), "06-10")).toBe("party");
    expect(hatFor(new Date(2026, 11, 13), null)).toBe("beanie");
    expect(hatFor(new Date(2026, 6, 1), null)).toBeNull();
  });
});
