/** Timers a step asks for, in seconds: "simmer 10 min", "bake 1 hour", "rest 30 seconds", "10–12 Minuten" (the upper end). */
export function stepTimers(step: string): number[] {
  const out: number[] = [];
  const re =
    /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|bis|to)\s*(\d+(?:[.,]\d+)?))?\s*(h\b|hours?|stunden?|std\b|min\b|mins\b|minutes?|minuten|sek\b|sec\b|secs\b|seconds?|sekunden)/gi;
  for (const m of step.matchAll(re)) {
    const n = Number((m[2] ?? m[1])!.replace(",", "."));
    const u = m[3]!.toLowerCase();
    const f = /^(h|hour|stund|std)/.test(u) ? 3600 : /^(min)/.test(u) ? 60 : 1;
    if (n > 0) out.push(Math.round(n * f));
  }
  return out;
}

export const clock = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
