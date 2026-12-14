import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CookedLog } from "@/features/cook/cooked";
import { setSkin } from "@/lib/skins";
import type { FoodRow } from "./log";

const NOW = new Date("2026-12-14T15:00:00");
const ME = "u1";
let foodRows: FoodRow[] = [];
let cookedRows: CookedLog[] = [];
let profile: Record<string, unknown> = {};
let plans: Record<string, unknown>[] = [];
let weighIns: Record<string, unknown>[] = [];

const add = vi.fn(async (_: unknown) => {});
const remove = vi.fn(async (_: string) => {});
const saveTargets = vi.fn(async (_u: string, _t: unknown) => {});

vi.mock("./data", () => ({
  foodLogQuery: { queryKey: ["food", "log"], queryFn: async () => foodRows },
  food: {
    add: (i: unknown) => add(i),
    remove: (id: string) => remove(id),
    saveTargets: (u: string, t: unknown) => saveTargets(u, t),
  },
  useInvalidateFood: () => async () => {},
}));
vi.mock("@/features/gym/data", () => ({
  profileQuery: { queryKey: ["gym", "profile"], queryFn: async () => profile },
  bodyWeightQuery: { queryKey: ["gym", "body-weight"], queryFn: async () => weighIns },
}));
vi.mock("@/features/cook/data", () => ({
  cookedQuery: { queryKey: ["cook", "cooked"], queryFn: async () => cookedRows },
  mealPlanQuery: { queryKey: ["cook", "plan"], queryFn: async () => plans },
  recipesQuery: {
    queryKey: ["cook", "recipes"],
    queryFn: async () => ({
      recipes: [{ id: "r-bowl", title: "Chicken rice bowl", servings: 2 }],
      ingredients: [
        {
          recipe_id: "r-bowl",
          position: 0,
          name: "rice",
          quantity: 200,
          unit: "g",
          pantry_item_id: null,
        },
      ],
    }),
  },
  nutritionQuery: {
    queryKey: ["cook", "nutrition"],
    queryFn: async () => [
      { name: "rice", basis: "100g", kcal: 350, protein_g: 7, carbs_g: 78, fat_g: 1 },
    ],
  },
  cook: { undoCook: vi.fn(async () => {}), removeFromLog: vi.fn(async () => {}) },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }));
vi.mock("@/lib/feedback", () => ({ feedback: vi.fn() }));

const { FoodLog } = await import("./FoodLog");

function show() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <FoodLog />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  profile = {
    id: ME,
    weight_kg: 77,
    kcal_target: 2300,
    protein_target_g: 150,
    carbs_target_g: 260,
    fat_target_g: 75,
  };
  foodRows = [
    {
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
      carbs_g: 70,
      fat_g: 30,
      created_at: "2026-12-14T12:30:00",
    },
  ];
  cookedRows = [
    {
      id: "c1",
      user_id: ME,
      household_id: "h",
      recipe_id: "r-oats",
      title: "Overnight oats",
      servings: 2,
      kcal: 420,
      protein_g: 24,
      carbs_g: 60,
      fat_g: 10,
      portions: 1,
      kcal_missing: 0,
      cooked_at: "2026-12-14T08:00:00",
      removed: [],
      undone_at: null,
    },
    // cooked by the partner in the shared kitchen: not in my numbers
    {
      id: "c2",
      user_id: "partner",
      household_id: "h",
      recipe_id: null,
      title: "Partner pasta",
      servings: 2,
      kcal: 900,
      protein_g: 30,
      carbs_g: null,
      fat_g: null,
      portions: 1,
      kcal_missing: 0,
      cooked_at: "2026-12-14T13:00:00",
      removed: [],
      undone_at: null,
    },
  ];
  plans = [
    {
      id: "p1",
      day: "2026-12-14",
      slot: "dinner",
      title: "Chicken rice bowl",
      recipe_id: "r-bowl",
      kcal: null,
      protein_g: null,
    },
  ];
  add.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe.each(["widgets", "voxel"] as const)("Food log in %s", (skin) => {
  beforeEach(() => setSkin(skin));

  it("shows my day against the targets, without the partner's meal", async () => {
    show();
    const eaten = await screen.findByRole("list", { name: "Eaten" });
    expect(within(eaten).getByText("Overnight oats")).toBeTruthy();
    expect(within(eaten).getByText("Döner box")).toBeTruthy();
    expect(screen.queryByText("Partner pasta")).toBeNull();
    // 420 + 850 = 1270 of 2300
    expect(screen.getByRole("button", { name: /Energy: 1,270 of 2,300 kcal/ })).toBeTruthy();
    expect(screen.getByText(/1,030 (kcal )?left/)).toBeTruthy();
  });

  it("logs a planned meal with Ate it, counted from its recipe", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Ate it: Chicken rice bowl" }));
    await waitFor(() => expect(add).toHaveBeenCalledTimes(1));
    // 200 g rice = 700 kcal for 2 servings: one portion is 350
    expect(add.mock.calls[0]![0]).toMatchObject({
      source: "plan",
      plan_id: "p1",
      slot: "dinner",
      kcal: 350,
      protein_g: 7,
      recipe_id: "r-bowl",
    });
  });

  it("logs a restaurant meal with a name and kcal", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Restaurant" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: { value: "Pizza Margherita" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Log it" }));
    expect(await within(dialog).findByRole("alert")).toBeTruthy(); // kcal missing
    fireEvent.change(within(dialog).getByLabelText("kcal"), { target: { value: "900" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Log it" }));
    await waitFor(() => expect(add).toHaveBeenCalledTimes(1));
    expect(add.mock.calls[0]![0]).toMatchObject({
      source: "restaurant",
      title: "Pizza Margherita",
      kcal: 900,
      protein_g: null,
    });
  });
});

it("suggests targets from lean mass after a body scan", async () => {
  setSkin("widgets");
  profile = { id: ME, weight_kg: 67.8, sessions_per_week: 4 };
  weighIns = [{ id: "w1", date: "2026-12-14", weight_kg: 67.8, body_fat_pct: 12.8 }];
  show();
  expect(await screen.findByText(/Suggested 2,550 kcal/)).toBeTruthy();
  weighIns = [];
});

it("suggests targets when none are set", async () => {
  setSkin("widgets");
  profile = { id: ME, weight_kg: 77 };
  show();
  expect(await screen.findByText(/Suggested 2,300 kcal/)).toBeTruthy();
});
