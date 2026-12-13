import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const R = 34;
const C = 2 * Math.PI * R;

/** A ring that fills smoothly. `value` is 0-100; the children sit in the middle. */
export function ProgressRing({
  value,
  label,
  children,
  className,
  tone = "text-primary",
}: {
  value: number;
  label: string;
  children?: ReactNode;
  className?: string;
  tone?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn("relative h-[5.25rem] w-[5.25rem] shrink-0", className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label={label}
    >
      <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle
          cx="42"
          cy="42"
          r={R}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          className="text-foreground/10"
        />
        <circle
          cx="42"
          cy="42"
          r={R}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - pct / 100)}
          className={cn("transition-[stroke-dashoffset] duration-700 ease-out-soft", tone)}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-base font-semibold tabular-nums">
        {children}
      </div>
    </div>
  );
}
