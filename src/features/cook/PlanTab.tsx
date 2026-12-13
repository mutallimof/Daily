import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, ChefHat, Check, Plus, ShoppingCart, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, Loading, QueryError } from "@/components/states";
import { itemsQuery } from "@/features/pantry/data";
import { cn } from "@/lib/utils";
import type { Need } from "./can-cook";
import { CookScreen } from "./CookScreen";
import { dayTotals } from "./cooked";
import {
  cook,
  cookedQuery,
  mealPlan,
  mealPlanQuery,
  nutritionQuery,
  recipesQuery,
  shopping,
  shoppingQuery,
  useInvalidateCook,
  type MealInput,
} from "./data";
import { sameIngredient } from "./names";
import { recipeNutrition, toNutritionRows } from "./nutrition";
import { RecipePhoto } from "./RecipePhoto";
import { photoOf } from "./photo";
import { ProgressRing } from "@/components/ProgressRing";
import { groupByRecipe, scaleIngredients, toDrafts } from "./recipes";
import {
  plannedToBuy,
  DEFAULT_GOAL_KCAL,
  SLOTS,
  SLOT_LABEL,
  addDays,
  dayKeyOf,
  foodDays,
  isSlot,
  pantryEnergy,
  plannedDay,
  planWeek,
  takenKey,
  type PlanRecipe,
  type Slot,
  type WeekPlan,
} from "./week-plan";

const LOCALE = "en-GB";
const GOAL_KEY = "lifeplan.kcalGoal";
const TINT: Record<Slot, string> = {
  breakfast: "bg-soft-butter",
  lunch: "bg-soft-sage",
  dinner: "bg-soft-blush",
};
const kcalText = (n: number) => `${Math.round(n).toLocaleString(LOCALE)} kcal`;

function readGoal(): number {
  try {
    const n = Number(localStorage.getItem(GOAL_KEY));
    return n >= 800 && n <= 6000 ? n : DEFAULT_GOAL_KCAL;
  } catch {
    return DEFAULT_GOAL_KCAL;
  }
}

/** A small number stepper (people, days). */
function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-1 rounded-full bg-secondary p-1">
        <button
          type="button"
          aria-label={`Fewer ${label.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
          className="press h-9 w-9 rounded-full text-lg font-semibold disabled:opacity-35"
        >
          −
        </button>
        <span className="w-8 text-center font-semibold tabular-nums" aria-live="polite">
          {value}
        </span>
        <button
          type="button"
          aria-label={`More ${label.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
          className="press h-9 w-9 rounded-full text-lg font-semibold disabled:opacity-35"
        >
          +
        </button>
      </div>
    </div>
  );
}

/**
 * The meal calendar and the week planner: pick a day, see or choose breakfast, lunch and dinner, and let the app plan
 * the next days from the recipes you have and the food in your pantry. Energy comes from the nutrition table.
 */
export function PlanTab() {
  const book = useQuery(recipesQuery);
  const items = useQuery(itemsQuery);
  const nutrition = useQuery(nutritionQuery);
  const logs = useQuery(cookedQuery);
  const plan = useQuery(mealPlanQuery);
  const list = useQuery(shoppingQuery);
  const invalidate = useInvalidateCook();

  const [today] = useState(() => new Date());
  const [selected, setSelected] = useState(() => dayKeyOf(new Date()));
  const [days, setDays] = useState(5);
  const [people, setPeople] = useState(2);
  const [slots, setSlots] = useState<Slot[]>(["dinner"]);
  const [goal] = useState(readGoal);
  const [draft, setDraft] = useState<WeekPlan | null>(null);
  const [picker, setPicker] = useState<{ day: string; slot: Slot } | null>(null);
  const [cooking, setCooking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => toNutritionRows(nutrition.data ?? []), [nutrition.data]);
  const needs = useMemo(
    () =>
      new Map<string, Need[]>(
        [...groupByRecipe(book.data?.ingredients ?? [])].map(([id, l]) => [id, toDrafts(l)]),
      ),
    [book.data],
  );
  const recipes = useMemo<PlanRecipe[]>(
    () =>
      (book.data?.recipes ?? []).map((r) => ({
        id: r.id,
        title: r.title,
        servings: r.servings,
        needs: needs.get(r.id) ?? [],
      })),
    [book.data, needs],
  );
  const energy = useMemo(() => pantryEnergy(items.data ?? [], rows), [items.data, rows]);

  if (book.isLoading || items.isLoading || nutrition.isLoading || logs.isLoading || plan.isLoading)
    return <Loading rows={3} />;
  if (
    book.isError ||
    items.isError ||
    nutrition.isError ||
    logs.isError ||
    plan.isError ||
    !book.data ||
    !items.data ||
    !logs.data ||
    !plan.data
  ) {
    return (
      <QueryError
        onRetry={() => {
          void book.refetch();
          void items.refetch();
          void nutrition.refetch();
          void logs.refetch();
          void plan.refetch();
        }}
      />
    );
  }

  const planned = plan.data.flatMap((m) => (isSlot(m.slot) ? [{ ...m, slot: m.slot }] : []));
  const strip = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const need = days * people * goal;

  function reply(e: unknown, fallback: string) {
    toast.error(e instanceof Error ? e.message : fallback);
  }

  function makeDraft() {
    const taken = new Set(planned.map((m) => takenKey(m.day, m.slot)));
    const result = planWeek({
      recipes,
      items: items.data ?? [],
      nutrition: rows,
      start: today,
      days,
      people,
      slots,
      today,
      taken,
    });
    if (!result.meals.length)
      toast.message(
        recipes.length
          ? "Nothing new to plan: those days are already full."
          : "Add a few recipes first, then I can plan with them.",
      );
    setDraft(result.meals.length ? result : null);
  }

  async function saveDraft() {
    if (!draft) return;
    setBusy(true);
    try {
      await mealPlan.save(
        draft.meals.map((m) => ({
          day: m.day,
          slot: m.slot,
          recipe_id: m.recipeId,
          title: m.title,
          people: m.people,
          kcal: m.kcal,
          protein_g: m.protein_g,
        })),
      );
      await invalidate();
      toast.success(`Planned ${draft.meals.length} ${draft.meals.length === 1 ? "meal" : "meals"}`);
      setDraft(null);
    } catch (e) {
      reply(e, "Could not save the plan");
    } finally {
      setBusy(false);
    }
  }

  /** One tap: what the meals of the next 7 days still need, minus what is already on the list. */
  async function shopWeek() {
    const from = dayKeyOf(today);
    const to = dayKeyOf(addDays(today, 6));
    const need = plannedToBuy(planned, recipes, items.data ?? [], from, to);
    const onList = (list.data ?? []).filter((e) => !e.done);
    const fresh = need.filter((t) => !onList.some((e) => sameIngredient(e.name, t.name)));
    if (!planned.some((m) => m.day >= from && m.day <= to)) {
      toast.message("Nothing planned for the next 7 days yet.");
      return;
    }
    if (!fresh.length) {
      toast.success(
        need.length ? "Everything is already on your list." : "Your pantry covers the whole week.",
      );
      return;
    }
    try {
      await shopping.add(fresh);
      await invalidate();
      toast.success(
        `Added ${fresh.length} ${fresh.length === 1 ? "item" : "items"} for this week's meals`,
      );
    } catch (e) {
      reply(e, "Could not add to the list");
    }
  }

  async function addToList() {
    if (!draft) return;
    const onList = (list.data ?? []).filter((e) => !e.done);
    const fresh = draft.toBuy.filter((t) => !onList.some((e) => sameIngredient(e.name, t.name)));
    if (!fresh.length) {
      toast.message("Everything is already on your list.");
      return;
    }
    try {
      await shopping.add(fresh);
      await invalidate();
      toast.success(`Added ${fresh.length} to the shopping list`);
    } catch (e) {
      reply(e, "Could not add to the list");
    }
  }

  async function choose(recipeId: string) {
    if (!picker) return;
    const recipe = recipes.find((r) => r.id === recipeId);
    if (!recipe) return;
    const facts = recipeNutrition(
      scaleIngredients(recipe.needs, people / recipe.servings),
      rows,
      people,
    );
    const known = facts.missing.length < recipe.needs.length;
    const meal: MealInput = {
      day: picker.day,
      slot: picker.slot,
      recipe_id: recipe.id,
      title: recipe.title,
      people,
      kcal: known ? Math.round(facts.perServing.kcal) : null,
      protein_g: known ? Math.round(facts.perServing.protein_g * 10) / 10 : null,
    };
    setPicker(null);
    try {
      await mealPlan.save([meal]);
      await invalidate();
    } catch (e) {
      reply(e, "Could not save the meal");
    }
  }

  async function removeMeal(id: string) {
    try {
      await mealPlan.remove(id);
      await invalidate();
    } catch (e) {
      reply(e, "Could not remove the meal");
    }
  }

  if (cooking) {
    const recipe = book.data.recipes.find((r) => r.id === cooking);
    if (!recipe) return <Empty>That recipe is gone.</Empty>;
    return (
      <CookScreen
        recipe={recipe}
        needs={needs.get(recipe.id) ?? []}
        items={items.data}
        nutrition={rows}
        onCancel={() => setCooking(null)}
        onCooked={(id, title) => {
          setCooking(null);
          toast.success(`Cooked ${title}`, {
            duration: 15_000,
            action: {
              label: "Undo",
              onClick: () =>
                void cook
                  .undoCook(id)
                  .then(invalidate)
                  .then(() => toast.success("Put back in your pantry"))
                  .catch((e: unknown) => reply(e, "Could not undo")),
            },
          });
        }}
      />
    );
  }

  const sel = planned.filter((m) => m.day === selected);
  const selDate = strip.find((d) => dayKeyOf(d) === selected) ?? today;
  const day = plannedDay(sel, selected);
  const eaten = dayTotals(logs.data, selDate);
  const pct = Math.min(100, Math.round((day.kcal / goal) * 100));
  const eatenOn = (recipeId: string | null) =>
    !!recipeId &&
    logs.data.some(
      (l) =>
        !l.undone_at && l.recipe_id === recipeId && dayKeyOf(new Date(l.cooked_at)) === selected,
    );

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="eyebrow">Week plan</p>
          <h2 className="font-heading text-3xl leading-none">This week</h2>
        </div>
        <Button
          variant="outline"
          className="h-10 shrink-0 rounded-full"
          onClick={() => void shopWeek()}
        >
          <ShoppingCart className="mr-1.5 h-4 w-4" aria-hidden="true" /> Shop the week
        </Button>
      </div>

      <div role="tablist" aria-label="Day" className="grid grid-cols-7 gap-1.5">
        {strip.map((d) => {
          const key = dayKeyOf(d);
          const on = key === selected;
          const p = plannedDay(planned, key);
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={on}
              aria-label={`${d.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" })}${p.meals ? `, ${p.meals} planned` : ""}`}
              onClick={() => setSelected(key)}
              className={cn(
                "press flex min-h-[4.25rem] flex-col items-center justify-center gap-0.5 rounded-2xl border text-center transition-colors duration-200",
                on
                  ? "border-foreground bg-foreground text-background"
                  : "bg-card hover:bg-secondary",
              )}
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider opacity-70">
                {d.toLocaleDateString(LOCALE, { weekday: "short" })}
              </span>
              <span className="text-xl font-semibold leading-none tabular-nums">{d.getDate()}</span>
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  p.meals ? (on ? "bg-background" : "bg-primary") : "bg-transparent",
                )}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>

      <section
        data-pet-perch
        className="tile flex items-center gap-4 p-4"
        aria-label="Energy of the day"
      >
        <ProgressRing value={pct} label="Planned energy of the day">
          {pct}%
        </ProgressRing>
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="whitespace-nowrap text-3xl font-semibold leading-none tabular-nums tracking-tight">
            {Math.round(day.kcal).toLocaleString(LOCALE)}
            <span className="ml-1 text-base font-medium text-muted-foreground">kcal</span>
          </p>
          <p className="text-xs text-muted-foreground">
            of about {kcalText(goal)} · {Math.round(day.protein_g)} g protein
          </p>
          <p className="text-xs text-muted-foreground">
            {eaten.meals > 0 ? `Eaten so far: ${kcalText(eaten.kcal)}.` : "Nothing logged yet."} Per
            person, approximate.
          </p>
        </div>
      </section>

      <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SLOTS.map((slot, slotIndex) => {
          const meal = sel.find((m) => m.slot === slot);
          const done = eatenOn(meal?.recipe_id ?? null);
          return (
            <li
              key={`${selected}-${slot}`}
              className={cn(
                "lift animate-rise w-[86%] shrink-0 snap-center rounded-3xl p-4",
                meal ? TINT[slot] : "border border-dashed border-input",
              )}
              style={{ animationDelay: `${slotIndex * 70}ms` }}
            >
              <div className="flex items-start justify-between gap-3">
                {meal && (
                  <RecipePhoto
                    title={meal.title}
                    photo={(() => {
                      const r = book.data.recipes.find((x) => x.id === meal.recipe_id);
                      return r ? photoOf(r) : null;
                    })()}
                    className="-my-1 h-16 w-24 shrink-0 rounded-2xl text-4xl"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="eyebrow">{SLOT_LABEL[slot]}</p>
                  {meal ? (
                    <>
                      <p className="text-base font-medium leading-snug">{meal.title}</p>
                      <p className="text-xs text-foreground/70">
                        {meal.kcal != null
                          ? `${kcalText(meal.kcal)} · ${Math.round(meal.protein_g ?? 0)} g protein`
                          : "No nutrition data"}{" "}
                        · {meal.people} {meal.people === 1 ? "person" : "people"}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Nothing planned</p>
                  )}
                </div>
                {meal ? (
                  <button
                    type="button"
                    aria-label={`Remove ${meal.title}`}
                    onClick={() => void removeMeal(meal.id)}
                    className="press -mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-foreground/60 hover:bg-background/50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 shrink-0 rounded-full"
                    onClick={() => setPicker({ day: selected, slot })}
                  >
                    <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Add
                  </Button>
                )}
              </div>
              {meal?.recipe_id && (
                <div className="mt-3 flex items-center gap-2">
                  {done ? (
                    <span className="flex items-center gap-1 text-sm font-medium">
                      <Check className="h-4 w-4" aria-hidden="true" /> Eaten
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      className="h-9 rounded-full"
                      onClick={() => setCooking(meal.recipe_id)}
                    >
                      <ChefHat className="mr-1 h-4 w-4" aria-hidden="true" /> Cook and log
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 rounded-full"
                    onClick={() => setPicker({ day: selected, slot })}
                  >
                    Change
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <section className="tile space-y-4 p-4" aria-label="Plan ahead">
        <div className="space-y-1">
          <p className="eyebrow">Plan ahead</p>
          <p className="font-heading text-2xl leading-tight">Meals from what you have.</p>
        </div>
        <Stepper label="Days" value={days} min={1} max={7} onChange={setDays} />
        <Stepper label="People" value={people} min={1} max={6} onChange={setPeople} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Meals to plan">
          {SLOTS.map((s) => {
            const on = slots.includes(s);
            return (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  setSlots((cur) =>
                    on
                      ? cur.length > 1
                        ? cur.filter((x) => x !== s)
                        : cur
                      : SLOTS.filter((x) => cur.includes(x) || x === s),
                  )
                }
                className={cn(
                  "press h-10 rounded-full border px-4 text-sm font-medium transition-colors duration-200",
                  on
                    ? "border-foreground bg-foreground text-background"
                    : "bg-card hover:bg-secondary",
                )}
              >
                {SLOT_LABEL[s]}
              </button>
            );
          })}
        </div>
        <Button
          size="lg"
          className="w-full rounded-full"
          onClick={makeDraft}
          disabled={!recipes.length}
        >
          <Wand2 className="mr-2 h-5 w-5" aria-hidden="true" /> Plan my{" "}
          {days === 1 ? "day" : `${days} days`}
        </Button>
        {!recipes.length && (
          <p className="text-sm text-muted-foreground">
            You have no recipes yet. Add some in the Recipes tab and the planner will use them.
          </p>
        )}

        {draft && (
          <div className="space-y-3 rounded-2xl bg-secondary p-3" aria-label="Plan preview">
            <p className="text-sm">
              <b>
                {draft.meals.length} {draft.meals.length === 1 ? "meal" : "meals"}
              </b>
              , {Math.round(draft.coverage * 100)}% of the ingredients are in your pantry
              {draft.toBuy.length > 0
                ? `, ${draft.toBuy.length} ${draft.toBuy.length === 1 ? "item" : "items"} to buy.`
                : "."}
            </p>
            <ul className="space-y-1 text-sm">
              {draft.meals.map((m) => (
                <li key={takenKey(m.day, m.slot)} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">
                    <span className="text-muted-foreground">
                      {new Date(`${m.day}T12:00:00`).toLocaleDateString(LOCALE, {
                        weekday: "short",
                      })}{" "}
                      · {SLOT_LABEL[m.slot]}
                    </span>{" "}
                    {m.title}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {m.kcal != null ? kcalText(m.kcal) : ""}
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button
                className="h-11 rounded-full"
                disabled={busy}
                onClick={() => void saveDraft()}
              >
                <CalendarPlus className="mr-1 h-4 w-4" aria-hidden="true" /> Save plan
              </Button>
              {draft.toBuy.length > 0 && (
                <Button
                  variant="outline"
                  className="h-11 rounded-full"
                  onClick={() => void addToList()}
                >
                  Add to shopping list
                </Button>
              )}
              <Button variant="ghost" className="h-11 rounded-full" onClick={() => setDraft(null)}>
                Discard
              </Button>
            </div>
          </div>
        )}
      </section>

      <section className="tile space-y-2 p-4" aria-label="Food at home">
        <p className="eyebrow">Food at home</p>
        <p className="whitespace-nowrap text-2xl font-semibold leading-none tabular-nums tracking-tight">
          {Math.round(energy.kcal).toLocaleString(LOCALE)}
          <span className="ml-1 text-sm font-medium text-muted-foreground">kcal</span>
        </p>
        <div className="h-2 overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-soft-sage transition-[width] duration-500 ease-out-soft"
            style={{
              width: `${need > 0 ? Math.min(100, Math.round((energy.kcal / need) * 100)) : 0}%`,
            }}
          />
        </div>
        <p className="text-sm text-muted-foreground">
          That is about {foodDays(energy.kcal, people, goal)} days of food for {people}{" "}
          {people === 1 ? "person" : "people"}. {days} {days === 1 ? "day" : "days"} need roughly{" "}
          {kcalText(need)}.
          {energy.unknown > 0
            ? ` ${energy.unknown} ${energy.unknown === 1 ? "item has" : "items have"} no nutrition data and ${energy.unknown === 1 ? "is" : "are"} left out.`
            : ""}{" "}
          Rough numbers, not medical advice.
        </p>
      </section>

      <Dialog open={!!picker} onOpenChange={(o) => !o && setPicker(null)}>
        <DialogContent className="max-h-[80dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{picker ? SLOT_LABEL[picker.slot] : ""}</DialogTitle>
            <DialogDescription>Choose a recipe from your book.</DialogDescription>
          </DialogHeader>
          {recipes.length ? (
            <ul className="space-y-2">
              {recipes.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => void choose(r.id)}
                    className="press lift flex w-full items-center justify-between gap-3 rounded-2xl border bg-card p-3 text-left"
                  >
                    <span className="min-w-0 truncate font-medium">{r.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {r.servings} servings
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No recipes yet.</Empty>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
