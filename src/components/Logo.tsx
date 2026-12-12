import { cn } from "@/lib/utils";

/**
 * The mark: a plate with a leaf on it, held between two barbell weights (gym and kitchen in one shape). The shapes are
 * shared by the in-app mark, public/favicon.svg and scripts/make-icons.mjs (64 x 64 box).
 */
export const MARK = {
  weightLeft: { x: 5, y: 22, width: 4.5, height: 20, rx: 2.25 },
  weightRight: { x: 54.5, y: 22, width: 4.5, height: 20, rx: 2.25 },
  bars: "M9 30.25h8v3.5H9zM47 30.25h8v3.5h-8z",
  leaf: "M32 41C28.5 35 29.5 28.5 36.5 24.5C38.5 31 37 37.5 32 41Z",
  plate: { cx: 32, cy: 32, r: 14, strokeWidth: 4 },
} as const;

/** The mark on a rounded tile. Takes the theme's primary colour. */
export function LogoMark({ className, animated = false }: { className?: string | undefined; animated?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("h-8 w-8 shrink-0", className)} aria-hidden="true">
      <rect width="64" height="64" rx="17" className="fill-primary" />
      <g className="fill-primary-foreground">
        <rect {...MARK.weightLeft} />
        <rect {...MARK.weightRight} />
        <path d={MARK.bars} />
        <path d={MARK.leaf} className={cn(animated && "origin-[32px_41px] animate-leaf [animation-delay:200ms]")} />
      </g>
      <circle {...MARK.plate} fill="none" className="stroke-primary-foreground" />
    </svg>
  );
}

/** Mark and name side by side. */
export function Logo({ className, markClassName }: { className?: string | undefined; markClassName?: string | undefined }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={markClassName} />
      <span className="font-heading text-2xl leading-none">Lifeplan</span>
    </span>
  );
}
