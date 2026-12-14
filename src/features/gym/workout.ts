import { parseRepRange } from "./progress";

export type DraftSet = { done: boolean; reps: string; weight: string };
export type DraftExercise = {
  itemId: string;
  exerciseId: string;
  name: string;
  plannedReps: string;
  plannedWeight: number | null;
  sets: DraftSet[];
  /** Shown under the name: where an estimated weight came from. */
  note?: string;
};

type PlanItem = {
  id: string;
  exercise_id: string;
  sets: number;
  reps: string;
  weight_kg: number | null;
  exercise: { name: string };
};

/** Start every set from the plan: lower end of the rep range, planned weight, not done. */
export function draftFromPlan(items: PlanItem[]): DraftExercise[] {
  return items.map((it) => {
    const range = parseRepRange(it.reps);
    return {
      itemId: it.id,
      exerciseId: it.exercise_id,
      name: it.exercise.name,
      plannedReps: it.reps,
      plannedWeight: it.weight_kg,
      sets: Array.from({ length: Math.max(1, it.sets) }, () => ({
        done: false,
        reps: range ? String(range.min) : "",
        weight: it.weight_kg != null ? String(it.weight_kg) : "",
      })),
    };
  });
}

/** Exercises added during a workout (not in the plan) get an id that starts with this. */
export const EXTRA_PREFIX = "extra:";
export const isExtra = (d: Pick<DraftExercise, "itemId">) => d.itemId.startsWith(EXTRA_PREFIX);

/** An exercise added in the middle of a workout: 3 sets of 8-12, at the estimated weight when there is one. */
export function extraExercise(
  ex: { id: string; name: string },
  weight: number | null,
  id: string = Math.random().toString(36).slice(2, 10),
): DraftExercise {
  return {
    itemId: `${EXTRA_PREFIX}${id}`,
    exerciseId: ex.id,
    name: ex.name,
    plannedReps: "8-12",
    plannedWeight: weight,
    sets: Array.from({ length: 3 }, () => ({
      done: false,
      reps: "8",
      weight: weight != null ? String(weight) : "",
    })),
  };
}

/** One more set, a copy of the last one (not done). */
export function withSetAdded(ex: DraftExercise): DraftExercise {
  const last = ex.sets[ex.sets.length - 1];
  return {
    ...ex,
    sets: [...ex.sets, { done: false, reps: last?.reps ?? "", weight: last?.weight ?? "" }],
  };
}

/** The last set taken off; an exercise keeps at least one set. */
export function withSetRemoved(ex: DraftExercise): DraftExercise {
  return ex.sets.length <= 1 ? ex : { ...ex, sets: ex.sets.slice(0, -1) };
}

/**
 * Can a saved, unfinished workout be picked up again? Yes while every exercise in it is still in the plan or was
 * added during the workout. Exercises taken out, added or with sets changed survive a reload.
 */
export function canResume(
  saved: readonly DraftExercise[],
  fresh: readonly DraftExercise[],
): boolean {
  const plan = new Set(fresh.map((f) => f.itemId));
  return saved.length > 0 && saved.every((d) => isExtra(d) || plan.has(d.itemId));
}

export type PlanAddition = {
  exerciseId: string;
  name: string;
  sets: number;
  reps: string;
  weight: number | null;
};

/**
 * Exercises added during the workout that were actually done, as they would go into the plan: as many sets as were
 * done, the planned rep range, and the heaviest weight lifted.
 */
export function planAdditions(draft: readonly DraftExercise[]): PlanAddition[] {
  return draft.filter(isExtra).flatMap((e) => {
    const done = e.sets.filter((x) => x.done);
    if (!done.length) return [];
    const weights = done.map((x) => num(x.weight)).filter((w): w is number => w !== null && w > 0);
    return [
      {
        exerciseId: e.exerciseId,
        name: e.name,
        sets: done.length,
        reps: e.plannedReps,
        weight: weights.length ? Math.max(...weights) : null,
      },
    ];
  });
}

const num = (s: string): number | null => {
  if (s.trim() === "") return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export type SetRow = {
  exercise_id: string;
  position: number;
  set_number: number;
  planned_reps: string;
  planned_weight_kg: number | null;
  reps: number | null;
  weight_kg: number | null;
  done: boolean;
};

/** Flatten the draft into one row per set, ready to insert. */
export function setRowsFromDraft(draft: DraftExercise[]): SetRow[] {
  return draft.flatMap((ex, position) =>
    ex.sets.map((s, i) => ({
      exercise_id: ex.exerciseId,
      position,
      set_number: i + 1,
      planned_reps: ex.plannedReps,
      planned_weight_kg: ex.plannedWeight,
      reps: num(s.reps) == null ? null : Math.round(num(s.reps)!),
      weight_kg: num(s.weight),
      done: s.done,
    })),
  );
}

/** Rough length: 40 s working + 90 s rest per set, 1 min setup per exercise. Rounded to 5 min. */
export function estimateMinutes(items: { sets: number }[]): number {
  if (!items.length) return 0;
  const seconds = items.reduce((n, it) => n + it.sets * 130 + 60, 0);
  return Math.max(5, Math.round(seconds / 60 / 5) * 5);
}

/** Next session after the one done last, in plan order. Falls back to the first session. */
export function suggestNext<S extends { id: string }>(
  sessions: S[],
  logsNewestFirst: { session_id: string | null }[],
): { session: S; reason: "first" | "after-last" } | null {
  if (!sessions.length) return null;
  const last = logsNewestFirst.find(
    (l) => l.session_id && sessions.some((s) => s.id === l.session_id),
  );
  if (!last) return { session: sessions[0]!, reason: "first" };
  const i = sessions.findIndex((s) => s.id === last.session_id);
  return { session: sessions[(i + 1) % sessions.length]!, reason: "after-last" };
}
