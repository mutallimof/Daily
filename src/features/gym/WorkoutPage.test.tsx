import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ComponentType, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const LIB = [
  { id: "e-pull", name: "Lat pulldown", family: "vertical-pull", equipment: "cable" },
  { id: "e-cg", name: "Close-grip pulldown", family: "vertical-pull", equipment: "cable" },
  { id: "e-new", name: "Pec deck", family: "fly", equipment: "machine" },
];

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => ({
    ...opts,
    useParams: () => ({ id: "s1" }),
  }),
  Link: ({ children }: { children: ReactNode }) => <a href="#x">{children}</a>,
  useNavigate: () => vi.fn(),
}));
vi.mock("@/features/gym/data", () => ({
  planQuery: {
    queryKey: ["gym", "plan"],
    queryFn: async () => [
      {
        id: "s1",
        name: "Pull A",
        items: [
          {
            id: "i1",
            exercise_id: "e-pull",
            sets: 2,
            reps: "8-12",
            weight_kg: 40,
            exercise: { name: "Lat pulldown" },
          },
        ],
      },
    ],
  },
  exercisesQuery: { queryKey: ["gym", "exercises"], queryFn: async () => LIB },
  bodyWeightQuery: { queryKey: ["gym", "body-weight"], queryFn: async () => [] },
  profileQuery: {
    queryKey: ["gym", "profile"],
    queryFn: async () => ({ id: "u", measure_every_days: 14, next_measure_on: null }),
  },
  scheduleQuery: (from: string, to: string) => ({
    queryKey: ["gym", "schedule", from, to],
    queryFn: async () => [],
  }),
  recordsQuery: {
    queryKey: ["gym", "records"],
    queryFn: async () => ({
      sets: [{ exercise_id: "e-pull", log_id: "l1", weight_kg: 50, reps: 10, done: true }],
      dates: new Map([["l1", "2026-12-10"]]),
      names: new Map(),
    }),
  },
  gym: {
    saveWorkout: vi.fn(async () => ({ id: "log1" })),
    updateItem: vi.fn(async () => {}),
    addItem: vi.fn(async () => {}),
  },
  useInvalidateGym: () => async () => {},
}));
vi.mock("@/features/gym/ExerciseBrowser", () => ({
  ExerciseBrowser: ({ onPick }: { onPick: (e: (typeof LIB)[number]) => void }) => (
    <ul>
      {LIB.map((e) => (
        <li key={e.id}>
          <button type="button" onClick={() => onPick(e)}>
            Pick {e.name}
          </button>
        </li>
      ))}
    </ul>
  ),
}));
vi.mock("@/features/gym/rest-notify", () => ({
  canNotify: () => false,
  scheduleRestEnd: () => () => {},
  setRestNotify: async () => false,
  useRestNotify: () => false,
}));
vi.mock("@/features/pet/store", () => ({ petCheer: vi.fn(), petSay: vi.fn() }));
vi.mock("@/lib/feedback", () => ({ feedback: vi.fn() }));
vi.mock("@/features/skins/WorkoutHero", () => ({ WorkoutHero: () => null }));
const toastFn = Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), message: vi.fn() });
vi.mock("sonner", () => ({ toast: toastFn }));

const { Route } = await import("@/routes/_authenticated/_shell/gym.workout.$id");
const { gym } = await import("@/features/gym/data");
const Page = (Route as unknown as { component: ComponentType }).component;

function show() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Page />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  toastFn.mockClear();
});

it("reminds about the body scan on scan day", async () => {
  // never scanned: due today
  show();
  expect(await screen.findByText(/Body scan day/)).toBeTruthy();
});

describe("workout: changing it while it runs", () => {
  it("adds an exercise with a weight estimated from a similar one", async () => {
    show();
    await screen.findByRole("region", { name: "Lat pulldown" });
    fireEvent.click(screen.getByRole("button", { name: /Add exercise/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Pick Close-grip pulldown" }));
    const card = await screen.findByRole("region", { name: "Close-grip pulldown" });
    // 50 × 10 → 1RM 66.7 × 0.9 → 8 reps: 47.4 → 45 kg
    expect(within(card).getByLabelText("Close-grip pulldown set 1 weight in kg")).toHaveProperty(
      "value",
      "45",
    );
    expect(within(card).getByText(/Estimated from your Lat pulldown/)).toBeTruthy();
  });

  it("says to start light when there is nothing to go on", async () => {
    show();
    await screen.findByRole("region", { name: "Lat pulldown" });
    fireEvent.click(screen.getByRole("button", { name: /Add exercise/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Pick Pec deck" }));
    const card = await screen.findByRole("region", { name: "Pec deck" });
    expect(within(card).getByText("New for you: start light")).toBeTruthy();
    expect(within(card).getByLabelText("Pec deck set 1 weight in kg")).toHaveProperty("value", "");
  });

  it("adds and removes sets, and removes an exercise with undo", async () => {
    show();
    const card = await screen.findByRole("region", { name: "Lat pulldown" });
    fireEvent.click(within(card).getByRole("button", { name: /^Set$/ }));
    expect(within(card).getByLabelText("Lat pulldown set 3 reps")).toBeTruthy();
    fireEvent.click(
      within(card).getByRole("button", { name: "Remove the last set of Lat pulldown" }),
    );
    expect(within(card).queryByLabelText("Lat pulldown set 3 reps")).toBeNull();

    fireEvent.click(
      within(card).getByRole("button", { name: "Remove Lat pulldown from this workout" }),
    );
    await waitFor(() => expect(screen.queryByRole("region", { name: "Lat pulldown" })).toBeNull());
    expect(screen.getByText(/No exercises in this workout/)).toBeTruthy();
    const undo = toastFn.mock.calls[0]![1] as { action: { onClick: () => void } };
    undo.action.onClick();
    expect(await screen.findByRole("region", { name: "Lat pulldown" })).toBeTruthy();
  });

  it("keeps the changes after a reload", async () => {
    const { unmount } = render(
      <QueryClientProvider client={new QueryClient()}>
        <Page />
      </QueryClientProvider>,
    );
    await screen.findByRole("region", { name: "Lat pulldown" });
    fireEvent.click(screen.getByRole("button", { name: /Add exercise/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Pick Pec deck" }));
    await screen.findByRole("region", { name: "Pec deck" });
    unmount();
    show();
    expect(await screen.findByRole("region", { name: "Pec deck" })).toBeTruthy();
  });
});

it("offers exercises added today for the plan, and adds only the ticked ones", async () => {
  show();
  await screen.findByRole("region", { name: "Lat pulldown" });
  fireEvent.click(screen.getByRole("button", { name: /Add exercise/ }));
  fireEvent.click(await screen.findByRole("button", { name: "Pick Close-grip pulldown" }));
  await screen.findByRole("region", { name: "Close-grip pulldown" });
  fireEvent.click(screen.getByLabelText("Close-grip pulldown set 1 done"));
  fireEvent.click(screen.getByLabelText("Close-grip pulldown set 2 done"));
  fireEvent.click(screen.getByRole("button", { name: "Finish workout" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("2 × 8-12 · 45 kg")).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Update" }));
  await waitFor(() =>
    expect(gym.addItem).toHaveBeenCalledWith("s1", "e-cg", 1, {
      sets: 2,
      reps: "8-12",
      weight_kg: 45,
    }),
  );
});
