import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildDays, type CalendarEvent } from "./model";

const ME = "me";
const SHEB = "sheb";
const addEvent = vi.fn(async (_: unknown) => {});
const planMeal = vi.fn(async (_: unknown) => {});
const schedule = vi.fn(async (_s: string, _d: string) => {});

const event: CalendarEvent = {
  id: "e1",
  user_id: ME,
  household_id: "h",
  category: "work",
  title: "Work",
  date: "2026-12-14",
  start_time: "09:00:00",
  end_time: "17:00:00",
  repeat: "weekdays",
  repeat_until: null,
  note: null,
  shared: false,
  created_at: "2026-12-01T00:00:00Z",
};

vi.mock("./data", () => ({
  useCalendar: (from: string, to: string) => ({
    days: buildDays({
      from,
      to,
      me: ME,
      events: [event],
      scheduled: [{ id: "s1", date: "2026-12-14", session_id: "push" }],
      sessions: [{ id: "push", name: "Push day", exercises: 5 }],
      logs: [
        {
          id: "l1",
          session_id: "pull",
          session_name: "Pull A",
          started_at: "2026-12-13T01:58:00",
          finished_at: "2026-12-13T02:51:00",
        },
      ],
      meals: [
        {
          id: "m1",
          day: "2026-12-14",
          slot: "dinner",
          title: "Chicken rice bowl",
          people: 2,
          recipe_id: null,
          kcal: null,
          cook_user_id: SHEB,
        },
      ],
      food: [],
      cooked: [],
      members: new Map([
        [ME, "Fikrat"],
        [SHEB, "Şəbnəm"],
      ]),
      scanDate: null,
    }),
    members: [
      { id: ME, name: "You", me: true },
      { id: SHEB, name: "Şəbnəm", me: false },
    ],
    sessions: [{ id: "push", name: "Push day", exercises: 5 }],
    me: ME,
    loading: false,
    error: false,
    retry: () => {},
  }),
  calendar: { addEvent: (e: unknown) => addEvent(e), planMeal: (m: unknown) => planMeal(m) },
  useInvalidateCalendar: () => async () => {},
}));
vi.mock("@/features/gym/data", () => ({
  gym: { schedule: (s: string, d: string) => schedule(s, d), unschedule: vi.fn() },
}));
vi.mock("@/features/cook/data", () => ({
  recipesQuery: {
    queryKey: ["cook", "recipes"],
    queryFn: async () => ({ recipes: [], ingredients: [] }),
  },
}));
vi.mock("./AiPlanDialog", () => ({ AiPlanDialog: () => <div role="dialog">AI plan</div> }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, ...p }: { children: ReactNode; "aria-label"?: string }) => (
    <a href="#x" aria-label={p["aria-label"]}>
      {children}
    </a>
  ),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const { CalendarScreen } = await import("./CalendarScreen");

function show(skin: "widgets" | "voxel", day = "2026-12-14", view: "week" | "month" = "week") {
  const onDay = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CalendarScreen skin={skin} day={day} view={view} onDay={onDay} onView={vi.fn()} />
    </QueryClientProvider>,
  );
  return { onDay };
}

beforeEach(() => {
  addEvent.mockClear();
  planMeal.mockClear();
  schedule.mockClear();
});

describe.each(["widgets", "voxel"] as const)("calendar in %s", (skin) => {
  it("lists the day: work, the planned workout with Start, dinner with its cook", () => {
    show(skin);
    const list = screen.getByRole("list", { name: "Plans for Monday" });
    const items = within(list).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining("Push day"),
      expect.stringContaining("Work"),
      expect.stringContaining("Dinner · Chicken rice bowl"),
    ]);
    expect(within(list).getByRole("link", { name: "Start Push day" })).toBeTruthy();
    expect(within(list).getByRole("img", { name: "Cook: Şəbnəm" })).toBeTruthy();
    expect(screen.getByText("+70 XP to get")).toBeTruthy();
  });

  it("marks the day with yesterday's unplanned workout as done", () => {
    // Sunday 13 is the last day of the week before (weeks start on Monday)
    show(skin, "2026-12-13");
    expect(
      screen.getByRole("button", { name: /Sunday 13 December, 1 things, workout done/ }),
    ).toBeTruthy();
  });

  it("adds a work entry", async () => {
    show(skin);
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("radio", { name: "Meeting" }));
    fireEvent.change(within(dialog).getByLabelText("Title"), {
      target: { value: "Thesis meeting" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add to calendar" }));
    await waitFor(() => expect(addEvent).toHaveBeenCalledTimes(1));
    expect(addEvent.mock.calls[0]![0]).toMatchObject({
      category: "meeting",
      title: "Thesis meeting",
      date: "2026-12-14",
      shared: false,
    });
  });
});

it("plans a meal with who cooks", async () => {
  show("widgets", "2026-12-15");
  fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("radio", { name: "Meal" }));
  fireEvent.change(within(dialog).getByLabelText("Meal name"), { target: { value: "Plov" } });
  fireEvent.change(within(dialog).getByLabelText("Who cooks"), { target: { value: SHEB } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Plan it" }));
  await waitFor(() =>
    expect(planMeal).toHaveBeenCalledWith({
      slot: "dinner",
      title: "Plov",
      recipe_id: null,
      people: 2,
      cook_user_id: SHEB,
      day: "2026-12-15",
    }),
  );
});

it("schedules a workout", async () => {
  show("voxel", "2026-12-16");
  fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("radio", { name: "Workout" }));
  fireEvent.click(within(dialog).getByRole("button", { name: /Push day/ }));
  await waitFor(() => expect(schedule).toHaveBeenCalledWith("push", "2026-12-16"));
});

it("shows a month with the selected day's list", () => {
  show("widgets", "2026-12-14", "month");
  expect(
    screen.getByRole("group", { name: "Days of the month" }).querySelectorAll("button"),
  ).toHaveLength(42);
  expect(screen.getByRole("list", { name: "Plans for Monday" })).toBeTruthy();
});
