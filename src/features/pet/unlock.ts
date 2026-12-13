/** Avatars that unlock with progress: workouts finished, meals cooked, or treats fed to the pet. */
export type UnlockKind = "workouts" | "cooked" | "treats";
export type Unlock = { kind: UnlockKind; n: number };
export type Stats = Record<UnlockKind, number>;

export const UNLOCKS: Record<string, Unlock> = {
  "w-robot-sky": { kind: "workouts", n: 3 },
  "w-skeleton-mage": { kind: "workouts", n: 10 },
  "w-knight-gold": { kind: "workouts", n: 25 },
  "w-astronaut": { kind: "workouts", n: 50 },
  "w-wizzir": { kind: "cooked", n: 5 },
  "w-cosmicperson": { kind: "cooked", n: 15 },
  "w-cat-night": { kind: "treats", n: 10 },
  "w-owl-snow": { kind: "treats", n: 20 },
  "v-robot": { kind: "workouts", n: 3 },
  "v-super1": { kind: "workouts", n: 10 },
  "v-super2": { kind: "workouts", n: 25 },
  "v-sumo1": { kind: "workouts", n: 50 },
  "v-chef": { kind: "cooked", n: 5 },
  "v-butcher": { kind: "cooked", n: 15 },
  "v-costume1": { kind: "treats", n: 5 },
  "v-costume2": { kind: "treats", n: 10 },
  "v-costume3": { kind: "treats", n: 20 },
  "v-costume4": { kind: "treats", n: 30 },
};

export const isUnlocked = (id: string, stats: Stats): boolean => {
  const u = UNLOCKS[id];
  return !u || stats[u.kind] >= u.n;
};

const WORD: Record<UnlockKind, [string, string]> = {
  workouts: ["workout", "workouts"],
  cooked: ["meal cooked", "meals cooked"],
  treats: ["treat", "treats"],
};
/** "3 of 10 workouts" for a locked avatar, else null. */
export function lockText(id: string, stats: Stats): string | null {
  const u = UNLOCKS[id];
  if (!u || stats[u.kind] >= u.n) return null;
  return `${stats[u.kind]} of ${u.n} ${WORD[u.kind][u.n === 1 ? 0 : 1]}`;
}
