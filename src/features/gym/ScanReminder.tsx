import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Scale } from "lucide-react";
import { nextScan } from "./body";
import { useGymDays } from "./use-gym-days";
import { bodyWeightQuery, profileQuery } from "./data";
import { toISO } from "./dates";

/** On the day a body scan is due (normally a gym day): a reminder to step on the gym's scale. */
export function ScanReminder() {
  const logs = useQuery(bodyWeightQuery).data;
  const profile = useQuery(profileQuery).data;
  const gymDays = useGymDays();
  if (!logs || !profile) return null;
  const next = nextScan({
    logs,
    everyDays: profile.measure_every_days ?? 14,
    picked: profile.next_measure_on ?? null,
    gymDays,
    today: new Date(),
  });
  if (next.date !== toISO(new Date())) return null;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-dashed border-primary/60 px-4 py-3 text-sm">
      <Scale className="h-5 w-5 shrink-0 text-primary-ink" aria-hidden="true" />
      <span className="min-w-0 flex-1">Body scan day: step on the gym scale today.</span>
      <Link
        to="/profile"
        className="shrink-0 font-semibold text-primary-ink underline-offset-4 hover:underline"
      >
        Log it
      </Link>
    </div>
  );
}
