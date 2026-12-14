import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PantryItem, PantryLocation } from "./model";
import { leftText, placesWithItems } from "./board";
import { PantryBoard, type GuideStep } from "./PantryBoard";

const loc = (
  id: string,
  name: string,
  kind: string | null = null,
  parent_id: string | null = null,
) => ({ id, name, kind, parent_id }) as unknown as PantryLocation;
const item = (
  id: string,
  name: string,
  location_id: string,
  expires_on: string | null,
  quantity = 1,
  unit = "pieces",
) =>
  ({
    id,
    name,
    location_id,
    expires_on,
    quantity,
    unit,
    category: "other",
  }) as unknown as PantryItem;

const LOCS = [
  loc("fr", "Fridge", "fridge"),
  loc("fr-top", "Top shelf", null, "fr"),
  loc("fz", "Freezer", "freezer"),
  loc("cb", "Cupboard"),
];
const ITEMS = [
  item("i1", "Chicken breast", "fr-top", "2026-12-18", 600, "g"),
  item("i2", "Milk", "fr", "2026-12-15", 1, "l"),
  item("i3", "Spinach", "fr", "2026-12-16", 200, "g"),
  item("i4", "Rice", "cb", null, 1, "kg"),
  item("i5", "Peas", "fz", "2027-03-01"),
  item("i6", "Used up", "fr", null, 0),
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-14T18:00:00"));
});
afterEach(() => vi.useRealTimers());

it("groups items by top-level place, soonest first, and counts what goes off soon", () => {
  const p = placesWithItems(LOCS, ITEMS);
  const fridge = p.find((x) => x.id === "fr")!;
  expect(fridge.items.map((i) => i.name)).toEqual(["Milk", "Spinach", "Chicken breast"]);
  expect(fridge.soon).toBe(2);
  expect(leftText("2026-12-15")).toBe("tomorrow");
  expect(leftText("2026-12-13")).toBe("expired");
  expect(leftText(null)).toBe("");
});

describe.each(["widgets", "voxel"] as const)("Pantry board in %s", (skin) => {
  function show(steps: GuideStep[] = [], over: Partial<Parameters<typeof PantryBoard>[0]> = {}) {
    const h = {
      onSearch: vi.fn(),
      onSettings: vi.fn(),
      onCook: vi.fn(),
      onPlaces: vi.fn(),
      onAdd: vi.fn(),
      onReceipt: vi.fn(),
      onBarcode: vi.fn(),
      onItem: vi.fn(),
      onAll: vi.fn(),
    };
    render(
      <PantryBoard
        skin={skin}
        kitchenName="Our kitchen · with @shabnam"
        locations={LOCS}
        items={ITEMS}
        steps={steps}
        {...h}
        {...over}
      />,
    );
    return h;
  }

  it("opens on the fridge with its food soonest first", () => {
    show();
    const list = screen.getByRole("list", { name: "In the Fridge" });
    expect(
      within(list)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual([
      expect.stringMatching(/Milk.*1 l.*tomorrow/i),
      expect.stringMatching(/Spinach.*200 g.*2 days/i),
      expect.stringMatching(/Chicken breast.*600 g.*4 days/i),
    ]);
    expect(screen.getByRole("button", { name: "Fridge, 3 items, 2 go off soon" })).toBeTruthy();
  });

  it("switches place, and passes it on to Add food", () => {
    const h = show();
    fireEvent.click(screen.getByRole("button", { name: "Cupboard, 1 items" }));
    expect(screen.getByRole("list", { name: "In the Cupboard" }).textContent).toMatch(/Rice/);
    fireEvent.click(screen.getByRole("button", { name: "+ Add food" }));
    expect(h.onAdd).toHaveBeenCalledWith("cb");
  });

  it("keeps the freezer in the fridge door, and opens its list", () => {
    show();
    expect(screen.queryByRole("list", { name: "In the Freezer" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Freezer, 1 items" }));
    expect(screen.getByRole("list", { name: "In the Freezer" }).textContent).toMatch(/Peas/);
  });

  it("opens an item, the scanner and the receipt", () => {
    const h = show();
    fireEvent.click(screen.getByRole("button", { name: /Milk/ }));
    expect(h.onItem).toHaveBeenCalledWith(expect.objectContaining({ id: "i2" }));
    fireEvent.click(screen.getByRole("button", { name: "Barcode" }));
    fireEvent.click(screen.getByRole("button", { name: "Receipt" }));
    expect(h.onBarcode).toHaveBeenCalled();
    expect(h.onReceipt).toHaveBeenCalled();
  });

  it("shows the guide with the next step, and hides it when all are done", () => {
    const steps = (done: boolean[]): GuideStep[] =>
      (["Places", "Add food", "Cook"] as const).map((label, i) => ({
        n: (i + 1) as 1 | 2 | 3,
        label,
        done: done[i]!,
        onClick: vi.fn(),
      }));
    show(steps([true, false, false]));
    const guide = screen.getByRole("list", { name: "Getting started" });
    expect(
      within(guide)
        .getByRole("button", { name: /2 Add food/ })
        .getAttribute("aria-current"),
    ).toBe("step");
    cleanupAndShow();
    function cleanupAndShow() {
      document.body.innerHTML = "";
      show(steps([true, true, true]));
      expect(screen.queryByRole("list", { name: "Getting started" })).toBeNull();
    }
  });
});
