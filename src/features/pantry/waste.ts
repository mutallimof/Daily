/**
 * The waste tracker. An item removed from the pantry before its date (or without one) counts as used; one removed
 * after its date counts as wasted. Cooked meals count as used too.
 */
export type WasteKind = "used" | "wasted";
export type WasteEvent = { kind: WasteKind; name: string; at: string };

export function wasteKind(expiresOn: string | null, today: Date): WasteKind {
  if (!expiresOn) return "used";
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return expiresOn < key ? "wasted" : "used";
}

export type WasteSummary = {
  used: number;
  wasted: number;
  score: number | null;
  wastedNames: string[];
};

/** This month's numbers: score is the share used, 0–100 (null with nothing to count). */
export function wasteSummary(
  events: readonly WasteEvent[],
  cookedThisMonth: number,
  today: Date,
): WasteSummary {
  const start = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
  const month = events.filter((e) => Date.parse(e.at) >= start);
  const wastedList = month.filter((e) => e.kind === "wasted");
  const used = month.length - wastedList.length + cookedThisMonth;
  const total = used + wastedList.length;
  const names = [...new Set(wastedList.map((e) => e.name))];
  return {
    used,
    wasted: wastedList.length,
    score: total ? Math.round((used / total) * 100) : null,
    wastedNames: names.slice(0, 5),
  };
}
