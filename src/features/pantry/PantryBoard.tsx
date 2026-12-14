import { useMemo, useState } from "react";
import { Check, ChefHat, Search, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SkinId } from "@/lib/skins";
import { daysUntil } from "./items";
import { isFreezer, isFridge, leftText, placesWithItems } from "./board";
import type { PantryItem, PantryLocation } from "./model";

/**
 * The Pantry in the redesign: a 3-step guide while setting up, the kitchen as a board of places (the fridge big, the
 * rest as cupboards), the chosen place's food soonest-first, and one bar to add food. Both styles share the logic.
 */

export type GuideStep = { n: 1 | 2 | 3; label: string; done: boolean; onClick: () => void };

const urgency = (expiresOn: string | null) => {
  if (!expiresOn) return 3;
  const n = daysUntil(expiresOn, new Date());
  return n <= 1 ? 0 : n <= 3 ? 1 : 2;
};
const amountText = (i: PantryItem) =>
  i.unit === "pieces"
    ? `×${i.quantity}`
    : i.unit === "pack"
      ? `${i.quantity} pack`
      : `${i.quantity} ${i.unit}`;

const T = {
  widgets: {
    eyebrow: "text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E8E93]",
    h1: "font-heading text-[56px] font-black uppercase leading-[0.85]",
    icon: "h-11 w-11 rounded-full bg-[#1C1C1E] text-[#F5F5F7]",
    stepDone: "rounded-full bg-[#B9C46A] text-[#1d1f12]",
    stepNow: "rounded-full bg-[#F5F5F7] text-[#0E0E0E]",
    stepLater: "rounded-full border-[1.5px] border-[#3A3A3D] text-[#8E8E93]",
    board: "rounded-[28px] bg-[#1C1C1E] p-3.5",
    fridge: "rounded-[20px] bg-[#E8E6E1] text-[#0E0E0E]",
    fridgeOn: "ring-[3px] ring-[#F05A28]",
    place: [
      "bg-[#B9C46A] text-[#1d1f12]",
      "bg-[#E3B5FF] text-[#22103a]",
      "bg-[#FFB8D7] text-[#2a1020]",
      "bg-[#8EC5FF] text-[#0b2440]",
    ],
    placeShape: "rounded-[18px]",
    placeOn: "ring-[3px] ring-[#F05A28] ring-offset-2 ring-offset-[#1C1C1E]",
    addPlace: "rounded-[18px] border-[1.5px] border-dashed border-[#3A3A3D] text-[#8E8E93]",
    count: "led text-[22px] leading-tight",
    badge: "rounded-full bg-[#FFB8D7] text-[#2a1020]",
    h2: "font-heading text-[26px] font-black uppercase",
    list: "rounded-[24px] bg-[#1C1C1E] px-3.5",
    row: "border-[#2C2C2E]",
    muted: "text-[#8E8E93]",
    left: [
      "text-[#FFB8D7] font-bold",
      "text-[#F05A28] font-bold",
      "text-[#8E8E93]",
      "text-[#8E8E93]",
    ],
    add: "rounded-full bg-[#F05A28] text-[#0E0E0E] font-bold",
    side: "rounded-full bg-[#2A2A2D] text-[#F5F5F7] font-bold",
    hint: "",
    focus: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F05A28]",
  },
  voxel: {
    eyebrow: "px-tag text-[#9B93C7]",
    h1: "px-font text-[34px] leading-none",
    icon: "h-11 w-11 rounded-[10px] border-[1.5px] border-[#3A2E6B] bg-[#211A42] text-[#EDE9FF]",
    stepDone: "px-font rounded-[10px] border-[1.5px] border-[#4f6b2a] bg-[#1F3A1A] text-[#B6F35C]",
    stepNow: "px-font rounded-[10px] bg-[#EDE9FF] text-[#1A1438]",
    stepLater: "px-font rounded-[10px] border-[1.5px] border-[#3A2E6B] text-[#9B93C7]",
    board:
      "relative overflow-hidden rounded-2xl border-[1.5px] border-[#3A2E6B] bg-[#2A2152] p-3.5 pt-5 [background-image:linear-gradient(45deg,#31275f_25%,transparent_25%,transparent_75%,#31275f_75%),linear-gradient(45deg,#31275f_25%,transparent_25%,transparent_75%,#31275f_75%)] [background-position:0_0,16px_16px] [background-size:32px_32px]",
    fridge: "rounded-md bg-[#DCD8F0] text-[#1A1438] shadow-[0_6px_0_#8f89b3]",
    fridgeOn: "outline outline-[3px] outline-[#B6F35C]",
    place: [
      "bg-[#7a4b2a] text-[#EDE9FF] shadow-[0_5px_0_#4a2c16]",
      "bg-[#5a2e6b] text-[#EDE9FF] shadow-[0_5px_0_#351940]",
      "bg-[#3a2c14] text-[#FFC94A] shadow-[0_5px_0_#1f170a]",
      "bg-[#1c2a55] text-[#EDE9FF] shadow-[0_5px_0_#0f1733]",
    ],
    placeShape: "rounded-md",
    placeOn: "outline outline-[3px] outline-[#B6F35C]",
    addPlace: "rounded-lg border-2 border-dashed border-[#EDE9FF]/70 text-[#EDE9FF]",
    count: "px-font text-lg leading-tight",
    badge: "rounded bg-[#FF6FB5] text-white px-tag",
    h2: "px-font text-[22px]",
    list: "rounded-[14px] border-[1.5px] border-[#3A2E6B] bg-[#211A42] px-3",
    row: "border-[#3A2E6B]",
    muted: "text-[#9B93C7]",
    left: [
      "px-tag text-[10px] text-[#FF6FB5]",
      "px-tag text-[10px] text-[#FFC94A]",
      "px-tag text-[10px] text-[#9B93C7]",
      "px-tag text-[10px] text-[#9B93C7]",
    ],
    add: "px-font rounded-xl bg-[#B6F35C] text-[#14210A] shadow-[0_4px_0_#6c9a2c] active:translate-y-[3px] active:shadow-none",
    side: "px-font rounded-xl border-[1.5px] border-[#3A2E6B] bg-[#2A2152] text-[#EDE9FF]",
    hint: "rounded-lg bg-[#EDE9FF] px-2 py-1.5 text-xs leading-tight text-[#1A1438]",
    focus: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B6F35C]",
  },
} as const;

export function PantryBoard({
  skin,
  kitchenName,
  locations,
  items,
  steps,
  highlight,
  onSearch,
  onSettings,
  onCook,
  onPlaces,
  onAdd,
  onReceipt,
  onBarcode,
  onItem,
  onAll,
}: {
  skin: SkinId;
  kitchenName: string;
  locations: readonly PantryLocation[];
  items: readonly PantryItem[];
  /** The setup guide; hidden once every step is done. */
  steps: GuideStep[];
  highlight?: string | null | undefined;
  onSearch: () => void;
  onSettings: () => void;
  onCook: () => void;
  onPlaces: () => void;
  onAdd: (placeId: string | null) => void;
  onReceipt: () => void;
  onBarcode: () => void;
  onItem: (item: PantryItem) => void;
  onAll: () => void;
}) {
  const t = T[skin];
  const places = useMemo(() => placesWithItems(locations, items), [locations, items]);
  const fridge = places.find(isFridge) ?? null;
  const freezer = places.find((p) => p.id !== fridge?.id && isFreezer(p)) ?? null;
  // the freezer sits in the fridge (bottom door), like a real one
  const others = places.filter((p) => p.id !== fridge?.id && p.id !== freezer?.id);
  const firstFull = places.find((p) => p.items.length > 0)?.id ?? places[0]?.id ?? null;
  const highlighted = highlight ? items.find((i) => i.id === highlight)?.location_id : null;
  const [sel, setSel] = useState<string | null>(null);
  const selectedId =
    sel ??
    (highlighted
      ? (locations.find((l) => l.id === highlighted)?.parent_id ?? highlighted)
      : null) ??
    fridge?.id ??
    firstFull;
  const place = places.find((p) => p.id === selectedId) ?? null;
  const shown = place?.items.slice(0, 6) ?? [];
  const nextStep = steps.find((s) => !s.done);

  return (
    <section aria-label="Pantry" className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className={cn("truncate", t.eyebrow)}>{kitchenName}</p>
          <h1 className={t.h1}>Pantry</h1>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button
            type="button"
            aria-label="Search the pantry"
            onClick={onSearch}
            className={cn("flex items-center justify-center", t.icon, t.focus)}
          >
            <Search className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Cook"
            onClick={onCook}
            className={cn("flex items-center justify-center", t.icon, t.focus)}
          >
            <ChefHat className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Pantry settings"
            onClick={onSettings}
            className={cn("flex items-center justify-center", t.icon, t.focus)}
          >
            <Settings className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {nextStep && (
        <ol className="grid grid-cols-3 gap-1.5" aria-label="Getting started">
          {steps.map((s) => (
            <li key={s.n}>
              <button
                type="button"
                onClick={s.onClick}
                aria-current={s === nextStep ? "step" : undefined}
                className={cn(
                  "flex h-11 w-full items-center justify-center gap-1 text-[12px] font-bold",
                  s.done ? t.stepDone : s === nextStep ? t.stepNow : t.stepLater,
                  t.focus,
                )}
              >
                {s.n} {s.label}
                {s.done && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-label="done" />}
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className={t.board} data-pet-perch>
        <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-2.5">
          {fridge ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setSel(fridge.id)}
                aria-pressed={selectedId === fridge.id}
                aria-label={`${fridge.name}, ${fridge.items.length} items${fridge.soon ? `, ${fridge.soon} go off soon` : ""}`}
                className={cn(
                  "relative h-full min-h-[13.5rem] w-full text-left",
                  t.fridge,
                  selectedId === fridge.id && t.fridgeOn,
                  t.focus,
                )}
              >
                <span
                  className="absolute inset-x-2 top-[4.5rem] h-[3px] bg-black/15"
                  aria-hidden="true"
                />
                <span
                  className={cn(
                    "absolute left-2.5 top-2.5 text-[13px] font-bold",
                    skin === "voxel" && "px-font",
                  )}
                >
                  {fridge.name}
                </span>
                <span
                  className={cn(
                    "absolute left-2.5 top-7",
                    t.count,
                    skin === "widgets" && "text-[26px]",
                  )}
                >
                  {String(fridge.items.length).padStart(2, "0")}
                </span>
                {fridge.soon > 0 && (
                  <span
                    className={cn(
                      "absolute right-2 top-2 flex h-6 w-6 items-center justify-center text-[11px] font-bold",
                      t.badge,
                    )}
                  >
                    {fridge.soon}
                  </span>
                )}
              </button>
              {freezer && (
                <button
                  type="button"
                  onClick={() => setSel(freezer.id)}
                  aria-pressed={selectedId === freezer.id}
                  aria-label={`${freezer.name}, ${freezer.items.length} items${freezer.soon ? `, ${freezer.soon} go off soon` : ""}`}
                  className={cn(
                    "absolute inset-x-1.5 bottom-1.5 flex h-11 items-center rounded-xl px-2 text-[11px] font-semibold text-[#0E0E0E]",
                    selectedId === freezer.id ? "bg-black/20" : "bg-black/5",
                    t.focus,
                  )}
                >
                  {freezer.name} {freezer.items.length}
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onPlaces}
              className={cn("min-h-[13.5rem] text-[13px] font-bold", t.addPlace, t.focus)}
            >
              + Fridge
            </button>
          )}
          <div className="grid auto-rows-[minmax(4.5rem,auto)] grid-cols-2 gap-2.5">
            {others.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSel(p.id)}
                aria-pressed={selectedId === p.id}
                aria-label={`${p.name}, ${p.items.length} items${p.soon ? `, ${p.soon} go off soon` : ""}`}
                className={cn(
                  "relative p-2.5 text-left",
                  t.placeShape,
                  t.place[i % t.place.length],
                  selectedId === p.id && t.placeOn,
                  t.focus,
                )}
              >
                <span
                  className={cn(
                    "block truncate text-[13px] font-bold",
                    skin === "voxel" && "px-font font-normal",
                  )}
                >
                  {p.name}
                </span>
                <span className={t.count}>{String(p.items.length).padStart(2, "0")}</span>
                {p.soon > 0 && (
                  <span
                    className={cn(
                      "absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center text-[10px] font-bold",
                      t.badge,
                    )}
                  >
                    {p.soon}
                  </span>
                )}
              </button>
            ))}
            <button
              type="button"
              onClick={onPlaces}
              className={cn("text-[13px] font-bold", t.addPlace, t.focus)}
            >
              + Place
            </button>
          </div>
        </div>
        {skin === "voxel" && place && (
          <p className={cn("mt-3", t.hint)}>
            {place.items.length
              ? `Tap a place to see what's inside. ${place.name}: ${place.items.length} things.`
              : `${place.name} is empty. Add food below.`}
          </p>
        )}
      </div>

      {place && (
        <>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className={t.h2}>{place.name}</h2>
            <span className={cn("text-xs", t.muted)}>soonest first</span>
          </div>
          <ul className={t.list} aria-label={`In the ${place.name}`}>
            {shown.map((i, k) => (
              <li key={i.id} className={cn(k < shown.length - 1 && "border-b", t.row)}>
                <button
                  type="button"
                  onClick={() => onItem(i)}
                  className={cn(
                    "flex min-h-12 w-full items-center gap-2.5 text-left",
                    highlight === i.id && "font-bold",
                    t.focus,
                  )}
                >
                  <span className="min-w-0 flex-1 truncate font-semibold">{i.name}</span>
                  <span className={cn("shrink-0 text-[13px]", t.muted)}>{amountText(i)}</span>
                  <span
                    className={cn(
                      "w-[4.75rem] shrink-0 text-right text-xs",
                      t.left[urgency(i.expires_on)],
                    )}
                  >
                    {skin === "voxel"
                      ? leftText(i.expires_on).toUpperCase()
                      : leftText(i.expires_on)}
                  </span>
                </button>
              </li>
            ))}
            {!shown.length && (
              <li className={cn("py-4 text-center text-sm", t.muted)}>Nothing in here yet.</li>
            )}
          </ul>
          {place.items.length > shown.length && (
            <button
              type="button"
              onClick={onAll}
              className={cn("min-h-11 w-full text-sm font-semibold", t.muted, t.focus)}
            >
              All {place.items.length} in the {place.name} →
            </button>
          )}
        </>
      )}

      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2">
        <button
          type="button"
          onClick={() => onAdd(place?.id ?? null)}
          className={cn("h-14 text-[15px]", t.add, t.focus)}
        >
          + Add food
        </button>
        <button
          type="button"
          onClick={onReceipt}
          className={cn("h-14 text-[13px]", t.side, t.focus)}
        >
          Receipt
        </button>
        <button
          type="button"
          onClick={onBarcode}
          className={cn("h-14 text-[13px]", t.side, t.focus)}
        >
          Barcode
        </button>
      </div>
    </section>
  );
}
