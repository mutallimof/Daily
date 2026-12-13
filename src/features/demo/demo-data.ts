import type { Unit } from "@/features/pantry/model";

/**
 * The sample data a "Try demo" visitor starts with: a stocked kitchen (some food about to go off), recipes that the
 * pantry covers fully or nearly, a meal plan, eight weeks of workouts (so the heatmap and records fill in), meals
 * cooked, a short shopping list and a body-weight trend. Dates are relative to today.
 */
export type DemoItem = {
  name: string;
  quantity: number;
  unit: Unit;
  category: string;
  days: number | null;
};
export type DemoIngredient = [name: string, quantity: number, unit: Unit];
export type DemoRecipe = {
  title: string;
  servings: number;
  steps: string[];
  ingredients: DemoIngredient[];
};

export const DEMO_ITEMS: readonly DemoItem[] = [
  { name: "Milk", quantity: 1, unit: "l", category: "dairy", days: 2 },
  { name: "Eggs", quantity: 6, unit: "pieces", category: "eggs", days: 10 },
  { name: "Greek yogurt", quantity: 500, unit: "g", category: "dairy", days: 1 },
  { name: "Butter", quantity: 250, unit: "g", category: "dairy", days: 30 },
  { name: "Gouda", quantity: 200, unit: "g", category: "dairy", days: 12 },
  { name: "Chicken breast", quantity: 400, unit: "g", category: "poultry", days: 1 },
  { name: "Salmon", quantity: 250, unit: "g", category: "fish", days: 2 },
  { name: "Spaghetti", quantity: 500, unit: "g", category: "dry goods", days: null },
  { name: "Rice", quantity: 1, unit: "kg", category: "dry goods", days: null },
  { name: "Oats", quantity: 500, unit: "g", category: "dry goods", days: 200 },
  { name: "Red lentils", quantity: 500, unit: "g", category: "dry goods", days: null },
  { name: "Flour", quantity: 1, unit: "kg", category: "dry goods", days: null },
  { name: "Tomatoes", quantity: 6, unit: "pieces", category: "vegetables", days: 4 },
  { name: "Onions", quantity: 4, unit: "pieces", category: "vegetables", days: 20 },
  { name: "Garlic", quantity: 2, unit: "pieces", category: "vegetables", days: 25 },
  { name: "Carrots", quantity: 5, unit: "pieces", category: "vegetables", days: 9 },
  { name: "Spinach", quantity: 200, unit: "g", category: "vegetables", days: 0 },
  { name: "Bell pepper", quantity: 2, unit: "pieces", category: "vegetables", days: 5 },
  { name: "Bananas", quantity: 4, unit: "pieces", category: "fruit", days: 3 },
  { name: "Apples", quantity: 5, unit: "pieces", category: "fruit", days: 14 },
  { name: "Passata", quantity: 700, unit: "g", category: "canned", days: null },
  { name: "Coconut milk", quantity: 400, unit: "ml", category: "canned", days: null },
  { name: "Curry paste", quantity: 100, unit: "g", category: "sauces and condiments", days: 90 },
  { name: "Olive oil", quantity: 500, unit: "ml", category: "oils and fats", days: null },
  { name: "Salt", quantity: 500, unit: "g", category: "spices", days: null },
  { name: "Frozen peas", quantity: 450, unit: "g", category: "frozen", days: 120 },
  { name: "Bread", quantity: 1, unit: "pack", category: "bakery", days: 2 },
];

export const DEMO_RECIPES: readonly DemoRecipe[] = [
  {
    title: "Spaghetti with tomato sauce",
    servings: 2,
    steps: [
      "Boil the spaghetti for 10 min.",
      "Fry the chopped onion and garlic in olive oil for 5 min.",
      "Add the passata and simmer for 10 min.",
      "Mix with the pasta and serve.",
    ],
    ingredients: [
      ["Spaghetti", 200, "g"],
      ["Passata", 250, "g"],
      ["Onions", 1, "pieces"],
      ["Garlic", 1, "pieces"],
      ["Olive oil", 15, "ml"],
    ],
  },
  {
    title: "Chicken curry with rice",
    servings: 2,
    steps: [
      "Cook the rice for 15 min.",
      "Brown the chicken pieces for 6 min.",
      "Add curry paste and coconut milk, simmer for 12 min.",
      "Stir in the spinach for 1 min and serve with the rice.",
    ],
    ingredients: [
      ["Chicken breast", 300, "g"],
      ["Coconut milk", 400, "ml"],
      ["Curry paste", 30, "g"],
      ["Rice", 150, "g"],
      ["Onions", 1, "pieces"],
      ["Spinach", 100, "g"],
    ],
  },
  {
    title: "Red lentil soup",
    servings: 3,
    steps: [
      "Fry onion, garlic and carrots for 5 min.",
      "Add lentils, passata and 1 l water.",
      "Simmer for 20 min, then blend.",
    ],
    ingredients: [
      ["Red lentils", 200, "g"],
      ["Carrots", 2, "pieces"],
      ["Onions", 1, "pieces"],
      ["Garlic", 1, "pieces"],
      ["Passata", 200, "g"],
    ],
  },
  {
    title: "Spinach omelette",
    servings: 1,
    steps: [
      "Whisk the eggs with a pinch of salt.",
      "Wilt the spinach in butter for 1 min.",
      "Pour in the eggs, add cheese and cook for 4 min.",
    ],
    ingredients: [
      ["Eggs", 3, "pieces"],
      ["Spinach", 50, "g"],
      ["Gouda", 40, "g"],
      ["Butter", 10, "g"],
    ],
  },
  {
    title: "Overnight oats",
    servings: 1,
    steps: [
      "Mix oats, yogurt and milk in a jar.",
      "Leave in the fridge overnight.",
      "Top with sliced banana.",
    ],
    ingredients: [
      ["Oats", 60, "g"],
      ["Greek yogurt", 150, "g"],
      ["Milk", 100, "ml"],
      ["Bananas", 1, "pieces"],
    ],
  },
  {
    title: "Salmon with rice and peas",
    servings: 2,
    steps: [
      "Cook the rice for 15 min.",
      "Bake the salmon at 200 °C for 12 min.",
      "Boil the peas for 3 min.",
      "Squeeze lemon over the fish and serve.",
    ],
    ingredients: [
      ["Salmon", 250, "g"],
      ["Rice", 150, "g"],
      ["Frozen peas", 150, "g"],
      ["Lemon", 1, "pieces"],
    ],
  },
  {
    title: "Blueberry pancakes",
    servings: 2,
    steps: [
      "Whisk flour, milk and eggs into a batter and rest it 10 min.",
      "Fry small pancakes in butter, 2 min per side.",
      "Serve with the blueberries.",
    ],
    ingredients: [
      ["Flour", 150, "g"],
      ["Milk", 250, "ml"],
      ["Eggs", 2, "pieces"],
      ["Butter", 20, "g"],
      ["Blueberries", 125, "g"],
    ],
  },
  {
    title: "Pizza Margherita",
    servings: 2,
    steps: [
      "Knead flour, yeast, water and salt; rise for 1 hour.",
      "Roll out, spread passata, add mozzarella.",
      "Bake at 250 °C for 10 min.",
    ],
    ingredients: [
      ["Flour", 300, "g"],
      ["Passata", 150, "g"],
      ["Mozzarella", 125, "g"],
      ["Yeast", 7, "g"],
      ["Olive oil", 10, "ml"],
    ],
  },
];

export const DEMO_SHOPPING: readonly DemoIngredient[] = [
  ["Lemon", 1, "pieces"],
  ["Blueberries", 125, "g"],
  ["Mozzarella", 125, "g"],
];

/** Planned meals: [days from today, slot, recipe title]. */
export const DEMO_PLAN: readonly [number, "breakfast" | "lunch" | "dinner", string][] = [
  [0, "breakfast", "Overnight oats"],
  [0, "dinner", "Chicken curry with rice"],
  [1, "lunch", "Spinach omelette"],
  [1, "dinner", "Salmon with rice and peas"],
  [2, "dinner", "Red lentil soup"],
  [3, "dinner", "Spaghetti with tomato sauce"],
  [4, "dinner", "Pizza Margherita"],
];

/** Meals cooked lately: [days ago, recipe title, kcal per portion, protein g]. */
export const DEMO_COOKED: readonly [number, string, number, number][] = [
  [1, "Red lentil soup", 420, 24],
  [2, "Spaghetti with tomato sauce", 610, 19],
  [3, "Chicken curry with rice", 720, 46],
  [5, "Spinach omelette", 380, 29],
  [6, "Red lentil soup", 420, 24],
  [9, "Overnight oats", 450, 22],
];

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/**
 * Workout days of the last eight weeks, oldest first: three a week (Mon, Wed, Fri), with one week skipped and one
 * extra Saturday, so the streak and heatmap look lived-in. Only days before today.
 */
export function workoutDays(today: Date): Date[] {
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  const out: Date[] = [];
  for (let w = 8; w >= 0; w--) {
    if (w === 5) continue;
    for (const d of w === 2 ? [0, 2, 4, 5] : [0, 2, 4]) {
      const day = addDays(monday, -w * 7 + d);
      if (day < addDays(today, 0))
        out.push(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 18, 30));
    }
  }
  return out;
}

/** The weight for a set: starts at 85% of the plan's weight and climbs to 105% (a record at the end). */
export function progressWeight(base: number, k: number): number {
  return Math.round(base * (0.85 + 0.2 * k) * 2) / 2;
}

/** The top of a rep range ("8-10" -> 10, "45 s" -> null). */
export function topReps(reps: string | null): number | null {
  const m = reps?.match(/(\d+)\s*(?:-\s*(\d+))?\s*$/);
  return m ? Number(m[2] ?? m[1]) : null;
}

/** Body weight, one a week, slowly going down. */
export function weightTrend(today: Date): { date: string; weight_kg: number }[] {
  return Array.from({ length: 8 }, (_, i) => ({
    date: dayKey(addDays(today, -(7 - i) * 7)),
    weight_kg: Math.round((80.4 - i * 0.35) * 10) / 10,
  }));
}
