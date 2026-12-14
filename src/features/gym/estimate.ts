/**
 * Starting weight for an exercise, worked out from what you have lifted. Pure: no network, no React.
 *
 * How (the order matters; the first one that has data wins):
 * 1. The same exercise: your best set of the last workout that had it, turned into an estimated one-rep max with the
 *    Epley formula (1RM = weight × (1 + reps / 30)) and back down to the reps you are aiming for. Sets above 12 reps
 *    are skipped: prediction equations get much less accurate past about 10 reps (LeSuer et al. 1997, J Strength
 *    Cond Res 11(4):211-213; Reynolds et al. 2006, J Strength Cond Res 20(3):584-592; Mayhew et al. 2008, J Strength
 *    Cond Res 22(5):1570-1577).
 * 2. The same movement with a barbell or with dumbbells: a pair of dumbbells is about 80 % of the barbell, so one
 *    dumbbell is about 40 % (56 men, 1RM dumbbell bench ≈ 0.8 × barbell bench: Arkansas State University thesis,
 *    arch.astate.edu/all-etd/866). Only barbell ↔ dumbbell: machines differ too much from brand to brand to convert
 *    (free weights vs. Hammer Strength, J Strength Cond Res 2010, 24(11):2984-2988; Smith machine vs. free weights,
 *    J Strength Cond Res 2005, 19(1):169-176).
 * 3. Another exercise of the same movement with the same equipment (say two lat pulldown grips).
 * Anything carried over from another exercise is cut by 10 % to stay on the safe side.
 * 4. A rough guess for a new movement: the same muscle group and the same equipment (a dumbbell fly from your
 *    dumbbell press, say), cut by 30 %. Different movements load muscles very differently, so this is only a start:
 *    the app marks it and asks for one light test set first.
 * Every estimate is rounded DOWN to a weight the gym has. Nothing found: no number. The app then says to start light.
 *
 * These are estimates for planning a set, not tested maxima.
 */

export type HistorySet = {
  exercise_id: string;
  weight_kg: number | null;
  reps: number | null;
  done: boolean;
  /** Day of the workout, "YYYY-MM-DD". */
  date: string;
};

export type ExerciseInfo = {
  id: string;
  name: string;
  family: string;
  equipment: string;
  muscle_group?: string | null;
};

export type Estimate = {
  /** Weight per set, kg (for dumbbells: one dumbbell). */
  weight: number;
  /** Where it came from, in words for the screen. */
  basis: string;
  /**
   * "history": the same exercise; "related": the same movement (less sure); "rough": another movement for the same
   * muscles (do a light test set first).
   */
  kind: "history" | "related" | "rough";
};

/** Sets past this many reps are not used: prediction equations are unreliable there. */
export const MAX_REPS_FOR_ESTIMATE = 12;
/** Carrying a number over from another exercise: 10 % lower to stay on the safe side. */
export const RELATED_SAFETY = 0.9;
/** One dumbbell compared with the barbell version of the same press or row. */
export const DUMBBELL_PER_BARBELL = 0.4;
/** A different movement for the same muscles: 30 % lower, and only a start. */
export const ROUGH_SAFETY = 0.7;

export const epley1RM = (weight: number, reps: number) => weight * (1 + reps / 30);
export const weightForReps = (oneRM: number, reps: number) => oneRM / (1 + reps / 30);

/** Steps a gym usually has: dumbbells 1 kg up to 10, then 2 kg; everything else 2.5 kg. Always rounds down. */
export function roundDown(kg: number, equipment: string): number {
  if (!(kg > 0)) return 0;
  const step = equipment === "dumbbell" ? (kg <= 10 ? 1 : 2) : 2.5;
  return Math.floor(kg / step + 1e-9) * step;
}

type Best = { oneRM: number; weight: number; reps: number; date: string };

/** The best estimated 1RM from the most recent day an exercise was done (only finished sets of 1 to 12 reps). */
export function latestBest(sets: readonly HistorySet[], exerciseId: string): Best | null {
  const usable = sets.filter(
    (s) =>
      s.exercise_id === exerciseId &&
      s.done &&
      s.weight_kg != null &&
      s.weight_kg > 0 &&
      s.reps != null &&
      s.reps >= 1 &&
      s.reps <= MAX_REPS_FOR_ESTIMATE,
  );
  if (!usable.length) return null;
  const last = usable.reduce((d, s) => (s.date > d ? s.date : d), "");
  let best: Best | null = null;
  for (const s of usable) {
    if (s.date !== last) continue;
    const oneRM = epley1RM(s.weight_kg!, s.reps!);
    if (!best || oneRM > best.oneRM)
      best = { oneRM, weight: s.weight_kg!, reps: s.reps!, date: s.date };
  }
  return best;
}

const short = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const setText = (b: Best) => `${b.weight} kg × ${b.reps}`;

/** Equipment factor for carrying a 1RM from one exercise to another of the same movement; null when not sensible. */
function equipmentFactor(from: string, to: string): number | null {
  if (from === to) return 1;
  if (from === "barbell" && to === "dumbbell") return DUMBBELL_PER_BARBELL;
  if (from === "dumbbell" && to === "barbell") return 1 / DUMBBELL_PER_BARBELL;
  return null;
}

/**
 * A starting weight for `target` at `reps` reps (use the low end of the rep range), or null when there is nothing to
 * go on. `library` is used to find similar exercises.
 */
export function estimateWeight(
  target: ExerciseInfo,
  reps: number,
  history: readonly HistorySet[],
  library: readonly ExerciseInfo[],
): Estimate | null {
  const r = Math.min(Math.max(1, Math.round(reps) || 8), MAX_REPS_FOR_ESTIMATE);

  const own = latestBest(history, target.id);
  if (own) {
    const w = roundDown(weightForReps(own.oneRM, r), target.equipment);
    if (w > 0)
      return {
        weight: w,
        kind: "history",
        basis: `From your ${setText(own)} on ${short(own.date)}`,
      };
  }

  // Similar exercises you have done: same movement family, convertible equipment. Most recent first.
  const done = new Set(history.map((h) => h.exercise_id));
  const candidates = library
    .filter(
      (e) =>
        e.id !== target.id &&
        done.has(e.id) &&
        e.family === target.family &&
        e.family !== "stretch" &&
        e.family !== "cardio" &&
        equipmentFactor(e.equipment, target.equipment) !== null,
    )
    .map((e) => ({ e, best: latestBest(history, e.id) }))
    .filter((c): c is { e: ExerciseInfo; best: Best } => c.best !== null)
    .sort((a, b) => b.best.date.localeCompare(a.best.date) || b.best.oneRM - a.best.oneRM);
  const pick = candidates[0];
  if (!pick) return roughGuess(target, r, history, library, done);
  const factor = equipmentFactor(pick.e.equipment, target.equipment)!;
  const w = roundDown(
    weightForReps(pick.best.oneRM * factor * RELATED_SAFETY, r),
    target.equipment,
  );
  if (w <= 0) return null;
  return {
    weight: w,
    kind: "related",
    basis: `Estimated from your ${pick.e.name} (${setText(pick.best)}, ${short(pick.best.date)})`,
  };
}

const NO_ROUGH = new Set(["stretch", "cardio", "mobility", "plyometric"]);

/** Level 4: the same muscle group and equipment, another movement. Uses the strongest such lift you did lately. */
function roughGuess(
  target: ExerciseInfo,
  reps: number,
  history: readonly HistorySet[],
  library: readonly ExerciseInfo[],
  done: ReadonlySet<string>,
): Estimate | null {
  if (!target.muscle_group || NO_ROUGH.has(target.family)) return null;
  const pick = library
    .filter(
      (e) =>
        e.id !== target.id &&
        done.has(e.id) &&
        e.muscle_group === target.muscle_group &&
        e.equipment === target.equipment &&
        !NO_ROUGH.has(e.family),
    )
    .map((e) => ({ e, best: latestBest(history, e.id) }))
    .filter((c): c is { e: ExerciseInfo; best: Best } => c.best !== null)
    .sort((a, b) => b.best.date.localeCompare(a.best.date))[0];
  if (!pick) return null;
  const w = roundDown(weightForReps(pick.best.oneRM * ROUGH_SAFETY, reps), target.equipment);
  if (w <= 0) return null;
  return {
    weight: w,
    kind: "rough",
    basis: `Rough guess from your ${pick.e.name} (${setText(pick.best)}). Do one light test set first`,
  };
}

/** Records query rows (with the log's date looked up) as history. */
export function toHistory(
  sets: readonly {
    exercise_id: string;
    log_id: string;
    weight_kg: number | null;
    reps: number | null;
    done: boolean;
  }[],
  dates: ReadonlyMap<string, string>,
): HistorySet[] {
  return sets.flatMap((s) => {
    const date = dates.get(s.log_id);
    return date ? [{ ...s, date }] : [];
  });
}
