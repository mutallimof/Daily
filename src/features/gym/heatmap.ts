/** A year of workouts as a grid: one column per week (Monday on top), oldest week first, ending with this week. */
export type Cell = { day: string; count: number; future: boolean };

const key = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function heatmapWeeks(finishedAt: readonly string[], today: Date, weeks = 53): Cell[][] {
  const counts = new Map<string, number>();
  for (const iso of finishedAt) {
    const k = key(new Date(iso));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const monday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - ((today.getDay() + 6) % 7),
  );
  const out: Cell[][] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const col: Cell[] = [];
    for (let d = 0; d < 7; d++) {
      const day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - w * 7 + d);
      const k = key(day);
      col.push({ day: k, count: counts.get(k) ?? 0, future: day > today });
    }
    out.push(col);
  }
  return out;
}

/** Longest and current run of weeks with at least one workout. */
export function weekStreaks(grid: readonly Cell[][]): { current: number; best: number } {
  let best = 0;
  let run = 0;
  for (const col of grid) {
    if (col.some((c) => c.count > 0)) run++;
    else run = 0;
    best = Math.max(best, run);
  }
  // this week may still be empty: then the streak is the one up to last week
  const last = grid[grid.length - 1];
  let current = 0;
  const cols = last && !last.some((c) => c.count > 0) ? grid.slice(0, -1) : grid;
  for (let i = cols.length - 1; i >= 0 && cols[i]!.some((c) => c.count > 0); i--) current++;
  return { current, best };
}
