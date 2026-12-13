/** The numbers for the weekly recap card: Monday to Sunday of the week that contains `day`. */
export type RecapInput = {
  logs: readonly { id: string; finished_at: string }[];
  sets: readonly { log_id: string; done: boolean; weight_kg: number | null; reps: number | null }[];
  cooked: readonly { title: string; cooked_at: string; undone_at: string | null }[];
};
export type Recap = {
  from: Date;
  to: Date;
  workouts: number;
  sets: number;
  /** Kilograms lifted: weight × reps over all done sets. */
  volume: number;
  meals: number;
  /** The meal cooked most often, if any. */
  topMeal: string | null;
  /** Days with a workout or a cooked meal. */
  activeDays: number;
};

export function weekBounds(day: Date): { from: Date; to: Date } {
  const from = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate() - ((day.getDay() + 6) % 7),
  );
  const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7);
  return { from, to };
}

export function weekRecap(x: RecapInput, day: Date): Recap {
  const { from, to } = weekBounds(day);
  const inWeek = (iso: string) => {
    const t = Date.parse(iso);
    return t >= from.getTime() && t < to.getTime();
  };
  const logs = x.logs.filter((l) => inWeek(l.finished_at));
  const ids = new Set(logs.map((l) => l.id));
  const sets = x.sets.filter((s) => s.done && ids.has(s.log_id));
  const meals = x.cooked.filter((c) => !c.undone_at && inWeek(c.cooked_at));
  const counts = new Map<string, number>();
  for (const m of meals) counts.set(m.title, (counts.get(m.title) ?? 0) + 1);
  const topMeal =
    [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
  const days = new Set([
    ...logs.map((l) => new Date(l.finished_at).toDateString()),
    ...meals.map((m) => new Date(m.cooked_at).toDateString()),
  ]);
  return {
    from,
    to: new Date(to.getTime() - 1),
    workouts: logs.length,
    sets: sets.length,
    volume: Math.round(sets.reduce((v, s) => v + (s.weight_kg ?? 0) * (s.reps ?? 0), 0)),
    meals: meals.length,
    topMeal,
    activeDays: days.size,
  };
}
