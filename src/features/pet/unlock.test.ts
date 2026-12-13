import { describe, expect, it } from "vitest";
import { VOXEL_AVATARS, WIDGETS_AVATARS, DEFAULT_AVATAR } from "./avatars";
import { isUnlocked, lockText, UNLOCKS } from "./unlock";

const stats = { workouts: 4, cooked: 0, treats: 12 };
describe("unlocks", () => {
  it("every locked id is a real avatar and defaults are never locked", () => {
    const ids = new Set([...WIDGETS_AVATARS, ...VOXEL_AVATARS].map((a) => a.id));
    for (const id of Object.keys(UNLOCKS)) expect(ids.has(id)).toBe(true);
    expect(UNLOCKS[DEFAULT_AVATAR.widgets]).toBeUndefined();
    expect(UNLOCKS[DEFAULT_AVATAR.voxel]).toBeUndefined();
  });
  it("checks progress", () => {
    expect(isUnlocked("w-robot-sky", stats)).toBe(true);
    expect(isUnlocked("w-skeleton-mage", stats)).toBe(false);
    expect(isUnlocked("w-cat", stats)).toBe(true);
    expect(lockText("w-skeleton-mage", stats)).toBe("4 of 10 workouts");
    expect(lockText("v-chef", stats)).toBe("0 of 5 meals cooked");
    expect(lockText("w-cat-night", stats)).toBeNull();
  });
});
