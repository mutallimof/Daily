import { cn } from "@/lib/utils";
import { useSkin } from "@/lib/skins";
import { dishKind, foodArt, itemArt } from "@/features/skins/art";
import { tintFor } from "./tint";
import type { Photo } from "./photo";

/** Where the three ingredients sit on an empty plate, as % of the box. */
const SPOTS = [
  "left-[22%] top-[34%] w-[30%]",
  "right-[20%] top-[30%] w-[30%]",
  "left-[36%] top-[46%] w-[30%]",
] as const;

/**
 * The picture of a recipe, in the current style (clay or voxel), on a soft colour: the dish when the title names one,
 * else a plate with its first three ingredients on it.
 */
export function RecipePhoto({
  title,
  ingredients = [],
  className,
}: {
  title: string;
  ingredients?: readonly string[];
  photo?: Photo | null;
  className?: string;
  credit?: boolean;
}) {
  const skin = useSkin();
  const plateOnly = dishKind(title) === null;
  const onPlate = plateOnly ? ingredients.slice(0, 3) : [];
  return (
    <div
      className={cn(
        "flex items-center justify-center overflow-hidden p-3",
        tintFor(title),
        className,
      )}
      aria-hidden="true"
    >
      <div className="relative aspect-square h-full max-h-full max-w-full">
        <img src={foodArt(title, skin)} alt="" className="h-full w-full object-contain" />
        {onPlate.map((name, i) => (
          <img
            key={name + i}
            src={itemArt(name, skin)}
            alt=""
            className={cn("absolute drop-shadow-sm", SPOTS[i])}
          />
        ))}
      </div>
    </div>
  );
}
