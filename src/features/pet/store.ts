import { useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { gym, profileQuery } from "@/features/gym/data";
import type { SkinId } from "@/lib/skins";
import { findAvatar, type Avatar } from "./avatars";

/**
 * The avatar picked for each style and whether the pet walks around. The pick is kept on the device at once and in
 * the account (profiles.avatar_widgets / avatar_voxel) when that column exists; the account wins on a new device.
 */
const AVATAR_KEY = (skin: SkinId) => `daily.avatar.${skin}`;
export const PET_KEY = "daily.pet";
const COLUMN = { widgets: "avatar_widgets", voxel: "avatar_voxel" } as const;

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage blocked */
  }
  emit();
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith("daily.")) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}
const useKey = (key: string) =>
  useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );

/** The avatar for the style: the account's pick, else this device's, else the default. */
export function useAvatar(skin: SkinId): Avatar {
  const local = useKey(AVATAR_KEY(skin));
  const profile = useQuery(profileQuery).data as Record<string, unknown> | null | undefined;
  const remote = profile?.[COLUMN[skin]];
  return findAvatar(skin, typeof remote === "string" && remote ? remote : local);
}

/** Picks an avatar: on this device at once, then in the account (quietly skipped until the migration is run). */
export function useSetAvatar() {
  const qc = useQueryClient();
  return async (skin: SkinId, id: string) => {
    write(AVATAR_KEY(skin), id);
    qc.setQueryData(profileQuery.queryKey, (p) => (p ? { ...p, [COLUMN[skin]]: id } : p));
    try {
      await gym.saveProfile({ [COLUMN[skin]]: id });
    } catch {
      /* column not there yet: the device keeps the pick */
    }
  };
}

export const usePetOn = () => useKey(PET_KEY) !== "off";
export const setPetOn = (on: boolean) => write(PET_KEY, on ? "on" : "off");

/** Makes the pet react: cheer for a finished set or workout. */
export function petCheer() {
  window.dispatchEvent(new CustomEvent("daily:pet", { detail: { mood: "cheer" } }));
}
