import { AREAS, PALETTES, setPalette, usePicks, type AreaId } from "@/lib/palettes";
import { cn } from "@/lib/utils";
import { useSkin } from "@/lib/skins";

/** Three round swatches: tap one to recolour this part of the app. */
export function PalettePicker({ area, className }: { area: AreaId; className?: string }) {
  const picks = usePicks();
  const skin = useSkin();
  if (skin !== "classic") return null;
  return (
    <div
      role="radiogroup"
      aria-label={`${AREAS[area].label} colours`}
      className={cn("flex items-center gap-2", className)}
    >
      {AREAS[area].options.map((id) => {
        const p = PALETTES[id];
        const on = picks[area] === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={p.label}
            title={p.label}
            onClick={() => setPalette(area, id)}
            className={cn(
              "relative h-7 w-7 rounded-full border border-foreground/25 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              on && "ring-2 ring-primary ring-offset-2 ring-offset-background",
            )}
            style={{
              background: `linear-gradient(135deg, ${p.swatch[0]} 50%, ${p.swatch[1]} 50%)`,
            }}
          />
        );
      })}
    </div>
  );
}
