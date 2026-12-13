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

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function subscribeMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
/** True when the avatar walks around (on, and motion allowed): then it is the only copy on screen. */
export function useWalking(): boolean {
  const on = usePetOn();
  const reduced = useSyncExternalStore(subscribeMotion, reducedMotion, () => true);
  return on && !reduced;
}
export const setPetOn = (on: boolean) => write(PET_KEY, on ? "on" : "off");

export type PetEvent = {
  mood: "cheer" | "flex" | "sniff" | "yawn" | "treat";
  text?: string;
  treat?: string;
};

/** Makes the pet react, optionally with something to say. */
export function petSay(mood: PetEvent["mood"], text?: string, treat?: string) {
  const detail: PetEvent = { mood, ...(text ? { text } : {}), ...(treat ? { treat } : {}) };
  window.dispatchEvent(new CustomEvent<PetEvent>("daily:pet", { detail }));
}

/** Cheer for a finished set or workout. */
export const petCheer = () => petSay("cheer");

/** Feeds the pet after cooking: it eats the dish (a picture url) and the treat count goes up. */
export function petTreat(dishUrl: string, title: string) {
  addTreat();
  petSay("treat", `Yum, ${title}!`, dishUrl);
}

const TREATS_KEY = "daily.treats";
export const useTreats = () => Number(useKey(TREATS_KEY) ?? "0") || 0;
export function addTreat() {
  write(TREATS_KEY, String((Number(read(TREATS_KEY) ?? "0") || 0) + 1));
}

const BIRTHDAY_KEY = "daily.birthday";
/** Birthday as "MM-DD": the account's (profiles.birthday) when set, else this device's. */
export function useBirthday(): string | null {
  const local = useKey(BIRTHDAY_KEY);
  const profile = useQuery(profileQuery).data as Record<string, unknown> | null | undefined;
  const remote = profile?.["birthday"];
  if (typeof remote === "string" && /^\d{4}-\d{2}-\d{2}$/.test(remote)) return remote.slice(5);
  return local && /^\d{2}-\d{2}$/.test(local) ? local : null;
}
/** Saves a birthday (a full date from the date field); quietly skipped in the account before migration 0019. */
export function useSetBirthday() {
  const qc = useQueryClient();
  return async (date: string) => {
    write(BIRTHDAY_KEY, date ? date.slice(5) : "");
    qc.setQueryData(profileQuery.queryKey, (p) => (p ? { ...p, birthday: date || null } : p));
    try {
      await gym.saveProfile({ birthday: date || null });
    } catch {
      /* column not there yet */
    }
  };
}
