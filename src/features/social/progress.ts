import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** One reward system for both styles: worked out in the database (migration 0022), the same for friends. */
export type Progress = {
  xp: number;
  level: number;
  level_start: number;
  next_level: number;
  streak: number;
  workouts: number;
  meals: number;
  weigh_ins: number;
};

/** How XP is earned (also written in migration 0022). */
export const XP_RULES = [
  ["Finished workout", 50],
  ["Meal cooked", 20],
  ["Weigh-in", 10],
] as const;

export function readProgress(json: unknown): Progress | null {
  const p = json as Partial<Progress> | null;
  if (!p || typeof p.xp !== "number" || typeof p.level !== "number") return null;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  return {
    xp: n(p.xp),
    level: Math.max(1, n(p.level)),
    level_start: n(p.level_start),
    next_level: Math.max(n(p.next_level), n(p.xp) + 1),
    streak: n(p.streak),
    workouts: n(p.workouts),
    meals: n(p.meals),
    weigh_ins: n(p.weigh_ins),
  };
}

/** Share of the way to the next level, 0-1. */
export const levelShare = (p: Progress) =>
  Math.min(1, Math.max(0, (p.xp - p.level_start) / Math.max(1, p.next_level - p.level_start)));

/** Your progress; null before migration 0022 is run. */
export const progressQuery = queryOptions({
  queryKey: ["gym", "progress"],
  queryFn: async (): Promise<Progress | null> => {
    const { data, error } = await supabase.rpc("my_progress");
    if (error) return null;
    return readProgress(data);
  },
});
export const useProgress = () => useQuery(progressQuery).data ?? null;

/** Goals are kept as one text, "Legs, General fitness"; up to three. */
export const GOALS = [
  "Wider shoulders",
  "Stronger back",
  "Bigger arms",
  "Legs",
  "General fitness",
] as const;
export const MAX_GOALS = 3;
export const parseGoals = (text: string | null | undefined): string[] =>
  (text ?? "")
    .split(",")
    .map((g) => g.trim())
    .filter(Boolean)
    .slice(0, MAX_GOALS);
export const joinGoals = (goals: readonly string[]) => goals.slice(0, MAX_GOALS).join(", ");
/** Picks or unpicks a goal; a fourth pick replaces the oldest. */
export function toggleGoal(goals: readonly string[], g: string): string[] {
  if (goals.includes(g)) return goals.filter((x) => x !== g);
  return [...goals, g].slice(-MAX_GOALS);
}

/** Nicknames: 3-20 letters, digits, _ or . (the same rule as in the database). */
export const NICKNAME_RE = /^[A-Za-z0-9_.]{3,20}$/;
export function nicknameError(n: string): string | null {
  const v = n.trim().replace(/^@/, "");
  if (!v) return "Pick a nickname";
  if (v.length < 3) return "At least 3 characters";
  if (v.length > 20) return "At most 20 characters";
  if (!NICKNAME_RE.test(v)) return "Only letters, numbers, _ and .";
  return null;
}
