import { useSyncExternalStore } from "react";

/**
 * The style of the whole app: layout, type, shapes, logo and illustrations. Classic is the original look (it keeps the
 * per-area palettes); the other three are full looks of their own. The pick is kept on this device.
 */
export const SKINS = [
  {
    id: "classic",
    label: "Classic",
    note: "Soft cards, palettes per area",
    swatch: ["#F4EFE6", "#D9805F", "#2B2A26"],
  },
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
  {
    id: "studio",
    label: "Studio",
    note: "Wide type, rings and paper",
    swatch: ["#F2F2F2", "#1D1F22", "#D7FF3A"],
  },
] as const;
export type SkinId = (typeof SKINS)[number]["id"];
export const SKIN_KEY = "lifeplan.skin";
const IDS = SKINS.map((s) => s.id) as readonly string[];
const BAR: Record<SkinId, string> = {
  classic: "",
  widgets: "#0E0E0E",
  voxel: "#120E26",
  studio: "#F2F2F2",
};

export const parseSkin = (raw: string | null | undefined): SkinId =>
  raw && IDS.includes(raw) ? (raw as SkinId) : "classic";

/** Runs in <head> before the first paint so the page never flashes the wrong style. */
export const SKIN_SCRIPT = `(function(){try{var s=localStorage.getItem(${JSON.stringify(SKIN_KEY)});if(${JSON.stringify(IDS)}.indexOf(s)>0)document.documentElement.dataset.skin=s}catch(e){}})()`;

const listeners = new Set<() => void>();
let current: SkinId | null = null;
function snapshot(): SkinId {
  if (current === null) {
    try {
      current = parseSkin(localStorage.getItem(SKIN_KEY));
    } catch {
      current = "classic";
    }
  }
  return current;
}

/** Puts the style on <html>; the browser bar follows it. Classic removes the attribute. */
export function applySkin(id: SkinId): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (id === "classic") delete root.dataset["skin"];
  else {
    root.dataset["skin"] = id;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[id]);
  }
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

export const useSkin = (): SkinId => useSyncExternalStore(subscribe, snapshot, () => "classic");
