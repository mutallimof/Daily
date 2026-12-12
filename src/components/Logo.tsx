import { cn } from "@/lib/utils";
import { useSkin } from "@/lib/skins";

/** The two parallel zigzags: a sideways M, days going up and down. Shared by every style. */
export const ZIGZAG = [
  "7,13.5 11.5,9.5 16,13.5 20.5,9.5 25,13.5",
  "7,21.5 11.5,17.5 16,21.5 20.5,17.5 25,21.5",
] as const;

/** Dot positions for the LED version (9 x 6 grid). */
const DOTS: [number, number][] = [];
for (const row of [0, 3])
  for (let x = 0; x < 9; x++) DOTS.push([x, row + (2 - Math.abs((x % 4) - 2))]);

/** The mark in the current style: lines in a circle (Classic, Studio), LED dots (Widgets) or blocks (Voxel). */
export function LogoMark({ className }: { className?: string | undefined; animated?: boolean }) {
  const skin = useSkin();
  if (skin === "widgets")
    return (
      <svg viewBox="0 0 27 18" className={cn("h-8 w-8 shrink-0", className)} aria-hidden="true">
        {DOTS.map(([x, y]) => (
          <circle
            key={`${x}-${y}`}
            cx={x * 3 + 1.5}
            cy={y * 3 + 1.5}
            r={1.15}
            className="fill-primary"
          />
        ))}
      </svg>
    );
  if (skin === "voxel")
    return (
      <img
        src="/art/vox/logo.svg"
        alt=""
        className={cn("h-8 w-8 shrink-0 object-contain", className)}
      />
    );
  return (
    <svg viewBox="0 0 32 32" className={cn("h-8 w-8 shrink-0", className)} aria-hidden="true">
      {skin === "classic" && <rect width="32" height="32" rx="9" className="fill-primary" />}
      {skin === "studio" && (
        <circle
          cx="16"
          cy="16"
          r="14.6"
          fill="none"
          className="stroke-foreground"
          strokeWidth="2.2"
        />
      )}
      {ZIGZAG.map((d) => (
        <polyline
          key={d}
          points={d}
          fill="none"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={skin === "classic" ? "stroke-primary-foreground" : "stroke-foreground"}
        />
      ))}
    </svg>
  );
}

/** Mark and name side by side. */
export function Logo({
  className,
  markClassName,
}: {
  className?: string | undefined;
  markClassName?: string | undefined;
}) {
  const skin = useSkin();
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={markClassName} />
      <span
        className={cn(
          "text-2xl leading-none",
          skin === "studio" ? "wide text-xl" : skin === "voxel" ? "px-font" : "font-heading",
        )}
      >
        Daily
      </span>
    </span>
  );
}
