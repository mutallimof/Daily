import { setSkin, type SkinId } from "@/lib/skins";

export const SWITCH_EVENT = "daily:style-switch";
/** How many curtains are on screen (the app shell has one; onboarding has none). */
export const curtains = { mounted: 0 };

/** Changes the style; with motion allowed, the new style's avatar runs across and pulls it in like a curtain. */
export function switchStyle(to: SkinId) {
  if (!curtains.mounted || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    setSkin(to);
  else window.dispatchEvent(new CustomEvent(SWITCH_EVENT, { detail: { to } }));
}
