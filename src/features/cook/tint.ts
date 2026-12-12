const TINTS = ["bg-soft-butter", "bg-soft-sage", "bg-soft-blush", "bg-soft-sky"] as const;

/** The same title always gets the same tint, so a recipe keeps its colour. */
export function tintFor(title: string): (typeof TINTS)[number] {
  let h = 0;
  for (const ch of title) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length] as (typeof TINTS)[number];
}
