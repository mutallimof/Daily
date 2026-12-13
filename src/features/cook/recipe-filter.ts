import type { LineStatus } from "./can-cook";

export const FILTERS = [
  { id: "all", label: "All" },
  { id: "now", label: "Can cook now" },
  { id: "almost", label: "Missing 1–2" },
  { id: "quick", label: "Quick" },
] as const;
export type RecipeFilter = (typeof FILTERS)[number]["id"];

/** Quick means about this many minutes or less. */
export const QUICK_MINUTES = 20;

/**
 * A rough cooking time from the steps: the times the steps name ("10 min", "20 Minuten", "1 hour"), plus a few
 * minutes for each step that names none.
 */
export function estimateMinutes(steps: readonly string[]): number {
  if (!steps.length) return 0;
  let total = 0;
  for (const step of steps) {
    const hours = [...step.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:h\b|hours?|stunden?|std\b)/gi)].map(
      (m) => Number(m[1]!.replace(",", ".")) * 60,
    );
    const mins = [
      ...step.matchAll(/(\d+)\s*(?:-\s*\d+\s*)?(?:min\b|mins\b|minutes?|minuten)/gi),
    ].map((m) => Number(m[1]));
    const named = [...hours, ...mins].reduce((a, b) => a + b, 0);
    total += named > 0 ? named : 4;
  }
  return Math.round(total);
}

/** How many ingredients are in the pantry. */
export function stockOf(lines: readonly LineStatus[]): { have: number; total: number } {
  return { have: lines.filter((l) => l.state === "ok").length, total: lines.length };
}

export type Entry<R> = { recipe: R; lines: readonly LineStatus[]; minutes: number };

/** Keeps the recipes that fit the filter, best stocked first (then fewest missing, then by name; recipes without ingredients last). */
export function filterRecipes<R extends { title: string }>(
  entries: readonly Entry<R>[],
  filter: RecipeFilter,
): Entry<R>[] {
  const missing = (e: Entry<R>) => e.lines.filter((l) => l.state !== "ok").length;
  const ratio = (e: Entry<R>) => (e.lines.length ? stockOf(e.lines).have / e.lines.length : 0);
  const kept = entries.filter((e) => {
    if (filter === "now") return e.lines.length > 0 && missing(e) === 0;
    if (filter === "almost") return missing(e) >= 1 && missing(e) <= 2;
    if (filter === "quick") return e.minutes > 0 && e.minutes <= QUICK_MINUTES;
    return true;
  });
  const known = (e: Entry<R>) => (e.lines.length ? 1 : 0);
  return kept.sort(
    (a, b) =>
      known(b) - known(a) ||
      ratio(b) - ratio(a) ||
      missing(a) - missing(b) ||
      a.recipe.title.localeCompare(b.recipe.title),
  );
}
