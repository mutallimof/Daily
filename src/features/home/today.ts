/**
 * What Home adds from "Today": the avatar's setup guide, tonight's meal with who cooks, and small facts for the day.
 * Pure: no network, no React.
 */

export type SetupStep = {
  n: number;
  key: "plan" | "fridge" | "recipe" | "targets" | "weigh";
  done: boolean;
  /** What the avatar says. */
  say: string;
  /** Where "Show me" goes. */
  to: "/gym" | "/pantry" | "/profile";
  /** Set only for "/pantry": the Cook sheet and its tab. */
  search?: { sheet: "cook"; view: "recipes" | "nutrition" };
};

/** The five setup steps, in order. The guide shows the first one not done, and disappears when all are done. */
export function setupSteps(s: {
  sessions: number;
  items: number;
  recipes: number;
  targetsSet: boolean;
  weighIns: number;
}): SetupStep[] {
  return [
    {
      n: 1,
      key: "plan" as const,
      done: s.sessions > 0,
      say: "Make your workout plan. Then I'll tell you what's next every day.",
      to: "/gym" as const,
    },
    {
      n: 2,
      key: "fridge" as const,
      done: s.items > 0,
      say: "Stock your fridge in the pantry. I'll warn you before food goes off.",
      to: "/pantry" as const,
    },
    {
      n: 3,
      key: "recipe" as const,
      done: s.recipes > 0,
      say: "Add a recipe you like. I'll show what you can cook from what you have.",
      to: "/pantry" as const,
      search: { sheet: "cook" as const, view: "recipes" as const },
    },
    {
      n: 4,
      key: "targets" as const,
      done: s.targetsSet,
      say: "Set your daily food targets, so the food log can track them.",
      to: "/pantry" as const,
      search: { sheet: "cook" as const, view: "nutrition" as const },
    },
    {
      n: 5,
      key: "weigh" as const,
      done: s.weighIns > 0,
      say: "Log your weight once. Then I can follow your progress.",
      to: "/profile" as const,
    },
  ];
}

export const nextStep = (steps: readonly SetupStep[]) => steps.find((s) => !s.done) ?? null;

export type Tonight = {
  slot: "lunch" | "dinner";
  title: string;
  /** "You", a name, or null when nobody is picked. */
  cook: string | null;
  have: number;
  total: number;
};

const norm = (s: string) => s.toLowerCase().trim();

/**
 * The next planned meal today: lunch before 15:00 if one is planned, else dinner. With how many of the recipe's
 * ingredients are in the pantry (by name).
 */
export function mealTonight(opts: {
  now: Date;
  today: string;
  meals: readonly {
    day: string;
    slot: string;
    title: string;
    recipe_id: string | null;
    cook_user_id?: string | null;
  }[];
  me: string | null;
  members: ReadonlyMap<string, string>;
  ingredients: readonly { recipe_id: string; name: string }[];
  pantry: readonly { name: string; quantity: number }[];
}): Tonight | null {
  const todays = opts.meals.filter((m) => m.day === opts.today);
  const lunch = opts.now.getHours() < 15 ? todays.find((m) => m.slot === "lunch") : undefined;
  const m = lunch ?? todays.find((x) => x.slot === "dinner");
  if (!m) return null;
  const ings = m.recipe_id ? opts.ingredients.filter((i) => i.recipe_id === m.recipe_id) : [];
  const have = opts.pantry.filter((p) => p.quantity > 0).map((p) => norm(p.name));
  const got = ings.filter((i) =>
    have.some((h) => h.includes(norm(i.name)) || norm(i.name).includes(h)),
  ).length;
  const cookId = m.cook_user_id ?? null;
  return {
    slot: m.slot === "lunch" ? "lunch" : "dinner",
    title: m.title,
    cook: cookId ? (cookId === opts.me ? "You" : (opts.members.get(cookId) ?? "Someone")) : null,
    have: got,
    total: ings.length,
  };
}

/** "Milk · tomorrow", "Spinach · 2 days", "Eggs · today". */
export function soonLabel(name: string, days: number): string {
  return `${name} · ${days <= 0 ? "today" : days === 1 ? "tomorrow" : `${days} days`}`;
}

/** "Eggs, rice, lemons +1" from the open shopping list. */
export function shoppingLine(items: readonly { name: string; done: boolean }[], show = 3): string {
  const open = items.filter((i) => !i.done).map((i) => i.name);
  if (!open.length) return "Nothing to buy";
  const head = open.slice(0, show).join(", ");
  return open.length > show ? `${head} +${open.length - show}` : head;
}
