import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { exercisesQuery, recordsQuery } from "./data";
import { estimateWeight, toHistory, type Estimate, type ExerciseInfo } from "./estimate";

/** A function that suggests a starting weight from your own workouts (see estimate.ts for how). */
export function useWeightEstimate(): (exercise: ExerciseInfo, reps: number) => Estimate | null {
  const records = useQuery(recordsQuery);
  const library = useQuery(exercisesQuery);
  const history = useMemo(
    () => (records.data ? toHistory(records.data.sets, records.data.dates) : []),
    [records.data],
  );
  const lib = useMemo(() => library.data ?? [], [library.data]);
  return useCallback(
    (exercise: ExerciseInfo, reps: number) => estimateWeight(exercise, reps, history, lib),
    [history, lib],
  );
}
