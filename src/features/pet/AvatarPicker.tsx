import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { SkinId } from "@/lib/skins";
import { totalsQuery } from "@/features/gym/data";
import { avatarsFor, type AvatarGroup } from "./avatars";
import {
  setPetOn,
  useAvatar,
  useBirthday,
  usePetOn,
  useSetAvatar,
  useSetBirthday,
  useTreats,
} from "./store";
import { Sprite } from "./Sprite";
import { isUnlocked, lockText, type Stats } from "./unlock";

const GROUPS: { id: AvatarGroup; label: string }[] = [
  { id: "people", label: "People" },
  { id: "animals", label: "Animals" },
];
const FIRST = 15;

/** Your progress toward locked avatars. */
export function useUnlockStats(): Stats {
  const totals = useQuery(totalsQuery).data;
  const treats = useTreats();
  return { workouts: totals?.workouts ?? 0, cooked: totals?.cooked ?? 0, treats };
}

/**
 * Pick your avatar for the current style. Some unlock with workouts, meals cooked or treats.
 * The full version (Profile) also has the walk-around switch and your birthday; `compact` (onboarding) has only the grid.
 */
export function AvatarPicker({ skin, compact = false }: { skin: SkinId; compact?: boolean }) {
  const current = useAvatar(skin);
  const pick = useSetAvatar();
  const petOn = usePetOn();
  const stats = useUnlockStats();
  const birthday = useBirthday();
  const setBirthday = useSetBirthday();
  const [all, setAll] = useState(false);
  const list = avatarsFor(skin);
  const shown = all ? list : [current, ...list.filter((a) => a.id !== current.id)].slice(0, FIRST);
  const locked = list.filter((a) => !isUnlocked(a.id, stats)).length;

  return (
    <section
      className={cn("space-y-4 text-card-foreground", !compact && "rounded-3xl bg-card p-4")}
      aria-label="Avatar"
    >
      {!compact && (
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg">Your avatar</h2>
            <p className="text-sm text-muted-foreground">
              {current.label} · {list.length - locked} of {list.length} unlocked · {stats.treats}{" "}
              {stats.treats === 1 ? "treat" : "treats"} fed
            </p>
          </div>
        </div>
      )}

      {GROUPS.map((g) => {
        const items = shown.filter((a) => a.group === g.id);
        if (!items.length) return null;
        return (
          <div key={g.id} className="space-y-2">
            <p className="eyebrow" id={`avatars-${skin}-${g.id}`}>
              {g.label}
            </p>
            <div
              role="radiogroup"
              aria-labelledby={`avatars-${skin}-${g.id}`}
              className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-10"
            >
              {items.map((a) => {
                const lock = lockText(a.id, stats);
                return (
                  <button
                    key={a.id}
                    type="button"
                    role="radio"
                    aria-checked={a.id === current.id}
                    aria-label={lock ? `${a.label}, locked: ${lock}` : a.label}
                    title={lock ? `${a.label} · ${lock}` : a.label}
                    onClick={() =>
                      lock
                        ? toast(`${a.label} unlocks at ${lock.split(" of ")[1]}`, {
                            description: `You're at ${lock.split(" of ")[0]}.`,
                          })
                        : void pick(skin, a.id)
                    }
                    className={cn(
                      "press relative flex aspect-square items-center justify-center rounded-2xl bg-secondary/60 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      a.id === current.id && "bg-accent ring-2 ring-primary",
                    )}
                  >
                    <Sprite
                      avatar={a}
                      skin={skin}
                      className={cn("h-[88%] w-[88%]", lock && "opacity-35 grayscale")}
                    />
                    {lock && (
                      <span className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-background">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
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

      {!compact && (
        <>
          <label className="flex items-center justify-between gap-3 rounded-2xl bg-secondary/60 p-3 text-sm">
            <span>
              <span className="block font-semibold">Let it walk around</span>
              <span className="block text-xs text-muted-foreground">
                Your avatar hops onto cards, gives tips and eats what you cook. Drag it and it
                falls; it naps when you do. Off: it stays still in its spot.
              </span>
            </span>
            <Switch
              checked={petOn}
              onCheckedChange={setPetOn}
              aria-label="Let your avatar walk around"
            />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-2xl bg-secondary/60 p-3 text-sm">
            <span>
              <span className="block font-semibold">Your birthday</span>
              <span className="block text-xs text-muted-foreground">
                Your avatar wears a party hat that day.
              </span>
            </span>
            <Input
              type="date"
              aria-label="Your birthday"
              className="h-10 w-40"
              defaultValue={birthday ? `2000-${birthday}` : ""}
              onChange={(e) => void setBirthday(e.target.value)}
            />
          </label>
        </>
      )}
      {skin === "voxel" && (
        <p className="text-[11px] text-muted-foreground">
          Additional artwork by Mike Judge (CC BY 4.0).
        </p>
      )}
    </section>
  );
}
