import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { SkinId } from "@/lib/skins";
import { RingText } from "@/features/home/HomeStudio";
import { gymArt } from "./art";

type Props = {
  skin: Exclude<SkinId, "classic">;
  session: string;
  exercise: string | null;
  target: string;
  done: number;
  total: number;
  rest: number;
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** The top of a workout in each style: an LED panel, a boss with HP, or a big number in a ring. */
export function WorkoutHero(p: Props) {
  const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
  // A short shake and a damage number each time a set is ticked (voxel).
  const [hit, setHit] = useState(0);
  const last = useRef(p.done);
  useEffect(() => {
    if (p.done > last.current) setHit((h) => h + 1);
    last.current = p.done;
  }, [p.done]);

  if (p.skin === "widgets")
    return (
      <div className="space-y-3">
        <div className="ledbg rounded-[28px] p-5">
          <div className="flex justify-between text-[10px] font-bold uppercase tracking-[0.14em] text-[#666]">
            <span>{p.rest > 0 ? "Rest" : "Ready"}</span>
            <span>
              {p.done} / {p.total} sets
            </span>
          </div>
          <div className="led mt-4 text-center text-[88px] leading-none text-primary">
            {p.rest > 0 ? (
              <>
                {clock(p.rest).split(":")[0]}
                <span className="skin-blink">:</span>
                {clock(p.rest).split(":")[1]}
              </>
            ) : (
              <>
                {String(p.done).padStart(2, "0")}
                <span className="text-[#3a2a22]">/</span>
                {String(p.total).padStart(2, "0")}
              </>
            )}
          </div>
          <div className="led mt-2 truncate text-center text-lg text-[#5a3a2e]">
            {p.exercise ? `NOW▸${p.exercise.toUpperCase()}` : "ALL DONE"}
          </div>
        </div>
        <div className="rounded-[28px] bg-card p-4">
          <div className="flex justify-between text-sm">
            <b>{p.session}</b>
            <span className="text-muted-foreground">{pct}%</span>
          </div>
          <div className="mt-2 h-5 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-[#D6F25A] transition-[width] duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    );

  if (p.skin === "voxel") {
    const hp = p.total - p.done;
    return (
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="px-font truncate text-2xl">{p.exercise ?? "Boss beaten"}</span>
          <span className="px-font text-[#FF6FB5]">{hp * 100} HP</span>
        </div>
        <div className="h-4 overflow-hidden rounded border-2 border-border bg-[#14102A]">
          <div
            className="h-full bg-gradient-to-r from-[#FF6FB5] to-[#FF9FCB] transition-[width] duration-500"
            style={{ width: `${p.total ? (hp / p.total) * 100 : 0}%` }}
          />
        </div>
        <div className="relative flex h-56 items-center justify-center">
          <span className="absolute bottom-4 h-8 w-48 rounded-[50%] bg-[radial-gradient(closest-side,rgba(155,107,255,.55),transparent)]" />
          <img
            key={hit}
            src={gymArt(p.exercise ?? p.session, "voxel")}
            alt=""
            className={cn("h-48 w-48", hit ? "animate-[skin-shake_.4s]" : "skin-bob")}
          />
          {hit > 0 && (
            <span
              key={`d${hit}`}
              className="px-font pointer-events-none absolute top-6 text-4xl text-[#FFC94A] [text-shadow:0_3px_0_#7a5200] animate-[skin-dmg_.9s_both]"
            >
              −100
            </span>
          )}
        </div>
        <div className="flex justify-between text-sm text-muted-foreground">
          <span className="px-tag text-primary">Combo ×{p.done}</span>
          <span>{p.rest > 0 ? `Cooldown ${clock(p.rest)}` : p.target}</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-muted-foreground">
        {p.session} · {p.done} of {p.total} sets
      </p>
      <h1 className="mt-1 text-3xl">{p.exercise ?? "All done"}</h1>
      <div className="relative mx-auto mt-2 h-64 w-64">
        <div
          className={cn(
            "absolute inset-0 transition-opacity duration-500",
            p.rest > 0 ? "opacity-100" : "opacity-0",
          )}
        >
          <RingText text="REST · BREATHE · REST · BREATHE · REST · BREATHE · " />
        </div>
        <div className="wide absolute inset-0 flex items-center justify-center text-7xl">
          {p.rest > 0 ? clock(p.rest) : String(p.done).padStart(2, "0")}
        </div>
        <div className="absolute inset-x-0 bottom-10 text-center text-xs uppercase tracking-wider text-muted-foreground">
          {p.rest > 0 ? "Rest" : p.target}
        </div>
      </div>
    </div>
  );
}
