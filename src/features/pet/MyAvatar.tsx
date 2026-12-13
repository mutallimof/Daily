import { cn } from "@/lib/utils";
import { useSkin } from "@/lib/skins";
import { useAvatar, useWalking } from "./store";
import { Sprite } from "./Sprite";

/**
 * The avatar's spot on a page. While it walks around, the spot is empty and the walking avatar comes and stands in it
 * (at this size); with walking off or reduced motion, it stands here still. Either way there is only one on screen.
 */
export function MyAvatar({
  className,
  frame = 0,
}: {
  className?: string | undefined;
  frame?: number;
}) {
  const skin = useSkin();
  const avatar = useAvatar(skin);
  const walking = useWalking();
  if (walking)
    return (
      <span
        data-pet-home
        aria-hidden="true"
        className={cn("inline-block", className?.replace(/\bskin-bob\b/, ""))}
      />
    );
  return (
    <Sprite
      avatar={avatar}
      skin={skin}
      frame={frame}
      className={className}
      label={`Your avatar: ${avatar.label}`}
    />
  );
}
