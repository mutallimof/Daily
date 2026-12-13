import { SKINS, useSkin } from "@/lib/skins";
import { switchStyle } from "@/features/pet/switch";
import { cn } from "@/lib/utils";

/** Two big tiles: pick the style of the whole app. Changes at once, kept on this device. */
export function StylePicker() {
  const skin = useSkin();
  return (
    <div role="radiogroup" aria-label="Style" className="grid grid-cols-2 gap-2">
      {SKINS.map((s) => (
        <button
          key={s.id}
          type="button"
          role="radio"
          aria-checked={skin === s.id}
          onClick={() => skin !== s.id && switchStyle(s.id)}
          className={cn(
            "press rounded-2xl border p-3 text-left transition",
            skin === s.id ? "border-foreground ring-2 ring-primary" : "border-border",
          )}
        >
          <span className="flex h-10 overflow-hidden rounded-xl">
            {s.swatch.map((c) => (
              <span key={c} className="flex-1" style={{ background: c }} />
            ))}
          </span>
          <span className="mt-2 block text-sm font-semibold">{s.label}</span>
          <span className="block text-xs text-muted-foreground">{s.note}</span>
        </button>
      ))}
    </div>
  );
}
