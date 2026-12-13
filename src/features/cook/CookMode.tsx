import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, ListChecks, Pause, Play, Timer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { feedback } from "@/lib/feedback";
import { useSkin } from "@/lib/skins";
import { foodArt } from "@/features/skins/art";
import type { LineStatus } from "./can-cook";
import { clock, stepTimers } from "./step-timers";

type Running = { id: string; label: string; left: number; paused: boolean };

/**
 * Cook mode: one step at a time in big type, timers from the step ("simmer 10 min" gets a 10:00 button),
 * the ingredients a tap away, and the screen kept on while it is open.
 */
export function CookMode({
  title,
  steps,
  lines,
  onClose,
}: {
  title: string;
  steps: readonly string[];
  lines: readonly LineStatus[];
  onClose: () => void;
}) {
  const skin = useSkin();
  const [i, setI] = useState(0);
  const [showList, setShowList] = useState(false);
  const [timers, setTimers] = useState<Running[]>([]);
  const lock = useRef<{ release: () => Promise<void> } | null>(null);
  const step = steps[i] ?? "";
  const last = i === steps.length - 1;

  // Keep the screen on (where the browser can), and again after coming back to the tab.
  useEffect(() => {
    const wl = (
      navigator as unknown as {
        wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> };
      }
    ).wakeLock;
    const take = () => {
      if (wl && document.visibilityState === "visible")
        void wl.request("screen").then(
          (l) => (lock.current = l),
          () => undefined,
        );
    };
    take();
    document.addEventListener("visibilitychange", take);
    const keys = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setI((n) => Math.min(steps.length - 1, n + 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", keys);
    return () => {
      document.removeEventListener("visibilitychange", take);
      window.removeEventListener("keydown", keys);
      void lock.current?.release().catch(() => undefined);
    };
  }, [steps.length, onClose]);

  useEffect(() => {
    if (!timers.some((t) => !t.paused && t.left > 0)) return;
    const h = window.setInterval(() => {
      setTimers((all) =>
        all.map((t) => {
          if (t.paused || t.left <= 0) return t;
          if (t.left === 1) feedback("timer", true);
          return { ...t, left: t.left - 1 };
        }),
      );
    }, 1000);
    return () => window.clearInterval(h);
  }, [timers]);

  const start = (secs: number) => {
    feedback("tap");
    setTimers((all) => [
      ...all,
      { id: `${i}-${secs}-${Date.now()}`, label: `Step ${i + 1}`, left: secs, paused: false },
    ]);
  };

  return createPortal(
    <div
      className="pointer-events-auto fixed inset-0 z-[70] flex flex-col bg-background text-foreground"
      role="dialog"
      aria-modal="true"
      aria-label={`Cook mode: ${title}`}
    >
      <header className="flex items-center gap-3 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <img src={foodArt(title, skin)} alt="" className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <p className="eyebrow">
            Step {i + 1} of {steps.length}
          </p>
          <h2 className="truncate font-heading text-lg font-bold">{title}</h2>
        </div>
        <Button
          variant="outline"
          size="icon"
          className="h-11 w-11"
          aria-label="Ingredients"
          aria-pressed={showList}
          onClick={() => setShowList((v) => !v)}
        >
          <ListChecks className="h-5 w-5" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-11 w-11"
          aria-label="Close cook mode"
          onClick={onClose}
        >
          <X className="h-5 w-5" />
        </Button>
      </header>
      <div className="mx-4 mt-3 flex gap-1" aria-hidden="true">
        {steps.map((_, k) => (
          <span
            key={k}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors",
              k <= i ? "bg-primary" : "bg-secondary",
            )}
          />
        ))}
      </div>

      {showList ? (
        <ul className="flex-1 space-y-1 overflow-y-auto p-5 text-lg">
          {lines.map((l, k) => (
            <li key={k} className="flex gap-3 border-b border-border/60 py-2.5">
              <span className="w-28 shrink-0 font-semibold tabular-nums">
                {l.need.quantity} {l.need.unit}
              </span>
              <span>{l.need.name}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div
          key={i}
          className="flex flex-1 animate-rise flex-col justify-center gap-6 overflow-y-auto p-6"
        >
          <p className="font-heading text-[clamp(1.6rem,6vw,2.6rem)] font-semibold leading-snug">
            {step}
          </p>
          <div className="flex flex-wrap gap-2">
            {stepTimers(step).map((secs, k) => (
              <Button
                key={k}
                variant="outline"
                className="h-12 rounded-full px-5 text-base"
                onClick={() => start(secs)}
              >
                <Timer className="mr-2 h-5 w-5" aria-hidden="true" /> Start {clock(secs)}
              </Button>
            ))}
          </div>
        </div>
      )}

      {timers.length > 0 && (
        <div className="flex gap-2 overflow-x-auto px-4 pb-2" role="timer" aria-live="polite">
          {timers.map((t) => (
            <span
              key={t.id}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 text-sm font-semibold tabular-nums",
                t.left === 0
                  ? "animate-pulse bg-[#F05A28] text-white"
                  : "bg-foreground text-background",
              )}
            >
              {t.label} · {t.left === 0 ? "Done!" : clock(t.left)}
              <button
                type="button"
                aria-label={
                  t.left === 0 ? "Dismiss timer" : t.paused ? "Resume timer" : "Pause timer"
                }
                className="flex h-8 w-8 items-center justify-center rounded-full bg-background/15"
                onClick={() =>
                  setTimers((all) =>
                    t.left === 0
                      ? all.filter((x) => x.id !== t.id)
                      : all.map((x) => (x.id === t.id ? { ...x, paused: !x.paused } : x)),
                  )
                }
              >
                {t.left === 0 ? (
                  <X className="h-4 w-4" />
                ) : t.paused ? (
                  <Play className="h-4 w-4" />
                ) : (
                  <Pause className="h-4 w-4" />
                )}
              </button>
            </span>
          ))}
        </div>
      )}

      <footer className="grid grid-cols-2 gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          variant="outline"
          className="h-16 rounded-2xl text-lg"
          disabled={i === 0}
          onClick={() => setI(i - 1)}
        >
          <ChevronLeft className="mr-1 h-6 w-6" /> Back
        </Button>
        <Button
          className="h-16 rounded-2xl text-lg"
          onClick={() => {
            if (last) {
              feedback("done");
              onClose();
            } else setI(i + 1);
          }}
        >
          {last ? "Done" : "Next"} {!last && <ChevronRight className="ml-1 h-6 w-6" />}
        </Button>
      </footer>
    </div>,
    document.body,
  );
}
