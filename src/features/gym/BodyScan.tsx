import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { changeOf, leanMass, nextScan, type ScanField, type ScanLog } from "./body";
import { gym, profileQuery, useInvalidateGym } from "./data";
import { useGymDays } from "./use-gym-days";
import { toISO } from "./dates";

const FIELDS: { field: ScanField; label: string; unit: string; goodUp: boolean | null }[] = [
  { field: "weight_kg", label: "Weight", unit: "kg", goodUp: null },
  { field: "muscle_kg", label: "Muscle mass", unit: "kg", goodUp: true },
  { field: "body_fat_pct", label: "Body fat", unit: "%", goodUp: false },
  { field: "water_pct", label: "Body water", unit: "%", goodUp: null },
];

const dayText = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

/**
 * The latest body scan with the change since the one before (as the gym scale shows it), lean mass, and when to scan
 * next: on a gym day by default, or a date picked by hand.
 */
export function BodyScanCard({ logs }: { logs: readonly ScanLog[] }) {
  const profile = useQuery(profileQuery).data;
  const invalidate = useInvalidateGym();
  const gymDays = useGymDays();
  const [picking, setPicking] = useState(false);
  const everyDays = profile?.measure_every_days ?? 14;
  const next = nextScan({
    logs,
    everyDays,
    picked: profile?.next_measure_on ?? null,
    gymDays,
    today: new Date(),
  });
  const values = FIELDS.map((f) => ({ ...f, c: changeOf(logs, f.field) }));
  const fat = changeOf(logs, "body_fat_pct");
  const weight = changeOf(logs, "weight_kg");
  const hasScan = values.some((v) => v.field !== "weight_kg" && v.c);

  async function save(patch: { next_measure_on?: string | null; measure_every_days?: number }) {
    try {
      await gym.saveProfile(patch);
      await invalidate();
      setPicking(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    }
  }

  return (
    <div className="space-y-3 tile p-4" aria-label="Body scan">
      {hasScan && (
        <>
          <div className="grid grid-cols-2 gap-2">
            {values.map(({ field, label, unit, goodUp, c }) => {
              if (!c) return null;
              const tone =
                c.delta == null || c.delta === 0 || goodUp === null
                  ? "text-muted-foreground"
                  : c.delta > 0 === goodUp
                    ? "text-primary-ink"
                    : "text-destructive";
              return (
                <div key={field} className="rounded-2xl bg-secondary p-3">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-xl font-semibold tabular-nums">
                    {c.value}
                    <span className="ml-0.5 text-sm font-normal">{unit}</span>
                  </p>
                  {c.delta != null && (
                    <p className={cn("text-xs tabular-nums", tone)}>
                      {c.delta > 0 ? "+" : ""}
                      {c.delta} {unit} since last
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          {fat && weight && (
            <p className="text-xs text-muted-foreground">
              Lean mass about {leanMass(weight.value, fat.value)} kg. Your food targets use it.
              Scales like this swing with water and food, so the trend matters more than one
              reading.
            </p>
          )}
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          <span className="text-muted-foreground">Next body scan: </span>
          <span className="font-medium">{dayText(next.date)}</span>
          <span className="text-muted-foreground">
            {next.why === "gym" ? " · a gym day" : next.why === "picked" ? " · picked by you" : ""}
          </span>
        </p>
        <div className="flex gap-1.5">
          {next.why === "picked" && (
            <Button
              variant="ghost"
              className="h-11"
              onClick={() => void save({ next_measure_on: null })}
            >
              Auto
            </Button>
          )}
          <Button variant="secondary" className="h-11" onClick={() => setPicking((p) => !p)}>
            Change
          </Button>
        </div>
      </div>
      {picking && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <label className="min-w-0 space-y-1 text-xs text-muted-foreground">
            Scan on
            <Input
              type="date"
              className="h-11 w-full min-w-0"
              min={toISO(new Date())}
              defaultValue={next.date}
              onChange={(e) => e.target.value && void save({ next_measure_on: e.target.value })}
            />
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            Every
            <select
              className="h-11 rounded-xl border border-input bg-background px-3 text-sm text-foreground"
              value={everyDays}
              onChange={(e) => void save({ measure_every_days: Number(e.target.value) })}
            >
              {[7, 14, 21, 28].map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </div>
  );
}
