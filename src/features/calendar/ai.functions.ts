import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { allowAi, LIMIT_MESSAGE } from "@/features/gym/ai-limit.server";
import { AiError, complete, extractJson } from "@/features/gym/ai-provider.server";
import { addDaysIso, occurrences } from "./model";
import { cleanProposals, type Proposal } from "./proposals";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * "Ask AI to plan": suggests workouts and meals for the 7 days from `from`, around what is already on the calendar.
 * Nothing is saved here: the app shows the suggestions and adds only the ones the person ticks.
 */
export const planCalendar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { from: string; today: string }) => {
    if (!DAY.test(String(d?.from)) || !DAY.test(String(d?.today))) throw new Error("Bad date");
    return { from: d.from < d.today ? d.today : d.from, today: d.today };
  })
  .handler(async ({ data, context }): Promise<{ proposals: Proposal[] }> => {
    const { supabase, userId } = context;
    if (!(await allowAi(supabase, "plan"))) throw new Error(LIMIT_MESSAGE);
    const from = data.from;
    const to = addDaysIso(from, 6);

    const [profile, sessions, scheduled, events, meals, recipes, logs] = await Promise.all([
      supabase.from("profiles").select("sessions_per_week,goal").eq("id", userId).maybeSingle(),
      supabase.from("sessions").select("id,name").order("position"),
      supabase
        .from("scheduled_sessions")
        .select("date,session_id")
        .gte("date", from)
        .lte("date", to),
      supabase
        .from("calendar_events")
        .select("*")
        .lte("date", to)
        .or(`date.gte.${from},repeat.neq.none`),
      supabase.from("meal_plan").select("day,slot,title").gte("day", from).lte("day", to),
      supabase.from("recipes").select("id,title").order("title").limit(80),
      supabase
        .from("workout_logs")
        .select("session_name,finished_at")
        .order("finished_at", { ascending: false })
        .limit(6),
    ]);
    const sessionList = sessions.data ?? [];
    if (!sessionList.length && !(recipes.data ?? []).length)
      throw new AiError("Add a workout plan or a recipe first, then I can plan around your week.");

    const busy = (events.data ?? []).flatMap((e) =>
      occurrences(e, from, to).map(
        (date) =>
          `${date} ${e.start_time ? `${e.start_time.slice(0, 5)}-${e.end_time?.slice(0, 5) ?? "?"}` : "(no time)"} ${e.category}: ${e.title}`,
      ),
    );
    const names = new Map(sessionList.map((s) => [s.id, s.name]));
    const perWeek = Math.max(1, Math.min(7, profile.data?.sessions_per_week ?? 3));

    const reply = await complete([
      {
        role: "system",
        content: `You plan a person's week in a health app. Suggest workouts (only from their sessions, by id) and meals (from their recipes by id, or a short title). Rules:
- About ${perWeek} workouts in a week in total, counting ones already scheduled. Not the same session two days in a row. Rest days between hard days.
- Never put a workout on a day that is already full (long work or university day plus evening plans, a flight).
- Plan dinners first; lunches only where it helps. Don't plan a meal slot that is already planned.
- Dates from ${from} to ${to} only.
Reply with ONLY JSON: {"workouts":[{"session_id":"...","date":"YYYY-MM-DD","why":"short"}],"meals":[{"date":"YYYY-MM-DD","slot":"dinner","recipe_id":"... or null","title":"...","why":"short"}]}`,
      },
      {
        role: "user",
        content: `Goal: ${profile.data?.goal ?? "general fitness"}.
Sessions: ${sessionList.map((s) => `${s.id} = ${s.name}`).join("; ") || "none"}.
Recently done: ${(logs.data ?? []).map((l) => `${l.finished_at.slice(0, 10)} ${l.session_name}`).join("; ") || "nothing"}.
Already scheduled: ${(scheduled.data ?? []).map((s) => `${s.date} ${names.get(s.session_id) ?? "?"}`).join("; ") || "nothing"}.
Calendar: ${busy.join("; ") || "nothing"}.
Meals already planned: ${(meals.data ?? []).map((m) => `${m.day} ${m.slot} ${m.title}`).join("; ") || "nothing"}.
Recipes: ${(recipes.data ?? []).map((r) => `${r.id} = ${r.title}`).join("; ") || "none"}.`,
      },
    ]).catch((e: unknown) => {
      throw e instanceof AiError
        ? e
        : new AiError("The AI could not plan right now. Please try again.");
    });

    const proposals = cleanProposals(extractJson(reply.text), {
      from,
      to,
      sessions: sessionList,
      recipes: recipes.data ?? [],
      scheduled: scheduled.data ?? [],
      meals: (meals.data ?? []).map((m) => ({ day: m.day, slot: m.slot })),
    });
    if (!proposals.length)
      throw new AiError("The AI had no suggestions that fit. Try again, or add more to your plan.");
    return { proposals };
  });
