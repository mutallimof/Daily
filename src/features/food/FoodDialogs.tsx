import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { feedback } from "@/lib/feedback";
import { cn } from "@/lib/utils";
import { Choice } from "@/features/pantry/ui";
import { BarcodeScanner } from "@/features/pantry/BarcodeScanner";
import type { ScannedProduct } from "@/features/pantry/barcode";
import { ingredientKey } from "@/features/cook/names";
import { cook } from "@/features/cook/data";
import { UNDO_MINUTES } from "@/features/cook/cooked";
import { approxLabel, scaleAmounts, type Amounts } from "@/features/cook/nutrition";
import { food, useInvalidateFood, type FoodInput } from "./data";
import {
  FOOD_SLOT_LABEL,
  FOOD_SLOTS,
  SOURCE_LABEL,
  eatenAtFor,
  macrosFor,
  parseAmount,
  parseTargets,
  parseTypedMeal,
  scannedAmounts,
  slotAt,
  suggestTargets,
  targetsOf,
  whole,
  type Entry,
  type FoodSlot,
  type TargetProfile,
} from "./log";

export type AddMode = "recipe" | "restaurant" | "barcode";
/** What "Ate it" passes on when a planned meal has no numbers: the person types them. */
export type Prefill = {
  title?: string;
  slot?: FoodSlot;
  planId?: string | null;
  recipeId?: string | null;
};
type Facts = Map<string, { title: string; perServing: Amounts; missing: number }>;

const field = "h-11 text-base sm:text-sm";
const SLOT_OPTIONS = FOOD_SLOTS.map((s) => ({ value: s, label: FOOD_SLOT_LABEL[s] }));

function amountsLine(a: {
  kcal: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
}) {
  const parts = [`${whole(a.kcal)} kcal`];
  if (a.protein_g !== null) parts.push(`${whole(a.protein_g)} g protein`);
  if (a.carbs_g !== null) parts.push(`${whole(a.carbs_g)} g carbs`);
  if (a.fat_g !== null) parts.push(`${whole(a.fat_g)} g fat`);
  return parts.join(" · ");
}

function useSave(onClose: () => void) {
  const invalidate = useInvalidateFood();
  const [busy, setBusy] = useState(false);
  async function save(input: FoodInput) {
    setBusy(true);
    try {
      await food.add(input);
      await invalidate();
      feedback("done");
      toast.success(`${input.title.trim()} logged`);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not log it");
      setBusy(false);
    }
  }
  return { busy, save };
}

/** Adds food to the log for `day`: a portion of a recipe, a restaurant meal typed in, or a scanned product. */
export function AddFoodDialog({
  mode: start,
  prefill,
  day,
  facts,
  onClose,
}: {
  mode: AddMode;
  prefill?: Prefill | undefined;
  day: Date;
  facts: Facts;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<AddMode>(start);
  const [scanned, setScanned] = useState<ScannedProduct | null>(null);
  const [slot, setSlot] = useState<FoodSlot>(prefill?.slot ?? slotAt(new Date()));
  const { busy, save } = useSave(onClose);
  const at = () => eatenAtFor(day, new Date()).toISOString();

  // The scanner is a dialog of its own; once it finds a product, this dialog shows the grams form.
  if (mode === "barcode" && !scanned)
    return (
      <BarcodeScanner
        onFound={(p) => {
          setScanned(p);
          // without nutrition from Open Food Facts the person types the numbers
          if (!p.per100) setMode("restaurant");
        }}
        onClose={onClose}
      />
    );

  const title =
    mode === "recipe"
      ? "From a recipe"
      : mode === "barcode"
        ? "Scanned product"
        : scanned
          ? "Type the numbers"
          : "Restaurant or takeout";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {mode === "recipe"
              ? "A portion of one of your recipes. Your pantry is not changed."
              : mode === "barcode"
                ? "Numbers from Open Food Facts, per 100 g. Say how much you ate."
                : scanned
                  ? "Open Food Facts has no nutrition for this one. Check the label and type it."
                  : "Just the name and the energy. Protein, carbs and fat if you know them."}
          </DialogDescription>
        </DialogHeader>
        <Choice
          label="Meal"
          value={slot}
          onChange={(v) => setSlot(v as FoodSlot)}
          options={SLOT_OPTIONS}
        />
        {mode === "recipe" && (
          <RecipeForm
            facts={facts}
            busy={busy}
            onSave={(id, portions, amounts) =>
              void save({
                slot,
                source: "recipe",
                title: facts.get(id)?.title ?? "Recipe",
                eaten_at: at(),
                ...amounts,
                recipe_id: id,
                portions,
              })
            }
          />
        )}
        {mode === "barcode" && scanned?.per100 && (
          <ScannedForm
            product={scanned}
            busy={busy}
            onSave={(grams) =>
              void save({
                ...scannedAmounts(scanned.per100!, grams),
                slot,
                source: "barcode",
                title: scanned.name,
                eaten_at: at(),
                barcode: scanned.code,
                grams,
              })
            }
          />
        )}
        {mode === "restaurant" && (
          <TypedForm
            initialTitle={scanned?.name ?? prefill?.title ?? ""}
            busy={busy}
            onSave={(meal) =>
              void save({
                slot,
                source: scanned ? "barcode" : prefill?.planId ? "plan" : "restaurant",
                eaten_at: at(),
                ...meal,
                barcode: scanned?.code ?? null,
                plan_id: prefill?.planId ?? null,
                recipe_id: prefill?.recipeId ?? null,
              })
            }
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function RecipeForm({
  facts,
  busy,
  onSave,
}: {
  facts: Facts;
  busy: boolean;
  onSave: (id: string, portions: number, amounts: Amounts) => void;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [portions, setPortions] = useState("1");
  const list = useMemo(() => {
    const q = ingredientKey(query);
    return [...facts.entries()]
      .filter(([, f]) => !q || ingredientKey(f.title).includes(q))
      .sort((a, b) => a[1].title.localeCompare(b[1].title));
  }, [facts, query]);
  const p = parseAmount(portions, 0.1, 50);
  const chosen = picked ? facts.get(picked) : undefined;
  const amounts = chosen && typeof p === "number" ? scaleAmounts(chosen.perServing, p) : null;

  if (!facts.size)
    return (
      <p className="rounded-2xl border border-dashed border-input p-6 text-center text-sm text-muted-foreground">
        No recipes yet. Add one in Recipes, or use Restaurant to type a meal.
      </p>
    );

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          aria-label="Search recipes"
          placeholder="Search recipes"
          className={cn(field, "pl-9")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <ul className="max-h-56 space-y-1.5 overflow-y-auto" aria-label="Recipes">
        {list.map(([id, f]) => (
          <li key={id}>
            <button
              type="button"
              aria-pressed={picked === id}
              onClick={() => setPicked(id)}
              className={cn(
                "flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm",
                picked === id ? "border-primary bg-primary-soft" : "border-input bg-card",
              )}
            >
              <span className="min-w-0 truncate font-medium">{f.title}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {f.perServing.kcal > 0 ? `${whole(f.perServing.kcal)} kcal / portion` : "no data"}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <label className="flex items-center justify-between gap-3 text-sm font-medium">
        Portions
        <Input
          aria-label="Portions"
          type="number"
          min={0.1}
          step="any"
          inputMode="decimal"
          className={cn(field, "w-24 text-center")}
          value={portions}
          onChange={(e) => setPortions(e.target.value)}
        />
      </label>
      {amounts && chosen && (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {amountsLine(amounts)} ({approxLabel(chosen.missing)})
        </p>
      )}
      {p === "bad" && <p className="text-sm text-destructive">Portions must be 0.1 to 50</p>}
      <Button
        className="h-12 w-full"
        disabled={busy || !picked || !amounts}
        onClick={() => picked && amounts && typeof p === "number" && onSave(picked, p, amounts)}
      >
        Log it
      </Button>
    </div>
  );
}

function ScannedForm({
  product,
  busy,
  onSave,
}: {
  product: ScannedProduct;
  busy: boolean;
  onSave: (grams: number) => void;
}) {
  // a small pack is usually eaten whole; otherwise start at 100 g
  const pack =
    (product.unit === "g" || product.unit === "ml") && product.quantity <= 500
      ? product.quantity
      : 100;
  const [grams, setGrams] = useState(String(pack));
  const g = parseAmount(grams, 1, 5000);
  const amounts =
    typeof g === "number" && product.per100 ? scannedAmounts(product.per100, g) : null;
  return (
    <div className="space-y-3">
      <p className="font-medium">{product.name}</p>
      <label className="flex items-center justify-between gap-3 text-sm font-medium">
        How much (g or ml)
        <Input
          aria-label="Grams eaten"
          type="number"
          min={1}
          step="any"
          inputMode="decimal"
          className={cn(field, "w-28 text-center")}
          value={grams}
          onChange={(e) => setGrams(e.target.value)}
        />
      </label>
      {amounts ? (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {amountsLine(amounts)}
        </p>
      ) : (
        <p className="text-sm text-destructive">Amount must be 1 to 5,000</p>
      )}
      <Button
        className="h-12 w-full"
        disabled={busy || !amounts}
        onClick={() => typeof g === "number" && onSave(g)}
      >
        Log it
      </Button>
    </div>
  );
}

function TypedForm({
  initialTitle,
  busy,
  onSave,
}: {
  initialTitle: string;
  busy: boolean;
  onSave: (m: {
    title: string;
    kcal: number;
    protein_g: number | null;
    carbs_g: number | null;
    fat_g: number | null;
  }) => void;
}) {
  const [f, setF] = useState({ title: initialTitle, kcal: "", protein: "", carbs: "", fat: "" });
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  const num = { type: "number", min: 0, step: "any", inputMode: "decimal" } as const;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const r = parseTypedMeal(f);
        if (!r.ok) return setError(r.error);
        setError(null);
        onSave(r.value);
      }}
    >
      <Input
        aria-label="Name"
        placeholder="What was it? e.g. Döner box"
        className={field}
        value={f.title}
        onChange={set("title")}
      />
      <Input
        aria-label="kcal"
        placeholder="kcal"
        className={field}
        {...num}
        value={f.kcal}
        onChange={set("kcal")}
      />
      <div className="grid grid-cols-3 gap-2">
        <Input
          aria-label="Protein (g), optional"
          placeholder="Protein g"
          className={field}
          {...num}
          value={f.protein}
          onChange={set("protein")}
        />
        <Input
          aria-label="Carbs (g), optional"
          placeholder="Carbs g"
          className={field}
          {...num}
          value={f.carbs}
          onChange={set("carbs")}
        />
        <Input
          aria-label="Fat (g), optional"
          placeholder="Fat g"
          className={field}
          {...num}
          value={f.fat}
          onChange={set("fat")}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" className="h-12 w-full" disabled={busy}>
        Log it
      </Button>
    </form>
  );
}

/** One logged entry: its numbers, and Remove (or Undo, for a meal cooked in the last 10 minutes). */
export function EntryDialog({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const invalidate = useInvalidateFood();
  const [busy, setBusy] = useState(false);
  const recent =
    entry.kind === "cooked" && Date.now() - new Date(entry.at).getTime() < UNDO_MINUTES * 60_000;

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await action();
      await invalidate();
      toast.success(done);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change the log");
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{entry.title}</DialogTitle>
          <DialogDescription>
            {FOOD_SLOT_LABEL[entry.slot]} · {SOURCE_LABEL[entry.source]} ·{" "}
            {new Date(entry.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm">{amountsLine(entry)} (approx.)</p>
        {entry.kind === "cooked" ? (
          <Button
            variant="outline"
            className="h-11 w-full"
            disabled={busy}
            onClick={() =>
              void (recent
                ? run(() => cook.undoCook(entry.id), "Undone. The food is back in your pantry.")
                : run(
                    () => cook.removeFromLog(entry.id),
                    "Removed from the log. Your pantry was not changed.",
                  ))
            }
          >
            {recent ? "Undo cooking" : "Remove from log"}
          </Button>
        ) : (
          <Button
            variant="outline"
            className="h-11 w-full text-destructive"
            disabled={busy}
            onClick={() => void run(() => food.remove(entry.id), "Removed from the log.")}
          >
            Remove
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Daily targets: energy plus protein, carbs and fat. Empty macros are filled to fit the energy. */
export function TargetsDialog({
  userId,
  profile,
  fallbackKcal,
  onClose,
}: {
  userId: string;
  profile: TargetProfile | null;
  fallbackKcal: number;
  onClose: () => void;
}) {
  const invalidate = useInvalidateFood();
  const now = targetsOf(profile, fallbackKcal);
  const [f, setF] = useState({
    kcal: String(now.kcal),
    protein: String(now.protein_g),
    carbs: String(now.carbs_g),
    fat: String(now.fat_g),
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  const num = { type: "number", min: 0, step: 1, inputMode: "numeric" } as const;

  function fill(kcalText: string) {
    const k = parseAmount(kcalText, 800, 6000);
    if (typeof k !== "number") return;
    const m = macrosFor(Math.round(k), profile?.weight_kg);
    setF({
      kcal: String(m.kcal),
      protein: String(m.protein_g),
      carbs: String(m.carbs_g),
      fat: String(m.fat_g),
    });
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      await invalidate();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Daily targets</DialogTitle>
          <DialogDescription>
            A starting point, not medical advice.{" "}
            {now.suggested ? "These are suggested from your weight." : ""}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const r = parseTargets(f, profile?.weight_kg);
            if (!r.ok) return setError(r.error);
            void run(() => food.saveTargets(userId, r.value));
          }}
        >
          <label className="block space-y-1 text-sm font-medium">
            Energy (kcal)
            <Input
              aria-label="Energy (kcal)"
              className={field}
              {...num}
              value={f.kcal}
              onChange={set("kcal")}
            />
          </label>
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1 text-sm font-medium">
              Protein g
              <Input
                aria-label="Protein target (g)"
                className={field}
                {...num}
                value={f.protein}
                onChange={set("protein")}
              />
            </label>
            <label className="space-y-1 text-sm font-medium">
              Carbs g
              <Input
                aria-label="Carbs target (g)"
                className={field}
                {...num}
                value={f.carbs}
                onChange={set("carbs")}
              />
            </label>
            <label className="space-y-1 text-sm font-medium">
              Fat g
              <Input
                aria-label="Fat target (g)"
                className={field}
                {...num}
                value={f.fat}
                onChange={set("fat")}
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" className="h-11" onClick={() => fill(f.kcal)}>
              Fit macros to energy
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="h-11"
              onClick={() => fill(String(suggestTargets(profile ?? {}, fallbackKcal).kcal))}
            >
              Suggest from weight
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" className="h-12 w-full" disabled={busy}>
            Save
          </Button>
          {!now.suggested && (
            <Button
              type="button"
              variant="ghost"
              className="h-11 w-full"
              disabled={busy}
              onClick={() => void run(() => food.saveTargets(userId, null))}
            >
              Clear (use suggestions)
            </Button>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
