import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Loading, QueryError } from "@/components/states";
import { cn } from "@/lib/utils";
import type { SkinId } from "@/lib/skins";
import { useCalendar } from "./data";
import { AddEntryDialog } from "./AddEntryDialog";
import { AiPlanDialog } from "./AiPlanDialog";
import { ItemDialog } from "./ItemDialog";
import {
  addDaysIso,
  dateOf,
  dayDots,
  dayXp,
  hasDoneWorkout,
  isoOf,
  monthDays,
  weekStart,
  type CalendarItem,
  type EventCategory,
} from "./model";

export type CalendarView = "week" | "month";

/** Colours of the kinds of things, per style. */
const COLORS: Record<SkinId, Record<string, string>> = {
  widgets: {
    workout: "#F05A28",
    meal: "#B9C46A",
    event: "#E3B5FF",
    friends: "#FFB8D7",
    travel: "#8EC5FF",
    scan: "#F5F5F7",
    note: "#8E8E93",
  },
  voxel: {
    workout: "#B6F35C",
    meal: "#FFC94A",
    event: "#5AA9FF",
    friends: "#FF6FB5",
    travel: "#EDE9FF",
    scan: "#EDE9FF",
    note: "#9B93C7",
  },
};
const colorKey = (i: Pick<CalendarItem, "kind" | "category">) =>
  i.kind !== "event"
    ? i.kind
    : i.category === "friends"
      ? "friends"
      : i.category === "flight" || i.category === "ride" || i.category === "reservation"
        ? "travel"
        : "event";

const TAG: Record<string, string> = {
  workout: "WORKOUT",
  meal: "MEAL",
  scan: "SCAN",
  note: "NOTE",
};
const tagOf = (i: CalendarItem) =>
  i.kind === "event" ? (i.category ?? "other").toUpperCase().slice(0, 8) : (TAG[i.kind] ?? "");

const THEME = {
  widgets: {
    root: "space-y-3 text-[#F5F5F7]",
    eyebrow: "text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E8E93]",
    h1: "font-heading text-[52px] font-black uppercase leading-[0.85]",
    title: "Calendar",
    seg: "flex h-11 rounded-full bg-[#1C1C1E] p-[3px] text-[13px] font-bold",
    segOn: "rounded-full bg-[#F5F5F7] px-3 text-[#0E0E0E]",
    segOff: "rounded-full px-3 text-[#8E8E93]",
    arrow: "h-11 w-11 rounded-full bg-[#1C1C1E] text-[#F5F5F7]",
    day: "rounded-2xl bg-[#1C1C1E] text-[#F5F5F7]",
    daySel: "rounded-2xl bg-[#F05A28] text-[#0E0E0E]",
    dayName: "text-[10px] font-bold",
    dayNum: "led text-xl leading-tight",
    dayLabel: "text-base font-bold",
    xp: "text-xs font-bold text-[#F05A28]",
    item: "rounded-[20px] bg-[#1C1C1E]",
    hero: "rounded-[22px] bg-[#F05A28] text-[#0E0E0E]",
    heroTitle: "font-heading text-[22px] font-black uppercase leading-[0.95]",
    heroBtn: "h-11 rounded-full bg-[#0E0E0E] px-4 font-bold text-[#F5F5F7]",
    time: "w-11 shrink-0 text-xs font-bold text-[#8E8E93]",
    muted: "text-[#8E8E93]",
    note: "rounded-[20px] border-[1.5px] border-dashed border-[#3A3A3D] text-[#C7C7CC]",
    empty: "rounded-[20px] border-[1.5px] border-dashed border-[#3A3A3D] text-[#8E8E93]",
    add: "h-[52px] rounded-full bg-[#F5F5F7] font-bold text-[#0E0E0E]",
    ai: "h-[52px] rounded-full bg-[#1C1C1E] font-bold text-[#F5F5F7]",
    cook: "rounded-full bg-[#FFB8D7] text-[#2a1020]",
    month: "rounded-2xl bg-[#1C1C1E]",
    monthSel: "bg-[#F05A28] text-[#0E0E0E] rounded-xl",
    focus: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F05A28]",
  },
  voxel: {
    root: "space-y-3 text-[#EDE9FF]",
    eyebrow: "px-tag text-[#9B93C7]",
    h1: "px-font text-[32px] leading-none",
    title: "Quest calendar",
    seg: "flex h-11 rounded-[10px] border-[1.5px] border-[#3A2E6B] bg-[#211A42] p-[3px] px-font text-[13px]",
    segOn: "rounded-[7px] bg-[#B6F35C] px-2.5 text-[#14210A]",
    segOff: "rounded-[7px] px-2.5 text-[#9B93C7]",
    arrow: "h-11 w-11 rounded-[10px] border-[1.5px] border-[#3A2E6B] bg-[#211A42] text-[#EDE9FF]",
    day: "rounded-[10px] border-[1.5px] border-[#3A2E6B] bg-[#211A42]",
    daySel: "rounded-[10px] border-2 border-[#B6F35C] bg-[#2E3A1C]",
    dayName: "px-tag text-[8px] text-[#9B93C7]",
    dayNum: "px-font text-[19px] leading-tight",
    dayLabel: "px-font text-lg",
    xp: "px-tag text-[10px] text-[#FFC94A]",
    item: "rounded-xl border-[1.5px] border-[#3A2E6B] bg-[#211A42]",
    hero: "rounded-xl border-2 border-[#B6F35C] bg-[#2E3A1C]",
    heroTitle: "px-font text-[19px] leading-tight",
    heroBtn:
      "px-font h-11 rounded-[10px] bg-[#B6F35C] px-3 font-bold text-[#14210A] shadow-[0_3px_0_#6c9a2c] active:translate-y-[2px] active:shadow-none",
    time: "px-font w-10 shrink-0 text-sm text-[#9B93C7]",
    muted: "text-[#9B93C7]",
    note: "rounded-xl border-[1.5px] border-dashed border-[#3A2E6B] text-[#d6d0f5]",
    empty: "rounded-xl border-[1.5px] border-dashed border-[#3A2E6B] text-[#9B93C7]",
    add: "px-font h-[54px] rounded-xl bg-[#B6F35C] text-[17px] text-[#14210A] shadow-[0_4px_0_#6c9a2c] active:translate-y-[3px] active:shadow-none",
    ai: "px-font h-[54px] rounded-xl bg-[#5AA9FF] text-[17px] text-[#08182e] shadow-[0_4px_0_#2b67a8] active:translate-y-[3px] active:shadow-none",
    cook: "rounded-md border-[1.5px] border-[#FF6FB5] bg-[#3a1426] text-[#FF6FB5] px-font",
    month: "rounded-xl border-[1.5px] border-[#3A2E6B] bg-[#211A42]",
    monthSel: "bg-[#2E3A1C] outline outline-2 outline-[#B6F35C] rounded-lg",
    focus: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B6F35C]",
  },
} as const;

const LOCALE = "en-GB";
const WEEKDAY = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

/**
 * One calendar for everything: workouts (planned and done), meals (planned, with who cooks, and eaten), the body scan
 * day, and your own entries. Week or month; the selected day's list underneath.
 */
export function CalendarScreen({
  skin,
  day,
  view,
  onDay,
  onView,
}: {
  skin: SkinId;
  day: string;
  view: CalendarView;
  onDay: (iso: string) => void;
  onView: (v: CalendarView) => void;
}) {
  const t = THEME[skin];
  const colors = COLORS[skin];
  const today = isoOf(new Date());
  const range =
    view === "week"
      ? { from: weekStart(day), to: addDaysIso(weekStart(day), 6) }
      : (() => {
          const grid = monthDays(day);
          return { from: grid[0]!, to: grid[41]! };
        })();
  const cal = useCalendar(range.from, range.to);
  const [adding, setAdding] = useState<{ category?: EventCategory | "workout" | "meal" } | null>(
    null,
  );
  const [open, setOpen] = useState<CalendarItem | null>(null);
  const [planning, setPlanning] = useState(false);

  const items = cal.days.get(day) ?? [];
  const xp = dayXp(items);
  const d = dateOf(day);
  const step = (n: number) =>
    onDay(
      view === "week"
        ? addDaysIso(day, 7 * n)
        : isoOf(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)),
    );

  return (
    <section aria-label="Calendar" className={t.root}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className={t.eyebrow}>
            {d.toLocaleDateString(LOCALE, { month: "long", year: "numeric" })}
          </p>
          <h1 className={t.h1}>{t.title}</h1>
        </div>
        <div className={t.seg} role="tablist" aria-label="View">
          {(["week", "month"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => onView(v)}
              className={cn(view === v ? t.segOn : t.segOff, t.focus)}
            >
              {v === "week" ? "Week" : "Month"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Previous ${view}`}
          onClick={() => step(-1)}
          className={cn("flex items-center justify-center", t.arrow, t.focus)}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onDay(today)}
          disabled={day === today}
          className={cn("h-11 flex-1 text-sm font-semibold disabled:opacity-50", t.muted, t.focus)}
        >
          Today
        </button>
        <button
          type="button"
          aria-label={`Next ${view}`}
          onClick={() => step(1)}
          className={cn("flex items-center justify-center", t.arrow, t.focus)}
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {cal.error && <QueryError onRetry={cal.retry} />}

      {view === "week" ? (
        <div className="grid grid-cols-7 gap-1" role="group" aria-label="Days of the week">
          {Array.from({ length: 7 }, (_, i) => addDaysIso(range.from, i)).map((iso, i) => {
            const list = cal.days.get(iso) ?? [];
            const selected = iso === day;
            return (
              <button
                key={iso}
                type="button"
                aria-pressed={selected}
                aria-label={`${dateOf(iso).toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" })}, ${list.length} things${hasDoneWorkout(list) ? ", workout done" : ""}`}
                onClick={() => onDay(iso)}
                className={cn(
                  "flex min-h-[4.75rem] flex-col items-center justify-center py-2",
                  selected ? t.daySel : t.day,
                  t.focus,
                )}
              >
                <span className={t.dayName}>{WEEKDAY[i]}</span>
                <span
                  className={cn(
                    t.dayNum,
                    iso === today && !selected && "underline underline-offset-4",
                  )}
                >
                  {dateOf(iso).getDate()}
                </span>
                <Dots items={list} colors={colors} selected={selected && skin === "widgets"} />
              </button>
            );
          })}
        </div>
      ) : (
        <div className={cn("p-2", t.month)}>
          <div className="grid grid-cols-7 text-center">
            {WEEKDAY.map((w) => (
              <span key={w} className={cn("py-1", t.dayName)}>
                {w.slice(0, 2)}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-1" role="group" aria-label="Days of the month">
            {monthDays(day).map((iso) => {
              const list = cal.days.get(iso) ?? [];
              const inMonth = dateOf(iso).getMonth() === d.getMonth();
              const selected = iso === day;
              return (
                <button
                  key={iso}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${dateOf(iso).toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" })}, ${list.length} things`}
                  onClick={() => onDay(iso)}
                  className={cn(
                    "flex min-h-12 flex-col items-center justify-center",
                    !inMonth && "opacity-40",
                    selected && t.monthSel,
                    t.focus,
                  )}
                >
                  <span
                    className={cn(
                      "text-sm font-semibold",
                      iso === today && "underline underline-offset-4",
                    )}
                  >
                    {dateOf(iso).getDate()}
                  </span>
                  <Dots items={list} colors={colors} selected={selected && skin === "widgets"} />
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-baseline justify-between gap-2">
        <h2 className={t.dayLabel}>
          {d.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "short" })}
        </h2>
        {(xp.earned > 0 || xp.open > 0) && (
          <span className={t.xp}>
            {xp.earned > 0 ? `+${xp.earned} XP earned` : `+${xp.open} XP to get`}
          </span>
        )}
      </div>

      {cal.loading ? (
        <Loading rows={3} className="h-14" />
      ) : (
        <ul
          className="space-y-[7px]"
          aria-label={`Plans for ${d.toLocaleDateString(LOCALE, { weekday: "long" })}`}
        >
          {items.map((item) => (
            <li key={item.key}>
              <ItemRow
                item={item}
                skin={skin}
                today={today}
                color={colors[colorKey(item)] ?? "#888"}
                onOpen={() => setOpen(item)}
              />
            </li>
          ))}
          {!items.length && (
            <li className={cn("px-4 py-5 text-center text-sm", t.empty)}>
              Nothing here yet. Add a plan, a meal or a note.
            </li>
          )}
        </ul>
      )}

      <div className="grid grid-cols-2 gap-2 pb-1">
        <button type="button" onClick={() => setAdding({})} className={cn(t.add, t.focus)}>
          + Add
        </button>
        <button type="button" onClick={() => setPlanning(true)} className={cn(t.ai, t.focus)}>
          Ask AI to plan
        </button>
      </div>

      {adding && (
        <AddEntryDialog
          day={day}
          sessions={cal.sessions}
          members={cal.members}
          me={cal.me}
          initial={adding.category}
          onClose={() => setAdding(null)}
        />
      )}
      {open && <ItemDialog item={open} members={cal.members} onClose={() => setOpen(null)} />}
      {planning && <AiPlanDialog from={day} onClose={() => setPlanning(false)} />}
    </section>
  );
}

function Dots({
  items,
  colors,
  selected,
}: {
  items: readonly CalendarItem[];
  colors: Record<string, string>;
  selected: boolean;
}) {
  const done = hasDoneWorkout(items);
  return (
    <span className="flex h-3 items-center justify-center gap-0.5" aria-hidden="true">
      {done && (
        <Check
          className="h-3 w-3"
          strokeWidth={3.5}
          style={{ color: selected ? "#0E0E0E" : colors["workout"] }}
        />
      )}
      {dayDots(items)
        .filter((k) => !(done && k === "workout"))
        .slice(0, 3)
        .map((k) => (
          <span
            key={k}
            className="h-[5px] w-[5px] rounded-full"
            style={{ background: selected ? "#0E0E0E" : colors[k] }}
          />
        ))}
    </span>
  );
}

function ItemRow({
  item,
  skin,
  today,
  color,
  onOpen,
}: {
  item: CalendarItem;
  skin: SkinId;
  today: string;
  color: string;
  onOpen: () => void;
}) {
  const t = THEME[skin];
  const startable =
    item.kind === "workout" && !item.done && item.ref.sessionId && item.date >= today;

  if (item.kind === "note")
    return (
      <button
        type="button"
        onClick={onOpen}
        className={cn("w-full px-3 py-2.5 text-left text-[13px]", t.note, t.focus)}
      >
        <span className={cn("mr-1 text-[10px] font-bold tracking-[0.12em]", t.muted)}>NOTE ·</span>
        {item.title}
      </button>
    );

  if (startable)
    return (
      <div className={cn("flex items-center gap-2.5 px-3 py-2.5", t.hero)}>
        <button type="button" onClick={onOpen} className={cn("min-w-0 flex-1 text-left", t.focus)}>
          <span className={cn("block", t.heroTitle)}>{item.title}</span>
          <span className="block text-[11px] font-semibold opacity-80">
            {item.detail} · +{item.xp} XP
          </span>
        </button>
        <Link
          to="/gym/workout/$id"
          params={{ id: item.ref.sessionId! }}
          className={cn("flex shrink-0 items-center", t.heroBtn)}
          aria-label={`Start ${item.title}`}
        >
          Start
        </Link>
      </div>
    );

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn("flex w-full items-center gap-2.5 px-3 py-2.5 text-left", t.item, t.focus)}
    >
      <span className={t.time}>{item.time ?? "Any"}</span>
      {skin === "widgets" ? (
        <span
          className="w-1 self-stretch rounded-sm"
          style={{ background: color }}
          aria-hidden="true"
        />
      ) : (
        <span className="px-tag w-12 shrink-0 text-[8px]" style={{ color }} aria-hidden="true">
          {tagOf(item)}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">{item.title}</span>
        {item.detail && (
          <span className={cn("block truncate text-[11px]", t.muted)}>{item.detail}</span>
        )}
      </span>
      {item.done ? (
        <Check className="h-4 w-4 shrink-0" strokeWidth={3} style={{ color }} aria-label="Done" />
      ) : item.cook ? (
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center text-sm font-extrabold",
            t.cook,
          )}
          role="img"
          aria-label={`Cook: ${item.cook}`}
        >
          {item.cook.slice(0, 1).toUpperCase()}
        </span>
      ) : null}
    </button>
  );
}
