import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SkinId } from "@/lib/skins";
import { recordsQuery, yearLogsQuery } from "./data";
import { heatmapWeeks, weekStreaks } from "./heatmap";
import { personalRecords } from "./records";

const LEVELS: Record<SkinId, string[]> = {
  widgets: ["#1d1d1d", "#7a2e14", "#F05A28", "#FF9A6B"],
  voxel: ["#2C2357", "#4E7A2A", "#8BCB3A", "#B6F35C"],
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A year of workouts, one square per day (Monday on top), with the week streak. */
export function YearHeatmap({ skin }: { skin: SkinId }) {
  const { data = [] } = useQuery(yearLogsQuery);
  const grid = useMemo(() => heatmapWeeks(data, new Date()), [data]);
  const { current, best } = weekStreaks(grid);
  const total = grid.flat().reduce((n, c) => n + c.count, 0);
  const vox = skin === "voxel";
  return (
    <section
      aria-label="Workouts this year"
      data-pet-perch
      className={cn(
        "space-y-3 p-4",
        vox
          ? "rounded-2xl border-[1.5px] border-border bg-card"
          : "ledbg rounded-[28px] text-white",
      )}
    >
      <div className="flex items-end justify-between gap-3">
        <div>
          <div
            className={cn(
              vox
                ? "px-tag text-[#B6F35C]"
                : "text-[10px] font-bold uppercase tracking-[0.14em] opacity-60",
            )}
          >
            This year
          </div>
          <div className={cn("text-3xl leading-none", vox ? "px-font" : "led")}>
            {total} <span className="text-sm font-semibold opacity-70">workouts</span>
          </div>
        </div>
        <div className="text-right text-xs font-semibold">
          <div>
            🔥 {current} {current === 1 ? "week" : "weeks"} in a row
          </div>
          <div className="opacity-60">Best: {best}</div>
        </div>
      </div>
      <div className="-mx-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" dir="rtl">
        <div
          className="inline-flex gap-[3px]"
          dir="ltr"
          role="img"
          aria-label={`${total} workouts in the last 12 months`}
        >
          {grid.map((col, i) => {
            const first = new Date(`${col[0]!.day}T12:00:00`);
            const label = first.getDate() <= 7 ? MONTHS[first.getMonth()] : "";
            return (
              <div key={col[0]!.day} className="flex flex-col gap-[3px]">
                <span className="h-3 text-[9px] leading-3 opacity-60">{i > 0 ? label : ""}</span>
                {col.map((c) => (
                  <span
                    key={c.day}
                    title={`${c.day}: ${c.count}`}
                    className={cn(
                      "h-3 w-3",
                      vox ? "rounded-[2px]" : "rounded-full",
                      c.future && "opacity-0",
                    )}
                    style={{ background: LEVELS[skin][Math.min(3, c.count ? c.count + 1 : 0)] }}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** Your best lift per exercise; records from the last 7 days get a shiny trophy. */
export function RecordsBoard({ skin }: { skin: SkinId }) {
  const { data } = useQuery(recordsQuery);
  const prs = useMemo(() => (data ? personalRecords(data.sets, data.dates) : []), [data]);
  if (!prs.length) return null;
  const week = Date.now() - 7 * 86_400_000;
  const vox = skin === "voxel";
  return (
    <section
      data-pet-perch
      aria-label="Personal records"
      className={cn(
        "space-y-2 p-4",
        vox ? "rounded-2xl border-[1.5px] border-border bg-card" : "rounded-[28px] bg-card",
      )}
    >
      <h2 className={cn("flex items-center gap-2", vox ? "px-font text-xl" : "text-xl")}>
        <Trophy className="h-5 w-5 text-[#F5B82E]" aria-hidden="true" /> Personal records
      </h2>
      <ul className="divide-y divide-border">
        {prs.slice(0, 8).map((r) => {
          const fresh = Date.parse(`${r.date}T12:00:00`) >= week;
          return (
            <li
              key={r.exerciseId}
              className="flex items-center justify-between gap-3 py-2.5 text-sm"
            >
              <span className="flex min-w-0 items-center gap-2">
                {fresh && (
                  <span className="pr-trophy" aria-label="New this week">
                    🏆
                  </span>
                )}
                <span className="truncate font-medium">
                  {data?.names.get(r.exerciseId) ?? "Exercise"}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className={cn("font-semibold tabular-nums", vox ? "px-font text-base" : "")}>
                  {r.weight} kg
                </span>
                <span className="text-muted-foreground"> × {r.reps}</span>
                <span className="block text-[11px] text-muted-foreground">
                  {new Date(`${r.date}T12:00:00`).toLocaleDateString([], {
                    day: "numeric",
                    month: "short",
                  })}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
