/**
 * Body scans on weigh-ins (body fat %, muscle mass, body water, as a gym scale like BasicFit's shows them) and when
 * the next scan is due. Pure: no network, no React.
 *
 * Scales that measure by bioelectrical impedance are not very precise for one reading (hydration, food and the time of
 * day move them), so the app shows the trend and the change since the last scan, and suggests scanning under the same
 * conditions: the same kind of day, every couple of weeks.
 */

export type ScanLog = {
  date: string;
  weight_kg: number;
  body_fat_pct?: number | null;
  muscle_kg?: number | null;
  water_pct?: number | null;
};

export type ScanField = "weight_kg" | "body_fat_pct" | "muscle_kg" | "water_pct";

const isScan = (l: ScanLog) => l.body_fat_pct != null || l.muscle_kg != null || l.water_pct != null;

/** The newest weigh-in that has at least one scan value. */
export function latestScan(logs: readonly ScanLog[]): ScanLog | null {
  return [...logs].filter(isScan).sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
}

/** A value from the newest entry that has it, and how it changed since the entry before that had it. */
export function changeOf(
  logs: readonly ScanLog[],
  field: ScanField,
): { value: number; delta: number | null; date: string } | null {
  const withIt = [...logs]
    .filter((l) => l[field] != null)
    .sort((a, b) => b.date.localeCompare(a.date));
  const [now, before] = withIt;
  if (!now) return null;
  const value = now[field] as number;
  const delta = before ? Math.round((value - (before[field] as number)) * 10) / 10 : null;
  return { value, delta, date: now.date };
}

/** Lean (fat-free) mass in kg from weight and body fat %. */
export const leanMass = (weightKg: number, bodyFatPct: number) =>
  Math.round(weightKg * (1 - bodyFatPct / 100) * 10) / 10;

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (isoDate: string, n: number) => {
  const d = new Date(`${isoDate}T12:00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
};

export type NextScan = {
  date: string;
  /** "picked": a date set by hand; "gym": moved to a gym day; "due": no gym day near, the date it is due. */
  why: "picked" | "gym" | "due";
};

/**
 * When the next scan should be. A date picked by hand wins while it is today or later. Otherwise the scan is due
 * `everyDays` after the last one (or today, if there never was one) and moves to the first planned gym day on or after
 * that, looking up to `everyDays` further ahead; with no gym day in that window, the due date itself.
 */
export function nextScan(opts: {
  logs: readonly ScanLog[];
  everyDays: number;
  picked: string | null;
  gymDays: readonly string[];
  today: Date;
}): NextScan {
  const today = iso(opts.today);
  if (opts.picked && opts.picked >= today) return { date: opts.picked, why: "picked" };
  const last = latestScan(opts.logs);
  const dueRaw = last ? addDays(last.date, opts.everyDays) : today;
  const due = dueRaw < today ? today : dueRaw;
  const limit = addDays(due, opts.everyDays);
  const gym = [...opts.gymDays].sort().find((d) => d >= due && d <= limit);
  return gym ? { date: gym, why: "gym" } : { date: due, why: "due" };
}

/** A scan form field: empty is null, otherwise a number in range, or "bad". */
export function scanValue(raw: string, min: number, max: number): number | null | "bad" {
  const s = raw.trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : "bad";
}
