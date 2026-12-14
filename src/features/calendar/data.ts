import { useMemo } from "react";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { CookedLog } from "@/features/cook/cooked";
import type { FoodRow } from "@/features/food/log";
import { bodyWeightQuery, planQuery, profileQuery, scheduleQuery } from "@/features/gym/data";
import { nextScan } from "@/features/gym/body";
import { useGymDays } from "@/features/gym/use-gym-days";
import { householdQuery } from "@/features/social/data";
import {
  addDaysIso,
  buildDays,
  type CalendarEvent,
  type CalendarItem,
  type EventCategory,
  type PlannedMeal,
  type Repeat,
  type WorkoutLog,
} from "./model";

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
/** Local midnight of an ISO day, as a timestamp the database compares with. */
const startOf = (iso: string) => new Date(`${iso}T00:00:00`).toISOString();

/** Your entries and your kitchen's shared ones that touch [from, to], repeating ones included. */
export const eventsQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: ["calendar", "events", from, to],
    queryFn: async (): Promise<CalendarEvent[]> =>
      (
        check(
          await supabase
            .from("calendar_events")
            .select("*")
            .lte("date", to)
            .or(`date.gte.${from},repeat.neq.none`)
            .order("date"),
        ) ?? []
      ).filter((e) => e.repeat === "none" || !e.repeat_until || e.repeat_until >= from),
  });

const logsQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: ["calendar", "logs", from, to],
    queryFn: async (): Promise<WorkoutLog[]> =>
      check(
        await supabase
          .from("workout_logs")
          .select("id, session_id, session_name, started_at, finished_at")
          .gte("finished_at", startOf(from))
          .lt("finished_at", startOf(addDaysIso(to, 1)))
          .order("finished_at"),
      ) ?? [],
  });

const mealsQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: ["cook", "plan", "range", from, to],
    queryFn: async (): Promise<PlannedMeal[]> =>
      check(
        await supabase
          .from("meal_plan")
          .select("id, day, slot, title, people, recipe_id, kcal, cook_user_id")
          .gte("day", from)
          .lte("day", to)
          .order("day"),
      ) ?? [],
  });

const foodQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: ["food", "range", from, to],
    queryFn: async (): Promise<FoodRow[]> =>
      check(
        await supabase
          .from("food_log")
          .select("*")
          .gte("eaten_at", startOf(from))
          .lt("eaten_at", startOf(addDaysIso(to, 1))),
      ) ?? [],
  });

const cookedQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: ["cook", "cooked", "range", from, to],
    queryFn: async (): Promise<CookedLog[]> =>
      check(
        await supabase
          .from("cooked_log")
          .select("*")
          .gte("cooked_at", startOf(from))
          .lt("cooked_at", startOf(addDaysIso(to, 1))),
      ) ?? [],
  });

export type Calendar = {
  days: Map<string, CalendarItem[]>;
  members: { id: string; name: string; me: boolean }[];
  sessions: { id: string; name: string; exercises: number }[];
  me: string | null;
  loading: boolean;
  error: boolean;
  retry: () => void;
};

/** Everything the calendar shows for [from, to]. */
export function useCalendar(from: string, to: string): Calendar {
  const events = useQuery(eventsQuery(from, to));
  const scheduled = useQuery(scheduleQuery(from, to));
  const plan = useQuery(planQuery);
  const logs = useQuery(logsQuery(from, to));
  const meals = useQuery(mealsQuery(from, to));
  const food = useQuery(foodQuery(from, to));
  const cooked = useQuery(cookedQuery(from, to));
  const profile = useQuery(profileQuery);
  const weighIns = useQuery(bodyWeightQuery);
  const household = useQuery(householdQuery);
  const gymDays = useGymDays();

  const all = [events, scheduled, plan, logs, meals, food, cooked, profile];
  const me = profile.data?.id ?? null;
  const members = useMemo(
    () =>
      (household.data?.members ?? []).map((m) => ({
        id: m.user_id,
        name: m.me ? "You" : m.nickname ? m.nickname : "Kitchen member",
        me: m.me,
      })),
    [household.data],
  );
  const sessions = useMemo(
    () => (plan.data ?? []).map((s) => ({ id: s.id, name: s.name, exercises: s.items.length })),
    [plan.data],
  );
  const scanDate =
    profile.data && weighIns.data
      ? nextScan({
          logs: weighIns.data,
          everyDays: profile.data.measure_every_days ?? 14,
          picked: profile.data.next_measure_on ?? null,
          gymDays,
          today: new Date(),
        }).date
      : null;

  const days = useMemo(
    () =>
      buildDays({
        from,
        to,
        me,
        events: events.data ?? [],
        scheduled: scheduled.data ?? [],
        sessions,
        logs: logs.data ?? [],
        meals: meals.data ?? [],
        food: food.data ?? [],
        cooked: cooked.data ?? [],
        members: new Map(
          (household.data?.members ?? []).map((m) => [
            m.user_id,
            m.nickname || (m.me ? "You" : "Kitchen member"),
          ]),
        ),
        scanDate,
      }),
    [
      from,
      to,
      me,
      events.data,
      scheduled.data,
      sessions,
      logs.data,
      meals.data,
      food.data,
      cooked.data,
      household.data,
      scanDate,
    ],
  );

  return {
    days,
    members,
    sessions,
    me,
    loading: all.some((q) => q.isLoading),
    error: all.some((q) => q.isError),
    retry: () => all.forEach((q) => q.isError && void q.refetch()),
  };
}

export type EventInput = {
  category: EventCategory;
  title: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  repeat: Repeat;
  note: string | null;
  shared: boolean;
};

export const calendar = {
  async addEvent(e: EventInput): Promise<void> {
    check(await supabase.from("calendar_events").insert(e));
  },
  async deleteEvent(id: string): Promise<void> {
    check(await supabase.from("calendar_events").delete().eq("id", id));
  },
  async shareEvent(id: string, shared: boolean): Promise<void> {
    check(await supabase.from("calendar_events").update({ shared }).eq("id", id));
  },
  async setCook(mealId: string, cook: string | null): Promise<void> {
    check(await supabase.from("meal_plan").update({ cook_user_id: cook }).eq("id", mealId));
  },
  async removeMeal(mealId: string): Promise<void> {
    check(await supabase.from("meal_plan").delete().eq("id", mealId));
  },
  async planMeal(m: {
    day: string;
    slot: string;
    title: string;
    recipe_id: string | null;
    people: number;
    cook_user_id: string | null;
  }): Promise<void> {
    check(await supabase.from("meal_plan").upsert(m, { onConflict: "household_id,day,slot" }));
  },
};

/** Refreshes everything the calendar reads. */
export function useInvalidateCalendar() {
  const qc = useQueryClient();
  return async () => {
    await Promise.all(
      ["calendar", "gym", "cook", "food"].map((k) => qc.invalidateQueries({ queryKey: [k] })),
    );
  };
}
