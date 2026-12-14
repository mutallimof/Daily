import { describe, expect, it } from "vitest";
import { cleanProposals } from "./proposals";

const ctx = {
  from: "2026-12-15",
  to: "2026-12-21",
  sessions: [
    { id: "push", name: "Push day" },
    { id: "pull", name: "Pull A" },
  ],
  recipes: [{ id: "r1", title: "Chicken rice bowl" }],
  scheduled: [{ date: "2026-12-16", session_id: "push" }],
  meals: [{ day: "2026-12-15", slot: "dinner" }],
};

describe("cleanProposals", () => {
  it("keeps real sessions and recipes on free days, in date order", () => {
    const out = cleanProposals(
      {
        workouts: [
          { session_id: "pull", date: "2026-12-17", why: "Back after push" },
          { session_id: "push", date: "2026-12-19", why: "" },
        ],
        meals: [
          { date: "2026-12-16", slot: "dinner", recipe_id: "r1" },
          { date: "2026-12-17", slot: "lunch", recipe_id: null, title: "  Leftover   bowl " },
        ],
      },
      ctx,
    );
    expect(out.map((p) => [p.date, p.kind, p.title])).toEqual([
      ["2026-12-16", "meal", "Chicken rice bowl"],
      ["2026-12-17", "meal", "Leftover bowl"],
      ["2026-12-17", "workout", "Pull A"],
      ["2026-12-19", "workout", "Push day"],
    ]);
  });

  it("drops invented, out-of-range, taken and back-to-back ones", () => {
    const out = cleanProposals(
      {
        workouts: [
          { session_id: "legs", date: "2026-12-17" }, // not a session
          { session_id: "pull", date: "2026-12-30" }, // out of range
          { session_id: "push", date: "2026-12-16" }, // already scheduled
          { session_id: "push", date: "2026-12-17" }, // day after a push
          { session_id: "pull", date: "2026-12-18" },
          { session_id: "pull", date: "2026-12-19" }, // two days in a row
        ],
        meals: [
          { date: "2026-12-15", slot: "dinner", title: "x" }, // slot taken
          { date: "2026-12-18", slot: "brunch", title: "x" }, // no such slot
          { date: "2026-12-18", slot: "dinner", recipe_id: "nope", title: "" }, // no title
          { date: "2026-12-18", slot: "dinner", recipe_id: "nope", title: "Pasta" }, // unknown recipe: kept by title
          { date: "2026-12-18", slot: "dinner", title: "Again" }, // same slot twice
        ],
      },
      ctx,
    );
    expect(out.map((p) => p.key)).toEqual(["m:2026-12-18:dinner", "w:2026-12-18:pull"]);
    expect(out[0]).toMatchObject({ recipeId: null, title: "Pasta" });
  });

  it("copes with junk", () => {
    expect(cleanProposals(null, ctx)).toEqual([]);
    expect(cleanProposals({ workouts: "x", meals: [null, 3] }, ctx)).toEqual([]);
  });
});
