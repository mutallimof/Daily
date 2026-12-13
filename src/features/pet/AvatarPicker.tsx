import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { SkinId } from "@/lib/skins";
import { avatarsFor, type AvatarGroup } from "./avatars";
import { setPetOn, useAvatar, usePetOn, useSetAvatar } from "./store";
import { Sprite } from "./Sprite";

const GROUPS: { id: AvatarGroup; label: string }[] = [
  { id: "people", label: "People" },
  { id: "animals", label: "Animals" },
];
const FIRST = 15;

/** Pick your avatar for the current style, and turn the walking pet on or off. */
export function AvatarPicker({ skin }: { skin: SkinId }) {
  const current = useAvatar(skin);
  const pick = useSetAvatar();
  const petOn = usePetOn();
  const [all, setAll] = useState(false);
  const list = avatarsFor(skin);
  const shown = all ? list : [current, ...list.filter((a) => a.id !== current.id)].slice(0, FIRST);

  return (
    <section className="space-y-4 rounded-3xl bg-card p-4 text-card-foreground" aria-label="Avatar">
      <div className="flex items-center gap-3">
        <Sprite avatar={current} skin={skin} className="h-16 w-16 shrink-0" label={current.label} />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg">Your avatar</h2>
          <p className="truncate text-sm text-muted-foreground">
            {current.label} · {list.length} to choose from in this style
          </p>
        </div>
      </div>

      {GROUPS.map((g) => {
        const items = shown.filter((a) => a.group === g.id);
        if (!items.length) return null;
        return (
          <div key={g.id} className="space-y-2">
            <p className="eyebrow" id={`avatars-${g.id}`}>
              {g.label}
            </p>
            <div
              role="radiogroup"
              aria-labelledby={`avatars-${g.id}`}
              className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-10"
            >
              {items.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={a.id === current.id}
                  aria-label={a.label}
                  title={a.label}
                  onClick={() => void pick(skin, a.id)}
                  className={cn(
                    "press flex aspect-square items-center justify-center rounded-2xl bg-secondary/60 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    a.id === current.id && "bg-accent ring-2 ring-primary",
                  )}
                >
                  <Sprite avatar={a} skin={skin} className="h-[88%] w-[88%]" />
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {!all && list.length > FIRST && (
        <button
          type="button"
          className="h-11 w-full rounded-full border text-sm font-semibold"
          onClick={() => setAll(true)}
        >
          Show all {list.length}
        </button>
      )}

      <label className="flex items-center justify-between gap-3 rounded-2xl bg-secondary/60 p-3 text-sm">
        <span>
          <span className="block font-semibold">Walking pet</span>
          <span className="block text-xs text-muted-foreground">
            Your avatar strolls around the app. Drag it, it falls; it naps when you do.
          </span>
        </span>
        <Switch checked={petOn} onCheckedChange={setPetOn} aria-label="Walking pet" />
      </label>
      {skin === "voxel" && (
        <p className="text-[11px] text-muted-foreground">
          Additional artwork by Mike Judge (CC BY 4.0).
        </p>
      )}
    </section>
  );
}
