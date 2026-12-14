/** Suggestions from "Ask AI to plan", checked before the person sees them. Pure. */

export type Proposal =
  | { kind: "workout"; key: string; date: string; sessionId: string; title: string; why: string }
  | {
      kind: "meal";
      key: string;
      date: string;
      slot: "breakfast" | "lunch" | "dinner";
      recipeId: string | null;
      title: string;
      why: string;
    };

const SLOTS = ["breakfast", "lunch", "dinner"] as const;
const text = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";

/**
 * Keeps only what can really be added: known sessions and recipes, dates in range, no slot or session that is already
 * on that day, no duplicates, and no session on two days in a row. Whatever the model invented is dropped.
 */
export function cleanProposals(
  raw: unknown,
  ctx: {
    from: string;
    to: string;
    sessions: readonly { id: string; name: string }[];
    recipes: readonly { id: string; title: string }[];
    scheduled: readonly { date: string; session_id: string }[];
    meals: readonly { day: string; slot: string }[];
  },
): Proposal[] {
  const r = (raw && typeof raw === "object" ? raw : {}) as { workouts?: unknown; meals?: unknown };
  const inRange = (d: unknown): d is string =>
    typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= ctx.from && d <= ctx.to;
  const sessions = new Map(ctx.sessions.map((s) => [s.id, s.name]));
  const recipes = new Map(ctx.recipes.map((x) => [x.id, x.title]));
  const out: Proposal[] = [];

  const taken = new Set(ctx.scheduled.map((s) => `${s.date}|${s.session_id}`));
  const sessionDays = new Map<string, string[]>();
  for (const s of ctx.scheduled)
    sessionDays.set(s.session_id, [...(sessionDays.get(s.session_id) ?? []), s.date]);
  const dayApart = (a: string, b: string) =>
    Math.abs(new Date(`${a}T12:00:00`).getTime() - new Date(`${b}T12:00:00`).getTime()) <
    1.5 * 864e5;

  for (const w of Array.isArray(r.workouts) ? r.workouts : []) {
    const o = (w ?? {}) as Record<string, unknown>;
    const id = text(o["session_id"], 80);
    const date = o["date"];
    if (!sessions.has(id) || !inRange(date) || taken.has(`${date}|${id}`)) continue;
    if ((sessionDays.get(id) ?? []).some((d) => dayApart(d, date))) continue;
    taken.add(`${date}|${id}`);
    sessionDays.set(id, [...(sessionDays.get(id) ?? []), date]);
    out.push({
      kind: "workout",
      key: `w:${date}:${id}`,
      date,
      sessionId: id,
      title: sessions.get(id)!,
      why: text(o["why"], 120),
    });
  }

  const slots = new Set(ctx.meals.map((m) => `${m.day}|${m.slot}`));
  for (const m of Array.isArray(r.meals) ? r.meals : []) {
    const o = (m ?? {}) as Record<string, unknown>;
    const date = o["date"];
    const slot = SLOTS.find((s) => s === o["slot"]);
    if (!inRange(date) || !slot || slots.has(`${date}|${slot}`)) continue;
    const rid = text(o["recipe_id"], 80);
    const recipeId = recipes.has(rid) ? rid : null;
    const title = recipeId ? recipes.get(recipeId)! : text(o["title"], 120);
    if (!title) continue;
    slots.add(`${date}|${slot}`);
    out.push({
      kind: "meal",
      key: `m:${date}:${slot}`,
      date,
      slot,
      recipeId,
      title,
      why: text(o["why"], 120),
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
}
