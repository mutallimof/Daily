import { useSkin } from "@/lib/skins";
import { useAvatar } from "./store";
import { Sprite } from "./Sprite";

/** Your avatar for the current style, standing still. */
export function MyAvatar({
  className,
  frame = 0,
}: {
  className?: string | undefined;
  frame?: number;
}) {
  const skin = useSkin();
  const avatar = useAvatar(skin);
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
