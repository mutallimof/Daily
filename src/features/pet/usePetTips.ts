import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { logsQuery, planQuery, profileQuery } from "@/features/gym/data";
import { suggestNext } from "@/features/gym/workout";
import { itemsQuery } from "@/features/pantry/data";
import { shoppingQuery } from "@/features/cook/data";
import { petTips, type Tip } from "./tips";
import { useBirthday } from "./store";

/** The pet's tips from your plan, pantry and list (recomputed when those change). */
export function usePetTips(): Tip[] {
  const items = useQuery(itemsQuery).data;
  const logs = useQuery(logsQuery).data;
  const plan = useQuery(planQuery).data;
  const profile = useQuery(profileQuery).data;
  const list = useQuery(shoppingQuery).data;
  const birthday = useBirthday();
  return useMemo(() => {
    const today = new Date();
    const monday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - ((today.getDay() + 6) % 7),
    ).getTime();
    const dayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const done = (logs ?? []).map((l) => Date.parse(l.finished_at));
    return petTips({
      today,
      items: items ?? [],
      weekDone: done.filter((t) => t >= monday).length,
      perWeek: profile?.sessions_per_week ?? 0,
      workedOutToday: done.some((t) => t >= dayStart),
      nextSession: suggestNext(plan ?? [], logs ?? [])?.session.name ?? null,
      shopping: (list ?? []).filter((e) => !e.done).length,
      birthday,
    });
  }, [items, logs, plan, profile, list, birthday]);
}
