import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, Loading, QueryError } from "@/components/states";
import { cn } from "@/lib/utils";
import { itemsQuery, settingsQuery } from "@/features/pantry/data";
import { expiryState } from "@/features/pantry/items";
import { lineStatus, type Need } from "./can-cook";
import { CookScreen } from "./CookScreen";
import { activeMeals, canUndo, todayTotals } from "./cooked";
import {
  cook,
  cookedQuery,
  nutritionQuery,
  recipesQuery,
  useInvalidateCook,
  type Recipe,
} from "./data";
import { approxLabel, formatAmounts, recipeNutrition, toNutritionRows } from "./nutrition";
import { RecipeCard } from "./RecipeCard";
import { RecipeForm } from "./RecipeForm";
import { RecipesEmpty } from "./RecipesEmpty";
import { useOpenAiSettings } from "./open-settings";
import {
  emptyDraft,
  groupByRecipe,
  searchRecipes,
  steps as stepList,
  toDrafts,
  type RecipeDraft,
} from "./recipes";
import {
  estimateMinutes,
  FILTERS,
  filterRecipes,
  stockOf,
  type RecipeFilter,
} from "./recipe-filter";
import { photoOf } from "./photo";
import { useMyId } from "@/lib/me";

type Screen =
  | { name: "list" }
  | { name: "cook"; id: string }
  | { name: "edit"; recipe?: Recipe; draft: RecipeDraft };

/** All recipes in one place: filter by what the pantry has, cook, edit. */
export function RecipesTab() {
  const book = useQuery(recipesQuery);
  const items = useQuery(itemsQuery);
  const nutrition = useQuery(nutritionQuery);
  const logs = useQuery(cookedQuery);
  const settings = useQuery(settingsQuery);
  const openSettings = useOpenAiSettings();
  const invalidate = useInvalidateCook();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RecipeFilter>("all");
  const [screen, setScreen] = useState<Screen>({ name: "list" });
  const [now, setNow] = useState(() => new Date());
  const me = useMyId();

  // Keeps "Undo" honest: it disappears on its own when the time is up.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const grouped = useMemo(() => groupByRecipe(book.data?.ingredients ?? []), [book.data]);
  const names = useMemo(
    () => new Map([...grouped].map(([id, list]) => [id, list.map((i) => i.name)])),
    [grouped],
  );
  const needs = useMemo(
    () => new Map<string, Need[]>([...grouped].map(([id, list]) => [id, toDrafts(list)])),
    [grouped],
  );
  const rows = useMemo(() => toNutritionRows(nutrition.data ?? []), [nutrition.data]);

  if (book.isLoading || items.isLoading || nutrition.isLoading || logs.isLoading)
    return <Loading rows={3} />;
  if (
    book.isError ||
    items.isError ||
    nutrition.isError ||
    logs.isError ||
    !book.data ||
    !items.data
  ) {
    return (
      <QueryError
        onRetry={() => {
          void book.refetch();
          void items.refetch();
          void nutrition.refetch();
          void logs.refetch();
        }}
      />
    );
  }
  const pantryItems = items.data;
  const close = () => setScreen({ name: "list" });

  async function undo(id: string) {
    try {
      await cook.undoCook(id);
      await invalidate();
      toast.success("Put back in your pantry");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not undo");
    }
  }

  if (screen.name === "edit") {
    return (
      <RecipeForm
        initial={screen.draft}
        recipeId={screen.recipe?.id}
        items={pantryItems}
        onSaved={close}
        onCancel={close}
      />
    );
  }

  if (screen.name === "cook") {
    const recipe = book.data.recipes.find((r) => r.id === screen.id);
    if (!recipe) return <Empty>That recipe is gone.</Empty>;
    return (
      <CookScreen
        recipe={recipe}
        needs={needs.get(recipe.id) ?? []}
        items={pantryItems}
        nutrition={rows}
        onCancel={close}
        onCooked={(id, title) => {
          close();
          toast.success(`Cooked ${title}`, {
            duration: 15_000,
            action: { label: "Undo", onClick: () => void undo(id) },
          });
        }}
      />
    );
  }

  function edit(recipe: Recipe) {
    setScreen({
      name: "edit",
      recipe,
      draft: {
        title: recipe.title,
        servings: recipe.servings,
        steps: recipe.steps,
        source: recipe.source === "ai" ? "ai" : "manual",
        ingredients: toDrafts(grouped.get(recipe.id) ?? []),
      },
    });
  }

  async function remove(recipe: Recipe) {
    if (!window.confirm(`Delete "${recipe.title}"?`)) return;
    try {
      await cook.deleteRecipe(recipe.id);
      await invalidate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete");
    }
  }

  const entries = searchRecipes(book.data.recipes, names, query).map((recipe) => ({
    recipe,
    lines: (needs.get(recipe.id) ?? []).map((n) => lineStatus(n, pantryItems)),
    minutes: estimateMinutes(stepList(recipe.steps)),
  }));
  const shown = filterRecipes(entries, filter);
  const meals = activeMeals(logs.data ?? []);
  // what you ate today: your own meals only, not the rest of the household
  const today = todayTotals(
    (logs.data ?? []).filter((l) => !me || l.user_id === me),
    now,
  );

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search recipes"
            placeholder="Search recipes"
            className="h-11 pl-9 text-base sm:text-sm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Button
          className="h-11 shrink-0"
          onClick={() => setScreen({ name: "edit", draft: emptyDraft() })}
        >
          <Plus className="mr-1 h-4 w-4" /> New
        </Button>
      </div>

      <div
        role="radiogroup"
        aria-label="Show"
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
      >
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cn(
              "h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              filter === f.id
                ? "border-transparent bg-primary text-primary-foreground"
                : "border-input bg-card text-muted-foreground",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {!book.data.recipes.length ? (
        <RecipesEmpty
          onAdd={() => setScreen({ name: "edit", draft: emptyDraft() })}
          onOpenSettings={openSettings}
          aiChat={settings.data?.aiChat ?? false}
        />
      ) : !shown.length ? (
        <Empty>{filter === "now" ? "Nothing you can cook right now." : "Nothing found."}</Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(({ recipe: r, lines, minutes }, index) => {
            const list = needs.get(r.id) ?? [];
            const missing = lines.filter((l) => l.state !== "ok");
            const expiring = lines.some((l) =>
              l.items.some((i) => expiryState(i.expires_on, now) === "soon"),
            );
            return (
              <li key={r.id}>
                <RecipeCard
                  title={r.title}
                  index={index}
                  photo={photoOf(r)}
                  servings={r.servings}
                  facts={recipeNutrition(list, rows, r.servings)}
                  lines={lines}
                  missing={missing}
                  steps={stepList(r.steps)}
                  minutes={minutes || null}
                  stock={stockOf(lines)}
                  expiring={expiring}
                  actions={
                    <>
                      {lines.length > 0 && missing.length === 0 && (
                        <Button
                          className="h-11"
                          onClick={() => setScreen({ name: "cook", id: r.id })}
                        >
                          Cook this
                        </Button>
                      )}
                      <Button variant="outline" className="h-11" onClick={() => edit(r)}>
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        className="h-11 text-destructive"
                        onClick={() => void remove(r)}
                      >
                        Delete
                      </Button>
                    </>
                  }
                />
              </li>
            );
          })}
        </ul>
      )}

      {meals.length > 0 && (
        <section className="space-y-2 pt-2">
          <h2 className="eyebrow px-1">Cooked recently</h2>
          {today.meals > 0 && (
            <p className="tile p-4 text-sm">
              Today: {formatAmounts(today)} ({approxLabel(today.missing)})
            </p>
          )}
          <ul className="space-y-2">
            {meals.slice(0, 8).map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 tile p-4 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{m.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(m.cooked_at).toLocaleString([], {
                      weekday: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    · {m.servings} {m.servings === 1 ? "serving" : "servings"}
                  </span>
                </span>
                {canUndo(m, now) && (
                  <Button
                    variant="outline"
                    className="h-11 shrink-0"
                    onClick={() => void undo(m.id)}
                  >
                    Undo
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
