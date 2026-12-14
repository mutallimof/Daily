import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { HomeData } from "./data";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, className }: { children: ReactNode; className?: string }) => (
    <a href="#x" className={className}>
      {children}
    </a>
  ),
}));
vi.mock("@/features/pet/MyAvatar", () => ({
  MyAvatar: () => <div aria-label="Your avatar" role="img" />,
}));
vi.mock("@/components/ChatPanel", () => ({ OPEN_CHAT_EVENT: "open-chat" }));

const { HomeWidgets } = await import("./HomeWidgets");
const { HomeVoxel } = await import("./HomeVoxel");

const tomorrow = (() => {
  const t = new Date();
  t.setDate(t.getDate() + 1);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
})();

const d = (over: Partial<HomeData> = {}): HomeData =>
  ({
    name: "Fikrat",
    sessions: [],
    next: { id: "s", name: "Push day", items: [{ id: "1", exercise: { name: "Bench" } }] },
    minutes: 45,
    itemCount: 49,
    soon: [{ name: "Milk", expires_on: tomorrow, category: "dairy" }],
    recipeCount: 7,
    weekDone: 2,
    level: 4,
    streak: 6,
    levelShare: 0.45,
    xp: 640,
    nextXp: 1000,
    setup: {
      n: 3,
      key: "recipe",
      done: false,
      say: "Add a recipe you like.",
      to: "/pantry",
      search: { sheet: "cook", view: "recipes" },
    },
    setupTotal: 5,
    tonight: { slot: "dinner", title: "Chicken rice bowl", cook: "Şəbnəm", have: 7, total: 8 },
    eatenKcal: 1420,
    eatenProtein: 92,
    targetKcal: 2550,
    members: 2,
    shoppingCount: 4,
    shoppingLine: "Eggs, rice, lemons +1",
    weighedToday: true,
    workoutToday: false,
    ...over,
  }) as unknown as HomeData;

describe("Widgets Home with Today", () => {
  it("adds level, setup step, dinner with cook, calories and shopping", () => {
    render(<HomeWidgets d={d()} />);
    expect(screen.getByText(/Setup · step 3 of 5/)).toBeTruthy();
    expect(screen.getByText("Add a recipe you like.", { exact: false })).toBeTruthy();
    expect(screen.getByText("Chicken rice bowl")).toBeTruthy();
    expect(screen.getByText(/Şəbnəm cooks · 7\/8 in pantry/)).toBeTruthy();
    expect(screen.getByText(/of 2,550 kcal · 92 g protein/)).toBeTruthy();
    expect(screen.getByText("Eggs, rice, lemons +1")).toBeTruthy();
    expect(screen.getByText("Milk · tomorrow")).toBeTruthy();
  });
  it("hides the guide when setup is done and falls back to recipes without a planned meal", () => {
    render(<HomeWidgets d={d({ setup: null, tonight: null })} />);
    expect(screen.queryByText(/Setup ·/)).toBeNull();
    expect(screen.getByText("7 recipes")).toBeTruthy();
  });
});

describe("Voxel Home with Today", () => {
  it("shows the real level, the avatar's quest and real daily quests", () => {
    render(<HomeVoxel d={d()} />);
    expect(screen.getByText(/XP 640 \/ 1000 · 6 day streak/)).toBeTruthy();
    expect(screen.getByText(/QUEST 3 OF 5/)).toBeTruthy();
    expect(screen.getByText("1 of 4 done")).toBeTruthy();
    expect(screen.getByText("1420 / 2550")).toBeTruthy();
    expect(screen.getByText(/Dinner: Chicken rice bowl/)).toBeTruthy();
  });
});
