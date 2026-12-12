import { useSyncExternalStore } from "react";

/**
 * The style of the whole app: layout, type, shapes, logo and illustrations. Two looks: Widgets (the default) and Voxel.
 * The pick is kept on this device.
 */
export const SKINS = [
  {
    id: "widgets",
    label: "Widgets",
    note: "Phone widgets, LED display, clay",
    swatch: ["#0E0E0E", "#F05A28", "#E3B5FF"],
  },
  {
    id: "voxel",
    label: "Voxel",
    note: "A small town, quests and a bag",
    swatch: ["#1E1640", "#B6F35C", "#FF6FB5"],
  },
] as const;
export type SkinId = (typeof SKINS)[number]["id"];
export const SKIN_KEY = "lifeplan.skin";
const IDS = SKINS.map((s) => s.id) as readonly string[];
const BAR: Record<SkinId, string> = { widgets: "#0E0E0E", voxel: "#120E26" };

export const parseSkin = (raw: string | null | undefined): SkinId =>
  raw && IDS.includes(raw) ? (raw as SkinId) : "widgets";

/** Runs in <head> before the first paint so the page never flashes the wrong style. */
export const SKIN_SCRIPT = `(function(){try{var s=localStorage.getItem(${JSON.stringify(SKIN_KEY)});document.documentElement.dataset.skin=${JSON.stringify(IDS)}.indexOf(s)>=0?s:"widgets"}catch(e){document.documentElement.dataset.skin="widgets"}})()`;

const listeners = new Set<() => void>();
let current: SkinId | null = null;
function snapshot(): SkinId {
  if (current === null) {
    try {
      current = parseSkin(localStorage.getItem(SKIN_KEY));
    } catch {
      current = "widgets";
    }
  }
  return current;
}

/** Puts the style on <html>; the browser bar follows it. */
export function applySkin(id: SkinId): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset["skin"] = id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[id]);
}

export function setSkin(id: SkinId): void {
  current = id;
  try {
    localStorage.setItem(SKIN_KEY, id);
  } catch {
    /* storage blocked: lasts until the page is closed */
  }
  applySkin(id);
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== SKIN_KEY) return;
    current = null;
    applySkin(snapshot());
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export const useSkin = (): SkinId => useSyncExternalStore(subscribe, snapshot, () => "widgets");
