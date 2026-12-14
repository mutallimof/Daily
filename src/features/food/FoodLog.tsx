import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loading, QueryError } from "@/components/states";
import { useSkin } from "@/lib/skins";
import { feedback } from "@/lib/feedback";
import { bodyWeightQuery, profileQuery } from "@/features/gym/data";
import { changeOf } from "@/features/gym/body";
import { cookedQuery, mealPlanQuery, nutritionQuery, recipesQuery } from "@/features/cook/data";
import { toNutritionRows, recipeNutrition, type Amounts } from "@/features/cook/nutrition";
import { groupByRecipe, toDrafts } from "@/features/cook/recipes";
import { food, foodLogQuery, useInvalidateFood } from "./data";
import {
  canGoBack,
  canGoForward,
  DEFAULT_KCAL,
  dayKey,
  eatenAtFor,
  entriesForDay,
  isFoodSlot,
  openPlans,
  shiftDay,
  startOfDay,
  sumEntries,
  targetsOf,
  type Entry,
  type MealPlanLike,
} from "./log";
import {
  AddFoodDialog,
  EntryDialog,
  TargetsDialog,
  type AddMode,
  type Prefill,
} from "./FoodDialogs";
import { FoodLogVoxel, FoodLogWidgets, type FoodLogView } from "./FoodLogViews";

/** The kcal goal the meal planner kept on this device before targets lived on the profile. */
function plannerGoal(): number {
  try {
    const n = Number(localStorage.getItem("lifeplan.kcalGoal"));
    return n >= 800 && n <= 6000 ? n : DEFAULT_KCAL;
  } catch {
    return DEFAULT_KCAL;
  }
}

/** Nutrition of one portion of each recipe, from the nutrition table (approximate). */
function useRecipeFacts() {
  const book = useQuery(recipesQuery);
  const nutrition = useQuery(nutritionQuery);
  return useMemo(() => {
    const rows = toNutritionRows(nutrition.data ?? []);
    const grouped = groupByRecipe(book.data?.ingredients ?? []);
    const out = new Map<string, { title: string; perServing: Amounts; missing: number }>();
    for (const r of book.data?.recipes ?? []) {
      const facts = recipeNutrition(toDrafts(grouped.get(r.id) ?? []), rows, r.servings);
      out.set(r.id, {
        title: r.title,
        perServing: facts.perServing,
        missing: facts.missing.length,
      });
    }
    return { facts: out, loading: book.isLoading || nutrition.isLoading };
  }, [book.data, book.isLoading, nutrition.data, nutrition.isLoading]);
}

/**
 * The food log, in the style picked (Widgets or Voxel): today's energy and macros against the targets, what was
 * eaten by meal, planned meals to tick off, and three ways to add food.
 */
export function FoodLog() {
  const skin = useSkin();
  const profile = useQuery(profileQuery);
  const log = useQuery(foodLogQuery);
  const cooked = useQuery(cookedQuery);
  const plans = useQuery(mealPlanQuery);
  const weighIns = useQuery(bodyWeightQuery);
  const { facts } = useRecipeFacts();
  const invalidate = useInvalidateFood();

  const [now] = useState(() => new Date());
  const [day, setDay] = useState(() => startOfDay(now));
  const [adding, setAdding] = useState<{ mode: AddMode; prefill?: Prefill } | null>(null);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [editTargets, setEditTargets] = useState(false);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);

  if (profile.isLoading || log.isLoading || cooked.isLoading)
    return <Loading rows={4} className="h-24" />;
  if (log.isError || cooked.isError || profile.isError)
    return (
      <QueryError
        onRetry={() => void Promise.all([log.refetch(), cooked.refetch(), profile.refetch()])}
      />
    );

  const me = profile.data?.id ?? null;
  const entries = entriesForDay(log.data ?? [], cooked.data ?? [], me, day);
  const totals = sumEntries(entries);
  // targets come from lean mass once there is a body scan
  const forTargets = profile.data
    ? {
        ...profile.data,
        body_fat_pct: changeOf(weighIns.data ?? [], "body_fat_pct")?.value ?? null,
      }
    : null;
  const targets = targetsOf(forTargets, plannerGoal());
  const open = openPlans((plans.data ?? []) as MealPlanLike[], entries, day);
  const isToday = dayKey(day) === dayKey(now);

  async function ateIt(p: MealPlanLike) {
    const slot = isFoodSlot(p.slot) ? p.slot : "dinner";
    const fromRecipe = p.recipe_id ? facts.get(p.recipe_id) : undefined;
    const kcal =
      p.kcal ?? (fromRecipe && fromRecipe.perServing.kcal > 0 ? fromRecipe.perServing.kcal : null);
    if (kcal === null) {
      // nothing to count with: let the person type the energy
      setAdding({
        mode: "restaurant",
        prefill: { title: p.title, slot, planId: p.id, recipeId: p.recipe_id },
      });
      return;
    }
    setBusyPlan(p.id);
    try {
      await food.add({
        slot,
        source: "plan",
        title: p.title,
        eaten_at: eatenAtFor(day, new Date()).toISOString(),
        kcal,
        protein_g: p.protein_g ?? fromRecipe?.perServing.protein_g ?? null,
        carbs_g: fromRecipe?.perServing.carbs_g ?? null,
        fat_g: fromRecipe?.perServing.fat_g ?? null,
        recipe_id: p.recipe_id,
        plan_id: p.id,
        portions: 1,
      });
      await invalidate();
      feedback("done");
      toast.success(`${p.title} logged`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not log it");
    } finally {
      setBusyPlan(null);
    }
  }

  const view: FoodLogView = {
    day,
    isToday,
    canPrev: canGoBack(day, now),
    canNext: canGoForward(day, now),
    onPrev: () => setDay((d) => shiftDay(d, -1)),
    onNext: () => setDay((d) => shiftDay(d, 1)),
    totals,
    targets,
    entries,
    open,
    busyPlan,
    onAdd: (mode) => setAdding({ mode }),
    onEntry: setEntry,
    onAteIt: (p) => void ateIt(p),
    onTargets: () => setEditTargets(true),
  };

  return (
    <>
      {skin === "voxel" ? <FoodLogVoxel {...view} /> : <FoodLogWidgets {...view} />}
      {adding && (
        <AddFoodDialog
          mode={adding.mode}
          prefill={adding.prefill}
          day={day}
          facts={facts}
          onClose={() => setAdding(null)}
        />
      )}
      {entry && <EntryDialog entry={entry} onClose={() => setEntry(null)} />}
      {editTargets && me && (
        <TargetsDialog
          userId={me}
          profile={forTargets}
          fallbackKcal={plannerGoal()}
          onClose={() => setEditTargets(false)}
        />
      )}
    </>
  );
}
