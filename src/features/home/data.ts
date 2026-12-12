import { useQuery } from "@tanstack/react-query";
import { logsQuery, planQuery } from "@/features/gym/data";
import { estimateMinutes, suggestNext } from "@/features/gym/workout";
import { itemsQuery } from "@/features/pantry/data";
import { recipesQuery } from "@/features/cook/data";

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
  };
}
export type HomeData = ReturnType<typeof useHomeData>;
