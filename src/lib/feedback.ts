import { useSyncExternalStore } from "react";

/**
 * Sounds and vibration, both off until turned on in Profile. Sounds are made on the fly (Web Audio): no files.
 */
export type Cue = "tap" | "done" | "cheer" | "pick" | "drop" | "timer";
const KEYS = { sound: "daily.sound", haptics: "daily.haptics" } as const;
type Kind = keyof typeof KEYS;

const listeners = new Set<() => void>();
function read(kind: Kind): boolean {
  try {
    return localStorage.getItem(KEYS[kind]) === "on";
  } catch {
    return false;
  }
}
export function setFeedback(kind: Kind, on: boolean) {
  try {
    localStorage.setItem(KEYS[kind], on ? "on" : "off");
  } catch {
    /* storage blocked */
  }
  listeners.forEach((l) => l());
  if (on) feedback("done", true);
}
const sub = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
export const useFeedbackSetting = (kind: Kind) =>
  useSyncExternalStore(
    sub,
    () => read(kind),
    () => false,
  );

/** Notes per cue: [frequency Hz, start s, length s]. */
const NOTES: Record<Cue, [number, number, number][]> = {
  tap: [[660, 0, 0.05]],
  pick: [
    [520, 0, 0.06],
    [780, 0.05, 0.06],
  ],
  drop: [[300, 0, 0.08]],
  done: [
    [660, 0, 0.08],
    [990, 0.08, 0.12],
  ],
  cheer: [
    [523, 0, 0.1],
    [659, 0.1, 0.1],
    [784, 0.2, 0.1],
    [1046, 0.3, 0.18],
  ],
  timer: [
    [880, 0, 0.15],
    [880, 0.25, 0.15],
    [880, 0.5, 0.3],
  ],
};
const BUZZ: Record<Cue, number | number[]> = {
  tap: 8,
  pick: 12,
  drop: [10, 30, 10],
  done: 25,
  cheer: [30, 40, 30, 40, 60],
  timer: [200, 100, 200, 100, 400],
};

let ctx: AudioContext | null = null;
function beep(cue: Cue) {
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx ??= new AC();
  if (ctx.state === "suspended") void ctx.resume();
  const t0 = ctx.currentTime;
  for (const [f, at, len] of NOTES[cue]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.0001, t0 + at);
    gain.gain.exponentialRampToValueAtTime(0.12, t0 + at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0 + at);
    osc.stop(t0 + at + len + 0.02);
  }
}

/** Plays the cue with whatever is turned on. `force` plays it once even when off (the preview after turning on). */
export function feedback(cue: Cue, force = false) {
  if (typeof window === "undefined") return;
  try {
    if (force || read("sound")) beep(cue);
    if ((force || read("haptics")) && "vibrate" in navigator) navigator.vibrate(BUZZ[cue]);
  } catch {
    /* audio or vibration blocked */
  }
}
