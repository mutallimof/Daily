import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AddMode } from "./FoodDialogs";
import {
  FOOD_SLOT_LABEL,
  SOURCE_LABEL,
  progressOf,
  whole,
  type Entry,
  type FoodSource,
  type Macros,
  type MealPlanLike,
  type Targets,
} from "./log";

export type FoodLogView = {
  day: Date;
  isToday: boolean;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  totals: Macros;
  targets: Targets;
  entries: Entry[];
  open: MealPlanLike[];
  busyPlan: string | null;
  onAdd: (mode: AddMode) => void;
  onEntry: (e: Entry) => void;
  onAteIt: (p: MealPlanLike) => void;
  onTargets: () => void;
};

const LOCALE = "en-GB";
const dayLabel = (d: Date) =>
  d.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "short" });
const g = (n: number | null) => (n === null ? "–" : `${whole(n)} g`);
const slotOf = (slot: string) =>
  FOOD_SLOT_LABEL[slot as keyof typeof FOOD_SLOT_LABEL] ?? FOOD_SLOT_LABEL.dinner;

/** "880 left" or "200 over"; with a unit: "880 kcal left". */
function leftText(eaten: number, target: number, unit = "") {
  const p = progressOf(eaten, target);
  const u = unit ? ` ${unit}` : "";
  return p.over > 0 ? `${whole(p.over)}${u} over` : `${whole(p.left)}${u} left`;
}

// ---------------------------------------------------------------- Widgets

const W_BADGE: Record<FoodSource, { text: string; color: string }> = {
  cooked: { text: "COOK", color: "#B9C46A" },
  recipe: { text: "REC", color: "#B9C46A" },
  restaurant: { text: "OUT", color: "#F05A28" },
  barcode: { text: "BAR", color: "#FFB8D7" },
  plan: { text: "PLAN", color: "#E3B5FF" },
};

const W_MACROS = [
  { key: "protein_g", label: "Protein", bg: "#B9C46A", ink: "#1d1f12" },
  { key: "carbs_g", label: "Carbs", bg: "#FFB8D7", ink: "#2a1020" },
  { key: "fat_g", label: "Fat", bg: "#E3B5FF", ink: "#22103a" },
] as const;

/** Widgets style: an orange energy widget, three macro tiles, meal rows and an Add food widget. */
export function FoodLogWidgets(v: FoodLogView) {
  const kcal = progressOf(v.totals.kcal, v.targets.kcal);
  return (
    <section aria-label="Food log" className="space-y-3.5 text-[#F5F5F7]">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E8E93]">
            {v.isToday ? `Today · ${dayLabel(v.day)}` : dayLabel(v.day)}
          </p>
          <h2 className="font-heading text-[56px] font-black uppercase leading-[0.85]">Food log</h2>
        </div>
        <DayButtons
          {...v}
          className="h-11 w-11 rounded-full bg-[#1C1C1E] text-[#F5F5F7] disabled:text-[#5a5a5e]"
        />
      </div>

      <button
        type="button"
        onClick={v.onTargets}
        aria-label={`Energy: ${whole(v.totals.kcal)} of ${whole(v.targets.kcal)} kcal. Change targets`}
        className="block w-full space-y-2.5 rounded-[28px] bg-[#F05A28] px-[18px] py-4 text-left text-[#0E0E0E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F5F7]"
      >
        <span className="flex justify-between text-[10px] font-bold uppercase tracking-[0.14em] opacity-70">
          <span>Eaten {v.isToday ? "today" : ""}</span>
          <span>
            {v.targets.suggested ? "Suggested" : "Target"} {whole(v.targets.kcal)} kcal
          </span>
        </span>
        <span className="flex items-baseline gap-2">
          <span className="led text-[58px] leading-[0.9]">{Math.round(v.totals.kcal)}</span>
          <span className="text-[13px] font-bold">
            kcal · {leftText(v.totals.kcal, v.targets.kcal)}
          </span>
        </span>
        <span
          className="block h-2.5 overflow-hidden rounded-[5px] bg-[rgba(14,14,14,0.18)]"
          aria-hidden="true"
        >
          <span
            className="block h-full rounded-[5px] bg-[#0E0E0E]"
            style={{ width: `${kcal.share * 100}%` }}
          />
        </span>
      </button>

      <div className="grid grid-cols-3 gap-2">
        {W_MACROS.map((m) => (
          <div
            key={m.key}
            className="rounded-[22px] p-3"
            style={{ background: m.bg, color: m.ink }}
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] opacity-65">
              {m.label}
            </p>
            <p className="led text-[28px] leading-none">{Math.round(v.totals[m.key])}</p>
            <p className="text-[11px] font-semibold">of {whole(v.targets[m.key])} g</p>
          </div>
        ))}
      </div>

      <ul className="space-y-2" aria-label="Eaten">
        {v.entries.map((e) => (
          <li key={`${e.kind}-${e.id}`}>
            <button
              type="button"
              onClick={() => v.onEntry(e)}
              className="flex w-full items-center gap-3 rounded-[22px] bg-[#1C1C1E] px-3.5 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F05A28]"
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#2A2A2D] text-[10px] font-bold"
                style={{ color: W_BADGE[e.source].color }}
                aria-hidden="true"
              >
                {W_BADGE[e.source].text}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold">{e.title}</span>
                <span className="block truncate text-xs text-[#8E8E93]">
                  {FOOD_SLOT_LABEL[e.slot]} · {SOURCE_LABEL[e.source]}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-bold tabular-nums">{whole(e.kcal)}</span>
                <span className="block text-[11px] text-[#8E8E93]">{g(e.protein_g)} P</span>
              </span>
            </button>
          </li>
        ))}
        {v.open.map((p) => (
          <li
            key={p.id}
            className="flex items-center gap-3 rounded-[22px] border-[1.5px] border-dashed border-[#3A3A3D] px-3.5 py-3"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold text-[#8E8E93]">
                {slotOf(p.slot)} · planned
              </span>
              <span className="block truncate text-xs text-[#8E8E93]">
                {p.title}, from your meal plan
              </span>
            </span>
            <button
              type="button"
              disabled={v.busyPlan === p.id}
              onClick={() => v.onAteIt(p)}
              aria-label={`Ate it: ${p.title}`}
              className="h-11 shrink-0 rounded-full bg-[#2A2A2D] px-4 font-bold text-[#F5F5F7] disabled:opacity-50"
            >
              Ate it
            </button>
          </li>
        ))}
        {!v.entries.length && !v.open.length && (
          <li className="rounded-[22px] border-[1.5px] border-dashed border-[#3A3A3D] px-4 py-5 text-center text-sm text-[#8E8E93]">
            Nothing logged {v.isToday ? "yet today" : "this day"}. Add what you ate below.
          </li>
        )}
      </ul>

      <div className="space-y-2.5 rounded-[28px] bg-[#1C1C1E] p-3.5">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8E8E93]">Add food</p>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["recipe", "From recipe", "bg-[#F5F5F7] text-[#0E0E0E]"],
              ["restaurant", "Restaurant", "bg-[#F05A28] text-[#0E0E0E]"],
              ["barcode", "Barcode", "bg-[#2A2A2D] text-[#F5F5F7]"],
            ] as const
          ).map(([mode, label, cls]) => (
            <button
              key={mode}
              type="button"
              onClick={() => v.onAdd(mode)}
              className={cn(
                "h-14 rounded-[18px] text-[13px] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F05A28] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1C1C1E]",
                cls,
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- Voxel

const V_TAG: Record<FoodSource, { text: string; color: string }> = {
  cooked: { text: "COOKED", color: "#B6F35C" },
  recipe: { text: "RECIPE", color: "#B6F35C" },
  restaurant: { text: "OUT", color: "#FFC94A" },
  barcode: { text: "SCAN", color: "#5AA9FF" },
  plan: { text: "PLAN", color: "#FF6FB5" },
};

const V_MACROS = [
  { key: "protein_g", label: "Protein", color: "#FF6FB5" },
  { key: "carbs_g", label: "Carbs", color: "#5AA9FF" },
  { key: "fat_g", label: "Fat", color: "#FFC94A" },
] as const;

const V_CARD = "rounded-2xl border-[1.5px] border-[#3A2E6B] bg-[#211A42]";

/** Voxel style: a pixel energy bar of ten blocks, macro bars, tagged meal rows and three chunky buttons. */
export function FoodLogVoxel(v: FoodLogView) {
  const kcal = progressOf(v.totals.kcal, v.targets.kcal);
  const blocks = Math.round(kcal.share * 10);
  return (
    <section aria-label="Food log" className="space-y-3 text-[#EDE9FF]">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="px-tag text-[#9B93C7]">
            {v.isToday ? "Today · " : ""}
            {v.day.toLocaleDateString(LOCALE, { weekday: "short", day: "numeric", month: "short" })}
          </p>
          <h2 className="px-font text-[34px] leading-none">Food log</h2>
        </div>
        <DayButtons
          {...v}
          className="h-11 w-11 rounded-[10px] border-[1.5px] border-[#3A2E6B] bg-[#211A42] text-[#EDE9FF] disabled:text-[#5a5288]"
        />
      </div>

      <button
        type="button"
        onClick={v.onTargets}
        aria-label={`Energy: ${whole(v.totals.kcal)} of ${whole(v.targets.kcal)} kcal. Change targets`}
        className={cn(
          V_CARD,
          "block w-full space-y-2.5 p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B6F35C]",
        )}
      >
        <span className="flex items-baseline justify-between">
          <span className="px-tag text-[11px] text-[#FFC94A]">Energy</span>
          <span className="px-font text-[26px] font-medium">
            <span className="text-[#B6F35C]">{Math.round(v.totals.kcal)}</span>{" "}
            <span className="text-[15px] text-[#9B93C7]">/ {Math.round(v.targets.kcal)} kcal</span>
          </span>
        </span>
        <span className="grid h-4 grid-cols-10 gap-[3px]" aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => (
            <span
              key={i}
              className={cn("rounded-[2px]", i < blocks ? "bg-[#B6F35C]" : "bg-[#14102A]")}
            />
          ))}
        </span>
        <span className="block text-xs text-[#9B93C7]">
          {leftText(v.totals.kcal, v.targets.kcal, "kcal")} ·{" "}
          {v.targets.suggested
            ? "suggested from your weight, tap to set"
            : "your target, tap to change"}
        </span>
      </button>

      <div className={cn(V_CARD, "space-y-2 px-3.5 py-3")}>
        {V_MACROS.map((m) => {
          const p = progressOf(v.totals[m.key], v.targets[m.key]);
          return (
            <div key={m.key}>
              <div className="flex justify-between text-[13px]">
                <span>{m.label}</span>
                <span className="px-font font-medium" style={{ color: m.color }}>
                  {Math.round(v.totals[m.key])} / {Math.round(v.targets[m.key])} g
                </span>
              </div>
              <div className="mt-1 h-2 rounded-[3px] bg-[#14102A]" aria-hidden="true">
                <div
                  className="h-full rounded-[3px]"
                  style={{ width: `${p.share * 100}%`, background: m.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <ul className="space-y-1.5" aria-label="Eaten">
        {v.entries.map((e) => (
          <li key={`${e.kind}-${e.id}`}>
            <button
              type="button"
              onClick={() => v.onEntry(e)}
              className="flex min-h-12 w-full items-center gap-2.5 rounded-xl border-[1.5px] border-[#3A2E6B] bg-[#211A42] px-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B6F35C]"
            >
              <span
                className="px-tag w-[46px] shrink-0 text-[9px]"
                style={{ color: V_TAG[e.source].color }}
                aria-hidden="true"
              >
                {V_TAG[e.source].text}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{e.title}</span>
                <span className="block truncate text-[11px] text-[#9B93C7]">
                  {FOOD_SLOT_LABEL[e.slot]} · {SOURCE_LABEL[e.source]}
                </span>
              </span>
              <span className="px-font shrink-0 font-medium tabular-nums">{whole(e.kcal)}</span>
            </button>
          </li>
        ))}
        {v.open.map((p) => (
          <li
            key={p.id}
            className="flex items-center gap-2.5 rounded-xl border-[1.5px] border-dashed border-[#3A2E6B] px-3 py-2"
          >
            <span className="min-w-0 flex-1 text-[#9B93C7]">
              <span className="block">{slotOf(p.slot)} · planned</span>
              <span className="block truncate text-[11px]">{p.title}</span>
            </span>
            <button
              type="button"
              disabled={v.busyPlan === p.id}
              onClick={() => v.onAteIt(p)}
              aria-label={`Ate it: ${p.title}`}
              className="px-font h-11 shrink-0 rounded-[10px] border-[1.5px] border-[#3A2E6B] bg-[#2A2152] px-3.5 font-medium text-[#EDE9FF] disabled:opacity-50"
            >
              Ate it
            </button>
          </li>
        ))}
        {!v.entries.length && !v.open.length && (
          <li className="rounded-xl border-[1.5px] border-dashed border-[#3A2E6B] px-4 py-5 text-center text-sm text-[#9B93C7]">
            No food logged {v.isToday ? "yet today" : "this day"}. Pick a button below.
          </li>
        )}
      </ul>

      <div className="grid grid-cols-3 gap-2 pb-1">
        {(
          [
            ["recipe", "Recipe", "bg-[#B6F35C] text-[#14210A] shadow-[0_4px_0_#6c9a2c]"],
            ["restaurant", "Restaurant", "bg-[#FFC94A] text-[#2a1e04] shadow-[0_4px_0_#a37a1c]"],
            ["barcode", "Barcode", "bg-[#5AA9FF] text-[#08182e] shadow-[0_4px_0_#2b67a8]"],
          ] as const
        ).map(([mode, label, cls]) => (
          <button
            key={mode}
            type="button"
            onClick={() => v.onAdd(mode)}
            className={cn(
              "px-font h-14 rounded-xl text-sm transition-transform active:translate-y-[3px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDE9FF]",
              cls,
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}

function DayButtons({
  canPrev,
  canNext,
  onPrev,
  onNext,
  className,
}: Pick<FoodLogView, "canPrev" | "canNext" | "onPrev" | "onNext"> & { className: string }) {
  return (
    <div className="flex shrink-0 gap-1.5">
      <button
        type="button"
        aria-label="Previous day"
        disabled={!canPrev}
        onClick={onPrev}
        className={cn("flex items-center justify-center", className)}
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Next day"
        disabled={!canNext}
        onClick={onNext}
        className={cn("flex items-center justify-center", className)}
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
