import { useQuery } from "@tanstack/react-query";
import { bodyWeightQuery, logsQuery, planQuery, profileQuery } from "@/features/gym/data";
import { estimateMinutes, suggestNext } from "@/features/gym/workout";
import { changeOf } from "@/features/gym/body";
import { itemsQuery } from "@/features/pantry/data";
import { cookedQuery, mealPlanQuery, recipesQuery, shoppingQuery } from "@/features/cook/data";
import { foodLogQuery } from "@/features/food/data";
import { dayKey, entriesForDay, sumEntries, targetsOf } from "@/features/food/log";
import { householdQuery } from "@/features/social/data";
import { useProgress } from "@/features/social/progress";
import { mealTonight, nextStep, setupSteps, shoppingLine } from "./today";

export function greeting(d = new Date()): string {
  const h = d.getHours();
  return h < 5
    ? "Good night"
    : h < 12
      ? "Good morning"
      : h < 18
        ? "Good afternoon"
        : "Good evening";
}

/** Days from today to an ISO date (negative when past). */
export function daysUntil(iso: string, today = new Date()): number {
  const a = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round((Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) - a) / 86_400_000);
}

/** What every Home needs: the next session, the kitchen and the recipe book, in plain numbers. */
export function useHomeData(name: string | null = null) {
  const sessions = useQuery(planQuery).data ?? [];
  const logs = useQuery(logsQuery).data ?? [];
  const items = useQuery(itemsQuery).data ?? [];
  const book = useQuery(recipesQuery).data;
  const next = suggestNext(sessions, logs);
  // what "Today" adds to Home
  const profile = useQuery(profileQuery).data ?? null;
  const progress = useProgress();
  const weighIns = useQuery(bodyWeightQuery).data ?? [];
  const food = useQuery(foodLogQuery).data ?? [];
  const cooked = useQuery(cookedQuery).data ?? [];
  const meals = useQuery(mealPlanQuery).data ?? [];
  const shoppingList = useQuery(shoppingQuery).data ?? [];
  const household = useQuery(householdQuery).data;
  const now = new Date();
  const today = dayKey(now);
  const me = profile?.id ?? null;
  const eaten = sumEntries(entriesForDay(food, cooked, me, now));
  const target = targetsOf(
    profile
      ? { ...profile, body_fat_pct: changeOf(weighIns, "body_fat_pct")?.value ?? null }
      : null,
  );
  const steps = setupSteps({
    sessions: sessions.length,
    items: items.length,
    recipes: book?.recipes.length ?? 0,
    targetsSet: !!profile?.kcal_target,
    weighIns: weighIns.length,
  });
  const members = new Map(
    (household?.members ?? []).map((m) => [m.user_id, m.nickname || "Kitchen member"]),
  );
  const soon = items
    .filter((i) => i.expires_on && daysUntil(i.expires_on) <= 3)
    .sort((a, b) => (a.expires_on ?? "").localeCompare(b.expires_on ?? ""));
  return {
    name,
    sessions,
    next: next && next.session.items.length > 0 ? next.session : null,
    minutes: next && next.session.items.length > 0 ? estimateMinutes(next.session.items) : 0,
    itemCount: items.length,
    soon,
    recipeCount: book?.recipes.length ?? 0,
    weekDone: logs.filter((l) => daysUntil(l.finished_at.slice(0, 10)) > -7).length,
    level: progress?.level ?? null,
    streak: progress?.streak ?? null,
    levelShare: progress
      ? Math.min(
          1,
          Math.max(
            0,
            (progress.xp - progress.level_start) /
              Math.max(1, progress.next_level - progress.level_start),
          ),
        )
      : null,
    xp: progress?.xp ?? null,
    nextXp: progress?.next_level ?? null,
    setup: nextStep(steps),
    setupTotal: steps.length,
    tonight: mealTonight({
      now,
      today,
      meals,
      me,
      members,
      ingredients: book?.ingredients ?? [],
      pantry: items,
    }),
    eatenKcal: eaten.kcal,
    eatenProtein: eaten.protein_g,
    targetKcal: target.kcal,
    members: household?.members.length ?? 1,
    shoppingCount: shoppingList.filter((i) => !i.done).length,
    shoppingLine: shoppingLine(shoppingList),
    weighedToday: weighIns.some((w) => w.date === today),
    workoutToday: logs.some((l) => dayKey(new Date(l.finished_at)) === today),
  };
}
export type HomeData = ReturnType<typeof useHomeData>;
