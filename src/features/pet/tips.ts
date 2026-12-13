/** What the pet says: short tips from your data, each with a page to open when tapped. */
export type Mood = "sniff" | "flex" | "yawn" | "cheer" | "idle";
export type Tip = { id: string; text: string; href: string; mood: Mood };

export type TipInput = {
  today: Date;
  /** Pantry items with an expiry date. */
  items: readonly { id: string; name: string; expires_on: string | null; quantity: number }[];
  /** Workouts finished this week, and the target. */
  weekDone: number;
  perWeek: number;
  workedOutToday: boolean;
  nextSession: string | null;
  /** Open shopping list entries. */
  shopping: number;
  /** "MM-DD", if known. */
  birthday: string | null;
};

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysBetween = (from: Date, iso: string) =>
  Math.round((Date.parse(`${iso}T12:00:00`) - Date.parse(`${dayKey(from)}T12:00:00`)) / 86_400_000);

/** The tips that apply now, most urgent first. */
export function petTips(x: TipInput): Tip[] {
  const out: Tip[] = [];
  const md = dayKey(x.today).slice(5);
  if (x.birthday === md)
    out.push({ id: "birthday", text: "Happy birthday! 🎂", href: "/profile", mood: "cheer" });
  const going = x.items
    .filter((i) => i.quantity > 0 && i.expires_on)
    .map((i) => ({ i, d: daysBetween(x.today, i.expires_on!) }))
    .filter(({ d }) => d <= 1)
    .sort((a, b) => a.d - b.d);
  for (const { i, d } of going.slice(0, 3)) {
    const when = d < 0 ? "has gone off" : d === 0 ? "expires today" : "expires tomorrow";
    out.push({
      id: `food-${i.id}`,
      text: `${i.name} ${when}`,
      href: `/pantry?item=${encodeURIComponent(i.id)}`,
      mood: "sniff",
    });
  }
  if (x.perWeek > 0 && x.weekDone >= x.perWeek && !x.workedOutToday)
    out.push({ id: "rest", text: "Week goal done. Rest day!", href: "/gym/month", mood: "yawn" });
  else if (!x.workedOutToday && x.nextSession)
    out.push({ id: "next", text: `${x.nextSession} is next. Ready?`, href: "/gym", mood: "flex" });
  if (x.shopping > 0)
    out.push({
      id: "shopping",
      text: `${x.shopping} ${x.shopping === 1 ? "thing" : "things"} on your shopping list`,
      href: "/pantry?sheet=cook&view=shopping",
      mood: "idle",
    });
  return out;
}

/** Hat for the day: party on your birthday, a beanie in winter (Dec–Feb), else none. */
export type Hat = "party" | "beanie" | null;
export function hatFor(today: Date, birthday: string | null): Hat {
  if (birthday && dayKey(today).slice(5) === birthday) return "party";
  const m = today.getMonth();
  return m === 11 || m <= 1 ? "beanie" : null;
}
