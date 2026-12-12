/** Gym photos shipped with the app (public/photos/gym), picked by what the session or exercise is called. */
const SETS: [RegExp, string][] = [
  [/push|chest|bench|press|shoulder/i, "gpower"],
  [/pull|back|row|lat/i, "gpullbw"],
  [/leg|squat|quad|glute|ham/i, "grack"],
  [/arm|bicep|tricep|curl/i, "gtri"],
  [/stretch|mobility|yoga|core|abs/i, "gflat"],
  [/cardio|run|hiit|bike/i, "gshoe"],
];
const FALLBACK = ["gdb", "gbar", "gball", "gcable", "gblocks", "ghome", "gpulldk", "gwheel"];

export function photoFor(name: string, index: number): string {
  const hit = SETS.find(([re]) => re.test(name));
  const key = hit ? hit[1] : FALLBACK[Math.abs(index) % FALLBACK.length]!;
  return `/photos/gym/${key}.jpg`;
}
