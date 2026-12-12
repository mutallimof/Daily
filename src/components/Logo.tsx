import { cn } from "@/lib/utils";
import { useSkin, type SkinId } from "@/lib/skins";

/** The two parallel zigzags: a sideways M, days going up and down. */
export const ZIGZAG = [
  "7,13.5 11.5,9.5 16,13.5 20.5,9.5 25,13.5",
  "7,21.5 11.5,17.5 16,21.5 20.5,17.5 25,21.5",
] as const;

/** Dot positions for the LED version (9 x 6 grid): the same zigzags drawn in dots. */
const DOTS: [number, number][] = [];
for (const row of [0, 3])
  for (let x = 0; x < 9; x++) DOTS.push([x, row + (2 - Math.abs((x % 4) - 2))]);

/** The mark: LED dots (Widgets) or blocks (Voxel). Pass `skin` to draw one style whatever is picked. */
export function LogoMark({
  className,
  skin: forced,
}: {
  className?: string | undefined;
  animated?: boolean;
  skin?: SkinId;
}) {
  const picked = useSkin();
  const skin = forced ?? picked;
  if (skin === "voxel")
    return (
      <img
        src="/art/vox/logo.svg"
        alt=""
        className={cn("h-8 w-8 shrink-0 object-contain", className)}
      />
    );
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
}

/** Mark and name side by side. */
export function Logo({
  className,
  markClassName,
  skin: forced,
}: {
  className?: string | undefined;
  markClassName?: string | undefined;
  skin?: SkinId;
}) {
  const picked = useSkin();
  const skin = forced ?? picked;
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={markClassName} skin={skin} />
      <span
        className={cn(
          "text-2xl leading-none",
          skin === "voxel" ? "px-font" : "font-heading uppercase",
        )}
      >
        Daily
      </span>
    </span>
  );
}
