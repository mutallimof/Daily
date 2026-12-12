import { useSyncExternalStore } from "react";

/** Colour sets for the three areas of the app. Each area has its own default and its own choices; the pick is kept on this device. */
export const PALETTES = {
  oat: { label: "Oat", dark: false, swatch: ["#F4EFE6", "#D9805F", "#2B2A26"] },
  blush: { label: "Blush", dark: false, swatch: ["#F3E3DD", "#C9654F", "#3A2A2E"] },
  mist: { label: "Mist", dark: false, swatch: ["#E2EBF0", "#E0835F", "#1F2F3A"] },
  warmdark: { label: "Warm dark", dark: true, swatch: ["#232120", "#E58E6E", "#EFE7DA"] },
  forest: { label: "Forest dark", dark: true, swatch: ["#1F2D27", "#E0A15A", "#EDE6D6"] },
} as const;
export type PaletteId = keyof typeof PALETTES;

export const AREAS = {
  home: { label: "Home", default: "oat", options: ["oat", "mist", "blush"] },
  gym: { label: "Gym", default: "warmdark", options: ["warmdark", "forest", "oat"] },
  pantry: { label: "Pantry and Cook", default: "mist", options: ["mist", "oat", "blush"] },
} as const satisfies Record<string, { label: string; default: PaletteId; options: readonly PaletteId[] }>;
export type AreaId = keyof typeof AREAS;

export const PALETTE_KEY = "lifeplan.palettes";
/** Browser bar colour per palette (the page background). */
export const BAR: Record<PaletteId, string> = { oat: "#F4EFE6", blush: "#F3E3DD", mist: "#E2EBF0", warmdark: "#232120", forest: "#1F2D27" };

export type Picks = Record<AreaId, PaletteId>;
export const DEFAULT_PICKS: Picks = { home: AREAS.home.default, gym: AREAS.gym.default, pantry: AREAS.pantry.default };

export function parsePicks(raw: string | null | undefined): Picks {
  if (!raw) return DEFAULT_PICKS;
  try {
    const v = JSON.parse(raw) as Partial<Record<AreaId, string>> | null;
    const out = { ...DEFAULT_PICKS };
    for (const a of Object.keys(AREAS) as AreaId[]) {
      const p = v?.[a];
      if ((AREAS[a].options as readonly string[]).includes(p ?? "")) out[a] = p as PaletteId;
    }
    return out;
  } catch {
    return DEFAULT_PICKS;
  }
}

export function areaOf(pathname: string): AreaId {
  if (pathname.startsWith("/gym")) return "gym";
  if (pathname.startsWith("/pantry")) return "pantry";
  return "home";
}

const listeners = new Set<() => void>();
let current: Picks | null = null;
function snapshot(): Picks {
  if (!current) {
    try {
      current = parsePicks(localStorage.getItem(PALETTE_KEY));
    } catch {
      current = DEFAULT_PICKS;
    }
  }
  return current;
}

export function setPalette(area: AreaId, id: PaletteId): void {
  current = { ...snapshot(), [area]: id };
  try {
    localStorage.setItem(PALETTE_KEY, JSON.stringify(current));
  } catch {
    /* storage blocked: the pick lasts until the page is closed */
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== PALETTE_KEY) return;
    current = null;
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export const usePicks = (): Picks => useSyncExternalStore(subscribe, snapshot, () => DEFAULT_PICKS);

/** Puts the palette on <html> so the page, dock and sheets all follow it. */
export function applyPalette(id: PaletteId): void {
  const root = document.documentElement;
  root.dataset["pal"] = id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[id]);
}
