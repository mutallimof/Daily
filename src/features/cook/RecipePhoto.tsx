import { cn } from "@/lib/utils";
import { useSkin } from "@/lib/skins";
import { foodArt } from "@/features/skins/art";
import { tintFor } from "./tint";
import type { Photo } from "./photo";

/** The picture of a recipe: the dish drawn in the current style (clay or voxel), on a soft colour. */
export function RecipePhoto({
  title,
  className,
}: {
  title: string;
  photo?: Photo | null;
  className?: string;
  credit?: boolean;
}) {
  const skin = useSkin();
  return (
    <div
      className={cn(
        "flex items-center justify-center overflow-hidden p-3",
        tintFor(title),
        className,
      )}
      aria-hidden="true"
    >
      <img src={foodArt(title, skin)} alt="" className="h-full max-h-full w-full object-contain" />
    </div>
  );
}
