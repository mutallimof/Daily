/** Personal records: the heaviest set of each exercise (most reps breaks a tie), with the day it was lifted. */
export type RecordSet = {
  exercise_id: string;
  log_id: string;
  weight_kg: number | null;
  reps: number | null;
  done: boolean;
};
export type PR = { exerciseId: string; weight: number; reps: number; date: string };

export function personalRecords(
  sets: readonly RecordSet[],
  logDates: ReadonlyMap<string, string>,
): PR[] {
  const best = new Map<string, PR>();
  for (const s of sets) {
    if (!s.done || s.weight_kg == null || s.weight_kg <= 0) continue;
    const date = logDates.get(s.log_id);
    if (!date) continue;
    const reps = s.reps ?? 0;
    const cur = best.get(s.exercise_id);
    if (
      !cur ||
      s.weight_kg > cur.weight ||
      (s.weight_kg === cur.weight && reps > cur.reps) ||
      (s.weight_kg === cur.weight && reps === cur.reps && date < cur.date)
    )
      best.set(s.exercise_id, { exerciseId: s.exercise_id, weight: s.weight_kg, reps, date });
  }
  return [...best.values()].sort((a, b) => b.date.localeCompare(a.date) || b.weight - a.weight);
}

/** Exercises in a workout whose heaviest done set beats the previous record (exercises never done before do not count). */
export function newRecords(
  performed: readonly {
    exerciseId: string;
    sets: readonly { done: boolean; weight: number | null }[];
  }[],
  previous: ReadonlyMap<string, number>,
): string[] {
  const out: string[] = [];
  for (const e of performed) {
    const top = Math.max(
      0,
      ...e.sets.filter((s) => s.done && s.weight != null).map((s) => s.weight!),
    );
    const prev = previous.get(e.exerciseId);
    if (prev != null && top > prev) out.push(e.exerciseId);
  }
  return out;
}
