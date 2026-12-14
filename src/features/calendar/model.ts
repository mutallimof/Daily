/**
 * The shared calendar: one list per day of everything that happens. Pure: no network, no React.
 *
 * Where things come from:
 * - workouts: planned (scheduled_sessions) and done (workout_logs, planned or not). A planned workout done that day
 *   shows once, as done.
 * - meals: planned (meal_plan, shared with the kitchen, with who cooks) and eaten (food log and cooked meals, your own).
 *   A planned meal you logged shows once, as eaten.
 * - the body scan day.
 * - your own entries (calendar_events): work, meetings, study, notes and the rest, with repeats; entries someone in
 *   your kitchen shared show too.
 * XP as the rest of the app gives it: 50 per workout, 20 per meal cooked, 10 per weigh-in.
 */
import type { Tables } from "@/integrations/supabase/types";
import type { CookedLog } from "@/features/cook/cooked";
import { entriesForDay, type FoodRow } from "@/features/food/log";

export type CalendarEvent = Tables<"calendar_events">;

export const EVENT_CATEGORIES = [
  "work",
  "meeting",
  "study",
  "university",
  "friends",
  "reservation",
  "flight",
  "ride",
  "note",
  "other",
] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];
export const isCategory = (v: unknown): v is EventCategory =>
  EVENT_CATEGORIES.includes(v as EventCategory);
export const CATEGORY_LABEL: Record<EventCategory, string> = {
  work: "Work",
  meeting: "Meeting",
  study: "Study",
  university: "University",
  friends: "Friends",
  reservation: "Reservation",
  flight: "Flight",
  ride: "Ride",
  note: "Note",
  other: "Other",
};
export const REPEATS = ["none", "weekdays", "weekly"] as const;
export type Repeat = (typeof REPEATS)[number];
export const REPEAT_LABEL: Record<Repeat, string> = {
  none: "Never",
  weekdays: "Weekdays",
  weekly: "Weekly",
};

export const XP = { workout: 50, meal: 20, weighIn: 10 } as const;

export type ItemKind = "workout" | "meal" | "scan" | "event" | "note";

export type CalendarItem = {
  key: string;
  kind: ItemKind;
  /** For events and notes. */
  category: EventCategory | null;
  date: string;
  /** "HH:MM" or null (any time). */
  time: string | null;
  endTime: string | null;
  title: string;
  detail: string;
  done: boolean;
  /** XP this gives (earned when done). */
  xp: number;
  /** For meals: who cooks (a name), when known. */
  cook: string | null;
  /** True when it came from someone else in the kitchen. */
  fromKitchen: boolean;
  ref: {
    eventId?: string | undefined;
    scheduledId?: string | undefined;
    sessionId?: string | undefined;
    logId?: string | undefined;
    mealPlanId?: string | undefined;
    foodId?: string | undefined;
    cookId?: string | undefined;
    repeat?: Repeat | undefined;
  };
};

export type Scheduled = { id: string; date: string; session_id: string };
export type WorkoutLog = Pick<
  Tables<"workout_logs">,
  "id" | "session_id" | "session_name" | "started_at" | "finished_at"
>;
export type PlannedMeal = Pick<
  Tables<"meal_plan">,
  "id" | "day" | "slot" | "title" | "people" | "recipe_id" | "kcal" | "cook_user_id"
>;
export type SessionInfo = { id: string; name: string; exercises: number };

export type CalendarInput = {
  from: string;
  to: string;
  me: string | null;
  events: readonly CalendarEvent[];
  scheduled: readonly Scheduled[];
  sessions: readonly SessionInfo[];
  logs: readonly WorkoutLog[];
  meals: readonly PlannedMeal[];
  food: readonly FoodRow[];
  cooked: readonly CookedLog[];
  /** user id → name, for the cook and shared entries. */
  members: ReadonlyMap<string, string>;
  scanDate: string | null;
};

// ---------------------------------------------------------------- dates

export const isoOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const dateOf = (iso: string) => new Date(`${iso}T12:00:00`);
export const addDaysIso = (iso: string, n: number) => {
  const d = dateOf(iso);
  d.setDate(d.getDate() + n);
  return isoOf(d);
};
/** Monday of the week of `iso`. */
export const weekStart = (iso: string) => {
  const d = dateOf(iso);
  return addDaysIso(iso, -((d.getDay() + 6) % 7));
};
export const daysBetween = (from: string, to: string): string[] => {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDaysIso(d, 1)) out.push(d);
  return out;
};
/** The 6 × 7 grid of a month view (Monday first), as ISO dates. */
export function monthDays(iso: string): string[] {
  const d = dateOf(iso);
  const first = isoOf(new Date(d.getFullYear(), d.getMonth(), 1, 12));
  const start = weekStart(first);
  return Array.from({ length: 42 }, (_, i) => addDaysIso(start, i));
}
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);
const timeOfIso = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/** The dates in [from, to] an event happens on, repeats included. */
export function occurrences(
  e: Pick<CalendarEvent, "date" | "repeat" | "repeat_until">,
  from: string,
  to: string,
): string[] {
  if (e.repeat === "none") return e.date >= from && e.date <= to ? [e.date] : [];
  const start = e.date > from ? e.date : from;
  const end = e.repeat_until && e.repeat_until < to ? e.repeat_until : to;
  if (start > end) return [];
  const weekday = dateOf(e.date).getDay();
  return daysBetween(start, end).filter((d) => {
    const w = dateOf(d).getDay();
    return e.repeat === "weekdays" ? w >= 1 && w <= 5 : w === weekday;
  });
}

// ---------------------------------------------------------------- building the days

const SLOT_TIME: Record<string, string> = {
  breakfast: "08:00",
  lunch: "12:30",
  snack: "16:00",
  dinner: "19:00",
};
const SLOT_LABEL: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};
const RANK: Record<ItemKind, number> = { scan: 0, workout: 1, meal: 2, event: 2, note: 9 };

const blank = (
  p: Partial<CalendarItem> & Pick<CalendarItem, "key" | "kind" | "date" | "title">,
): CalendarItem => ({
  category: null,
  time: null,
  endTime: null,
  detail: "",
  done: false,
  xp: 0,
  cook: null,
  fromKitchen: false,
  ref: {},
  ...p,
});

/** Every day from `from` to `to` with its items, in the order of the day. */
export function buildDays(input: CalendarInput): Map<string, CalendarItem[]> {
  const days = new Map<string, CalendarItem[]>(
    daysBetween(input.from, input.to).map((d) => [d, []]),
  );
  const push = (item: CalendarItem) => days.get(item.date)?.push(item);
  const sessions = new Map(input.sessions.map((s) => [s.id, s]));

  // workouts: done first, so a planned one done that day is not shown twice
  const doneSessions = new Set<string>();
  for (const l of input.logs) {
    const date = isoOf(new Date(l.finished_at));
    if (!days.has(date)) continue;
    const minutes = Math.round(
      (new Date(l.finished_at).getTime() - new Date(l.started_at).getTime()) / 60_000,
    );
    if (l.session_id) doneSessions.add(`${date}|${l.session_id}`);
    push(
      blank({
        key: `log:${l.id}`,
        kind: "workout",
        date,
        time: timeOfIso(l.started_at),
        title: l.session_name || "Workout",
        detail: minutes > 0 && minutes < 600 ? `Done · ${minutes} min` : "Done",
        done: true,
        xp: XP.workout,
        ref: { logId: l.id, sessionId: l.session_id ?? undefined },
      }),
    );
  }
  for (const s of input.scheduled) {
    if (!days.has(s.date) || doneSessions.has(`${s.date}|${s.session_id}`)) continue;
    const info = sessions.get(s.session_id);
    if (!info) continue;
    push(
      blank({
        key: `sched:${s.id}`,
        kind: "workout",
        date: s.date,
        title: info.name,
        detail: `${info.exercises} ${info.exercises === 1 ? "exercise" : "exercises"}`,
        xp: XP.workout,
        ref: { scheduledId: s.id, sessionId: s.session_id },
      }),
    );
  }

  // meals: what was eaten (your own), then planned meals not eaten yet
  for (const date of days.keys()) {
    const eaten = entriesForDay(input.food, input.cooked, input.me, dateOf(date));
    for (const e of eaten)
      push(
        blank({
          key: `${e.kind}:${e.id}`,
          kind: "meal",
          date,
          time: timeOfIso(e.at),
          title: `${SLOT_LABEL[e.slot] ?? "Meal"} · ${e.title}`,
          detail: `${Math.round(e.kcal).toLocaleString("en-GB")} kcal · ${e.kind === "cooked" ? "cooked" : "logged"}`,
          done: true,
          xp: e.kind === "cooked" ? XP.meal : 0,
          ref: { foodId: e.kind === "food" ? e.id : undefined, mealPlanId: e.plan_id ?? undefined },
        }),
      );
    for (const m of input.meals) {
      if (m.day !== date) continue;
      if (eaten.some((e) => e.plan_id === m.id || (m.recipe_id && e.recipe_id === m.recipe_id)))
        continue;
      const cook = m.cook_user_id ? (input.members.get(m.cook_user_id) ?? "Someone") : null;
      const who =
        m.cook_user_id && m.cook_user_id === input.me
          ? "You cook"
          : cook
            ? `${cook} cooks`
            : "No cook yet";
      push(
        blank({
          key: `plan:${m.id}`,
          kind: "meal",
          date,
          time: SLOT_TIME[m.slot] ?? null,
          title: `${SLOT_LABEL[m.slot] ?? "Meal"} · ${m.title}`,
          detail: `${who} · for ${m.people}`,
          cook: m.cook_user_id === input.me ? "You" : cook,
          xp: XP.meal,
          ref: { mealPlanId: m.id, cookId: m.cook_user_id ?? undefined },
        }),
      );
    }
  }

  // the body scan
  if (input.scanDate && days.has(input.scanDate))
    push(
      blank({
        key: `scan:${input.scanDate}`,
        kind: "scan",
        date: input.scanDate,
        title: "Body scan",
        detail: "Step on the gym scale, then log it in Profile",
        xp: XP.weighIn,
      }),
    );

  // your entries and the ones your kitchen shared
  for (const e of input.events) {
    const category = isCategory(e.category) ? e.category : "other";
    const repeat = (REPEATS as readonly string[]).includes(e.repeat)
      ? (e.repeat as Repeat)
      : "none";
    const mine = !input.me || e.user_id === input.me;
    const owner = mine ? null : (input.members.get(e.user_id) ?? "Your kitchen");
    for (const date of occurrences(e, input.from, input.to)) {
      const bits = [
        e.end_time ? `until ${hhmm(e.end_time)}` : "",
        repeat !== "none" ? `repeats ${REPEAT_LABEL[repeat].toLowerCase()}` : "",
        owner ? `from ${owner}` : e.shared ? "shared with your kitchen" : "",
        category === "note" ? "" : (e.note ?? ""),
      ].filter(Boolean);
      push(
        blank({
          key: `event:${e.id}:${date}`,
          kind: category === "note" ? "note" : "event",
          category,
          date,
          time: hhmm(e.start_time),
          endTime: hhmm(e.end_time),
          title: category === "note" ? (e.note ? `${e.title}: ${e.note}` : e.title) : e.title,
          detail: bits.join(" · "),
          fromKitchen: !mine,
          ref: { eventId: e.id, repeat },
        }),
      );
    }
  }

  for (const list of days.values())
    list.sort(
      (a, b) =>
        (a.kind === "note" ? 1 : 0) - (b.kind === "note" ? 1 : 0) ||
        (a.time ?? "").localeCompare(b.time ?? "") ||
        RANK[a.kind] - RANK[b.kind] ||
        a.title.localeCompare(b.title),
    );
  return days;
}

/** XP earned on a day (done things) and XP still open (planned). */
export function dayXp(items: readonly CalendarItem[]): { earned: number; open: number } {
  return items.reduce(
    (s, i) => (i.done ? { ...s, earned: s.earned + i.xp } : { ...s, open: s.open + i.xp }),
    { earned: 0, open: 0 },
  );
}

/** Colour keys of a day for the week strip and month dots: one per kind, workouts first. */
export function dayDots(
  items: readonly CalendarItem[],
): ("workout" | "meal" | "event" | "scan" | "note")[] {
  const kinds = new Set(items.map((i) => i.kind));
  return (["workout", "meal", "event", "scan", "note"] as const).filter((k) => kinds.has(k));
}

/** A finished workout on that day (for the check mark). */
export const hasDoneWorkout = (items: readonly CalendarItem[]) =>
  items.some((i) => i.kind === "workout" && i.done);

// ---------------------------------------------------------------- the add form

export type EntryDraft = {
  category: EventCategory;
  title: string;
  date: string;
  start: string;
  end: string;
  repeat: Repeat;
  note: string;
  shared: boolean;
};

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Checks the add form; times are optional, an end time needs a start time before it. */
export function parseEntry(d: EntryDraft):
  | {
      ok: true;
      value: {
        category: EventCategory;
        title: string;
        date: string;
        start_time: string | null;
        end_time: string | null;
        repeat: Repeat;
        note: string | null;
        shared: boolean;
      };
    }
  | { ok: false; error: string } {
  const title = d.title.trim().replace(/\s+/g, " ") || (d.category === "note" ? "Note" : "");
  if (!title) return { ok: false, error: "Give it a title" };
  if (title.length > 200) return { ok: false, error: "The title is too long" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return { ok: false, error: "Pick a date" };
  const start = d.start.trim() || null;
  const end = d.end.trim() || null;
  if (start && !TIME_RE.test(start)) return { ok: false, error: "Start time looks wrong (HH:MM)" };
  if (end && !TIME_RE.test(end)) return { ok: false, error: "End time looks wrong (HH:MM)" };
  if (end && !start) return { ok: false, error: "Add a start time too" };
  if (start && end && end <= start) return { ok: false, error: "The end must be after the start" };
  const note = d.note.trim().slice(0, 1000) || null;
  if (d.category === "note" && !note && !d.title.trim())
    return { ok: false, error: "Write the note" };
  return {
    ok: true,
    value: {
      category: d.category,
      title,
      date: d.date,
      start_time: start,
      end_time: end,
      repeat: d.repeat,
      note,
      shared: d.shared,
    },
  };
}
