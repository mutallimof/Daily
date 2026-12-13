import { cn } from "@/lib/utils";
import type { SkinId } from "@/lib/skins";
import { FRAMES, sheetUrl, type Avatar } from "./avatars";

/** One frame of an avatar's sheet. */
export function Sprite({
  avatar,
  skin,
  frame = 0,
  className,
  flip = false,
  label,
}: {
  avatar: Avatar;
  skin: SkinId;
  frame?: number;
  className?: string | undefined;
  flip?: boolean;
  label?: string | undefined;
}) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("inline-block bg-no-repeat", className)}
      style={{
        backgroundImage: `url(${sheetUrl(skin, avatar)})`,
        backgroundSize: `${FRAMES * 100}% 100%`,
        backgroundPosition: `${(frame / (FRAMES - 1)) * 100}% 0`,
        filter: avatar.filter,
        transform: flip ? "scaleX(-1)" : undefined,
      }}
    />
  );
}
