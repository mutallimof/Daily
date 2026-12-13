import { supabase } from "@/integrations/supabase/client";
import { gym } from "@/features/gym/data";
import { ensureDefaultLocations } from "@/features/pantry/data";
import { pickPlace } from "@/features/pantry/locations";
import {
  addDays,
  dayKey,
  DEMO_COOKED,
  DEMO_ITEMS,
  DEMO_PLAN,
  DEMO_RECIPES,
  DEMO_SHOPPING,
  progressWeight,
  topReps,
  weightTrend,
  workoutDays,
} from "./demo-data";

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** True when the signed-in account is a demo visitor (anonymous sign-in). */
export async function isDemoUser(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session?.user.is_anonymous);
}

/** Starts a demo: an anonymous account (needs "Anonymous sign-ins" on in Supabase) filled with sample data. */
export async function startDemo(
  onStep: (text: string) => void = () => {},
  captchaToken?: string,
): Promise<void> {
  onStep("Opening a fresh demo kitchen…");
  const { data, error } = await supabase.auth.signInAnonymously(
    captchaToken ? { options: { captchaToken } } : undefined,
  );
  if (error || !data.user) {
    throw new Error(
      error?.message?.toLowerCase().includes("anonymous")
        ? "The demo is switched off right now. Please create a free account instead."
        : (error?.message ?? "Could not start the demo"),
    );
  }
  await seedDemo(data.user.id, onStep);
}

/** Fills a new (demo) account with sample data. Runs once, right after the account is made. */
export async function seedDemo(
  user_id: string,
  onStep: (text: string) => void = () => {},
): Promise<void> {
  const today = new Date();

  onStep("Writing a training plan…");
  await gym.saveProfile({
    onboarded: true,
    goal: "Wider shoulders",
    height_cm: 180,
    weight_kg: 78,
    sessions_per_week: 3,
    experience: "Intermediate",
  });
  await gym.seedExample();

  onStep("Stocking the kitchen…");
  await ensureDefaultLocations();
  const locations = check(await supabase.from("pantry_locations").select("*")) ?? [];
  check(
    await supabase.from("pantry_items").insert(
      DEMO_ITEMS.map((i) => ({
        user_id,
        name: i.name,
        quantity: i.quantity,
        unit: i.unit,
        category: i.category,
        location_id: pickPlace(locations, i.category)?.id ?? null,
        expires_on: i.days == null ? null : dayKey(addDays(today, i.days)),
      })),
    ),
  );
  check(await supabase.from("pantry_settings").upsert({ user_id, ai_chat: true, ai_check: true }));

  onStep("Writing recipes…");
  const ids = new Map<string, string>();
  const recipeRows = DEMO_RECIPES.map((r) => ({
    id: crypto.randomUUID(),
    user_id,
    title: r.title,
    servings: r.servings,
    steps: r.steps.join("\n"),
    source: "manual",
  }));
  recipeRows.forEach((r) => ids.set(r.title, r.id));
  check(await supabase.from("recipes").insert(recipeRows));
  check(
    await supabase.from("recipe_ingredients").insert(
      DEMO_RECIPES.flatMap((r) =>
        r.ingredients.map(([name, quantity, unit], position) => ({
          user_id,
          recipe_id: ids.get(r.title)!,
          name,
          quantity,
          unit,
          position,
        })),
      ),
    ),
  );
  check(
    await supabase.from("meal_plan").insert(
      DEMO_PLAN.map(([d, slot, title]) => ({
        user_id,
        day: dayKey(addDays(today, d)),
        slot,
        recipe_id: ids.get(title) ?? null,
        title,
        people: 2,
      })),
    ),
  );
  check(
    await supabase.from("cooked_log").insert(
      DEMO_COOKED.map(([d, title, kcal, protein_g]) => {
        const at = addDays(today, -d);
        at.setHours(19, 15);
        return {
          user_id,
          title,
          recipe_id: ids.get(title) ?? null,
          servings: 2,
          portions: 1,
          kcal,
          protein_g,
          kcal_missing: 0,
          removed: [],
          cooked_at: at.toISOString(),
        };
      }),
    ),
  );
  check(
    await supabase
      .from("shopping_list")
      .insert(DEMO_SHOPPING.map(([name, quantity, unit]) => ({ user_id, name, quantity, unit }))),
  );

  onStep("Logging eight weeks of workouts…");
  const sessions =
    check(await supabase.from("sessions").select("id, name, position").order("position")) ?? [];
  const items =
    check(
      await supabase
        .from("session_exercises")
        .select("session_id, exercise_id, sets, reps, weight_kg, position")
        .order("position"),
    ) ?? [];
  const days = workoutDays(today);
  const logs = days.map((d, i) => {
    const s = sessions[i % Math.max(1, sessions.length)]!;
    return {
      id: crypto.randomUUID(),
      user_id,
      session_id: s.id,
      session_name: s.name,
      started_at: new Date(d.getTime() - 55 * 60_000).toISOString(),
      finished_at: d.toISOString(),
    };
  });
  if (logs.length && sessions.length) {
    check(await supabase.from("workout_logs").insert(logs));
    const sets = logs.flatMap((log, i) => {
      const k = logs.length > 1 ? i / (logs.length - 1) : 1;
      return items
        .filter((it) => it.session_id === log.session_id)
        .flatMap((it) =>
          Array.from({ length: it.sets }, (_, n) => ({
            user_id,
            log_id: log.id,
            exercise_id: it.exercise_id,
            set_number: n + 1,
            position: it.position,
            done: true,
            reps: topReps(it.reps),
            planned_reps: it.reps,
            planned_weight_kg: it.weight_kg,
            weight_kg: it.weight_kg == null ? null : progressWeight(it.weight_kg, k),
          })),
        );
    });
    for (let i = 0; i < sets.length; i += 400)
      check(await supabase.from("workout_sets").insert(sets.slice(i, i + 400)));
  }
  check(
    await supabase
      .from("body_weight_logs")
      .insert(weightTrend(today).map((w) => ({ user_id, ...w }))),
  );

  // the waste card: a few things used this month, one thrown away (skipped before migration 0019)
  const month = (d: number) =>
    new Date(
      today.getFullYear(),
      today.getMonth(),
      Math.max(1, today.getDate() - d),
      12,
    ).toISOString();
  await supabase.from("pantry_log").insert([
    { user_id, name: "Tomatoes", kind: "used", at: month(4) },
    { user_id, name: "Yogurt", kind: "used", at: month(3) },
    { user_id, name: "Bread", kind: "used", at: month(2) },
    { user_id, name: "Lettuce", kind: "wasted", at: month(1) },
  ]);
}
