import { useQuery } from "@tanstack/react-query";
import { scheduleQuery } from "./data";
import { toISO } from "./dates";

/** The planned gym days of the next two months (to put the next scan on one). */
export function useGymDays(): string[] {
  const now = new Date();
  const from = toISO(now);
  const to = toISO(new Date(now.getFullYear(), now.getMonth() + 2, now.getDate()));
  return (useQuery(scheduleQuery(from, to)).data ?? []).map((r) => r.date);
}
