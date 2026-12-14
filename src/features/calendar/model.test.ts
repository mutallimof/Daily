import { describe, expect, it } from "vitest";
import type { CookedLog } from "@/features/cook/cooked";
import type { FoodRow } from "@/features/food/log";
import {
  buildDays,
  dayDots,
  dayXp,
  hasDoneWorkout,
  monthDays,
  occurrences,
  parseEntry,
  weekStart,
  type CalendarEvent,
  type CalendarInput,
} from "./model";

const ME = "me";
const SHEB = "sheb";
const ev = (p: Partial<CalendarEvent>): CalendarEvent => ({
  id: "e1",
  user_id: ME,
  household_id: "h",
  category: "work",
  title: "Work",
  date: "2026-12-14",
  start_time: "09:00:00",
  end_time: "17:00:00",
  repeat: "none",
  repeat_until: null,
  note: null,
  shared: false,
  created_at: "2026-12-01T00:00:00Z",
  ...p,
});
const food = (p: Partial<FoodRow>): FoodRow => ({
  id: "f1",
  user_id: ME,
  eaten_at: "2026-12-14T12:30:00",
  slot: "lunch",
  source: "restaurant",
  title: "Döner box",
  recipe_id: null,
  plan_id: null,
  barcode: null,
  grams: null,
  portions: null,
  kcal: 850,
  protein_g: 48,
  carbs_g: null,
  fat_g: null,
  created_at: "2026-12-14T12:30:00",
  ...p,
});
const cooked = (p: Partial<CookedLog>): CookedLog => ({
  id: "c1",
  user_id: ME,
  household_id: "h",
  recipe_id: "r1",
  title: "Oats",
  servings: 1,
  kcal: 400,
  protein_g: 20,
  carbs_g: null,
  fat_g: null,
  portions: 1,
  kcal_missing: 0,
  cooked_at: "2026-12-14T08:00:00",
  removed: [],
  undone_at: null,
  ...p,
});

const base = (p: Partial<CalendarInput> = {}): CalendarInput => ({
  from: "2026-12-13",
  to: "2026-12-19",
  me: ME,
  events: [],
  scheduled: [],
  sessions: [
    { id: "push", name: "Push day", exercises: 5 },
    { id: "pull", name: "Pull A", exercises: 7 },
  ],
  logs: [],
  meals: [],
  food: [],
  cooked: [],
  members: new Map([
    [ME, "Fikrat"],
    [SHEB, "Şəbnəm"],
  ]),
  scanDate: null,
  ...p,
});

describe("dates", () => {
  it("finds Monday and the month grid", () => {
    expect(weekStart("2026-12-14")).toBe("2026-12-14");
    expect(weekStart("2026-12-13")).toBe("2026-12-07");
    const grid = monthDays("2026-12-14");
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2026-11-30");
  });
  it("repeats on weekdays or weekly, until an end", () => {
    const work = { date: "2026-12-14", repeat: "weekdays", repeat_until: null };
    expect(occurrences(work, "2026-12-13", "2026-12-20")).toEqual([
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
    ]);
    expect(
      occurrences(
        { date: "2026-12-01", repeat: "weekly", repeat_until: null },
        "2026-12-13",
        "2026-12-31",
      ),
    ).toEqual(["2026-12-15", "2026-12-22", "2026-12-29"]);
    expect(
      occurrences({ ...work, repeat_until: "2026-12-15" }, "2026-12-13", "2026-12-20"),
    ).toHaveLength(2);
    expect(occurrences({ ...work, repeat: "none" }, "2026-12-15", "2026-12-20")).toEqual([]);
  });
});

describe("buildDays", () => {
  it("shows a workout done without a plan, with a check and its XP", () => {
    const days = buildDays(
      base({
        logs: [
          {
            id: "l1",
            session_id: "pull",
            session_name: "Pull A",
            started_at: "2026-12-14T01:58:00",
            finished_at: "2026-12-14T02:51:00",
          },
        ],
      }),
    );
    const mon = days.get("2026-12-14")!;
    expect(mon[0]).toMatchObject({
      kind: "workout",
      title: "Pull A",
      done: true,
      detail: "Done · 53 min",
      xp: 50,
    });
    expect(hasDoneWorkout(mon)).toBe(true);
  });

  it("shows a planned workout once, as done, when it was done that day", () => {
    const days = buildDays(
      base({
        scheduled: [
          { id: "s1", date: "2026-12-14", session_id: "push" },
          { id: "s2", date: "2026-12-16", session_id: "push" },
        ],
        logs: [
          {
            id: "l1",
            session_id: "push",
            session_name: "Push day",
            started_at: "2026-12-14T18:00:00",
            finished_at: "2026-12-14T18:50:00",
          },
        ],
      }),
    );
    expect(days.get("2026-12-14")!.filter((i) => i.kind === "workout")).toHaveLength(1);
    expect(days.get("2026-12-16")![0]).toMatchObject({
      title: "Push day",
      done: false,
      detail: "5 exercises",
    });
  });

  it("shows planned meals with who cooks, and hides one that was eaten", () => {
    const days = buildDays(
      base({
        meals: [
          {
            id: "m1",
            day: "2026-12-14",
            slot: "dinner",
            title: "Chicken rice bowl",
            people: 2,
            recipe_id: "r9",
            kcal: 650,
            cook_user_id: SHEB,
          },
          {
            id: "m2",
            day: "2026-12-14",
            slot: "breakfast",
            title: "Oats",
            people: 1,
            recipe_id: "r1",
            kcal: 400,
            cook_user_id: ME,
          },
        ],
        cooked: [cooked({})],
        food: [food({})],
      }),
    );
    const mon = days.get("2026-12-14")!;
    expect(mon.map((i) => i.title)).toEqual([
      "Breakfast · Oats",
      "Lunch · Döner box",
      "Dinner · Chicken rice bowl",
    ]);
    expect(mon[0]).toMatchObject({ done: true, xp: 20 });
    expect(mon[1]).toMatchObject({ done: true, xp: 0, detail: "850 kcal · logged" });
    expect(mon[2]).toMatchObject({ done: false, cook: "Şəbnəm", detail: "Şəbnəm cooks · for 2" });
    expect(dayXp(mon)).toEqual({ earned: 20, open: 20 });
  });

  it("shows your entries with repeats, kitchen entries with who shared them, notes last", () => {
    const days = buildDays(
      base({
        events: [
          ev({ repeat: "weekdays" }),
          ev({
            id: "e2",
            user_id: SHEB,
            category: "friends",
            title: "Dinner at Onur",
            date: "2026-12-14",
            start_time: "21:30:00",
            end_time: null,
            shared: true,
          }),
          ev({
            id: "e3",
            category: "note",
            title: "Gym",
            note: "Shoulder felt tight",
            start_time: null,
            end_time: null,
          }),
        ],
        scanDate: "2026-12-14",
      }),
    );
    const mon = days.get("2026-12-14")!;
    expect(mon.map((i) => i.kind)).toEqual(["scan", "event", "event", "note"]);
    expect(mon[1]).toMatchObject({
      title: "Work",
      time: "09:00",
      detail: "until 17:00 · repeats weekdays",
    });
    expect(mon[2]).toMatchObject({
      title: "Dinner at Onur",
      fromKitchen: true,
      detail: "from Şəbnəm",
    });
    expect(mon[3]!.title).toBe("Gym: Shoulder felt tight");
    expect(days.get("2026-12-19")!).toEqual([]);
    expect(dayDots(mon)).toEqual(["event", "scan", "note"]);
  });
});

describe("parseEntry", () => {
  const d = {
    category: "work" as const,
    title: " Work ",
    date: "2026-12-14",
    start: "09:00",
    end: "17:00",
    repeat: "weekdays" as const,
    note: "",
    shared: false,
  };
  it("accepts a good entry", () => {
    expect(parseEntry(d)).toEqual({
      ok: true,
      value: {
        category: "work",
        title: "Work",
        date: "2026-12-14",
        start_time: "09:00",
        end_time: "17:00",
        repeat: "weekdays",
        note: null,
        shared: false,
      },
    });
  });
  it("rejects bad times and empty titles", () => {
    expect(parseEntry({ ...d, end: "08:00" }).ok).toBe(false);
    expect(parseEntry({ ...d, start: "" }).ok).toBe(false);
    expect(parseEntry({ ...d, start: "25:00" }).ok).toBe(false);
    expect(parseEntry({ ...d, title: "  " }).ok).toBe(false);
  });
  it("lets a note be just the text", () => {
    expect(
      parseEntry({ ...d, category: "note", title: "", note: "Buy protein", start: "", end: "" }),
    ).toMatchObject({
      ok: true,
      value: { title: "Note", note: "Buy protein" },
    });
  });
});
