import { useQuery } from "@tanstack/react-query";
import { Leaf } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SkinId } from "@/lib/skins";
import { wasteQuery } from "./data";
import { wasteSummary } from "./waste";

/** This month's waste score: how much of what left the pantry was used rather than thrown away. */
export function WasteCard({ skin }: { skin: SkinId }) {
  const { data } = useQuery(wasteQuery);
  const s = wasteSummary(data?.events ?? [], data?.cooked ?? 0, new Date());
  const vox = skin === "voxel";
  const month = new Date().toLocaleDateString([], { month: "long" });
  const color =
    s.score == null ? "#8E8E93" : s.score >= 90 ? "#7CC45A" : s.score >= 70 ? "#F5B82E" : "#F05A28";
  return (
    <section
      aria-label="Waste this month"
      data-pet-perch
      className={cn(
        "flex items-center gap-4 p-4",
        vox ? "rounded-2xl border-[1.5px] border-border bg-card" : "rounded-[28px] bg-card",
      )}
    >
      <div
        className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full"
        style={{
          background: `conic-gradient(${color} ${(s.score ?? 0) * 3.6}deg, rgb(127 127 127 / 0.18) 0)`,
        }}
        role="img"
        aria-label={s.score == null ? "No score yet" : `${s.score}% used`}
      >
        <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full bg-card">
          <span className={cn("text-xl leading-none", vox ? "px-font" : "font-extrabold")}>
            {s.score == null ? "—" : `${s.score}%`}
          </span>
          <span className="text-[10px] text-muted-foreground">used</span>
        </div>
      </div>
      <div className="min-w-0 text-sm">
        <h2 className={cn("flex items-center gap-1.5 font-semibold", vox && "px-font text-base")}>
          <Leaf className="h-4 w-4 text-[#7CC45A]" aria-hidden="true" /> Waste in {month}
        </h2>
        {s.score == null ? (
          <p className="text-muted-foreground">
            Cook and use things up: the score fills in as food leaves your pantry.
          </p>
        ) : (
          <p className="text-muted-foreground">
            {s.used} used · {s.wasted} wasted
            {s.wastedNames.length > 0 && (
              <span className="block truncate">Thrown away: {s.wastedNames.join(", ")}</span>
            )}
          </p>
        )}
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Removed after its date counts as wasted.
        </p>
      </div>
    </section>
  );
}
