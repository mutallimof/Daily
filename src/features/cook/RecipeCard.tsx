import { useState, type ReactNode } from "react";
import { Clock, Flame } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LineStatus } from "./can-cook";
import { RecipeDetail } from "./RecipeDetail";
import { RecipePhoto } from "./RecipePhoto";
import type { Photo } from "./photo";
import { formatKcal, formatProtein, type RecipeNutrition } from "./nutrition";

export { tintFor } from "./tint";

export function NutritionLine({ facts }: { facts: RecipeNutrition }) {
  return (
    <p className="text-sm text-muted-foreground">
      {formatKcal(facts.perServing.kcal)} · {formatProtein(facts.perServing.protein_g)} per serving
    </p>
  );
}

export type RecipeCardProps = {
  title: string;
  servings: number;
  facts: RecipeNutrition;
  /** Every ingredient with its state in the pantry. */
  lines?: readonly LineStatus[];
  /** Ingredients that are not fully in the pantry (shown with the add-to-list button). */
  missing?: readonly LineStatus[];
  steps?: readonly string[];
  minutes?: number | null;
  expiring?: boolean;
  photo?: Photo | null;
  /** Position in a list: later cards slide in a little after earlier ones. */
  index?: number;
  /** The buttons in the detail view. */
  actions?: ReactNode;
  className?: string;
};

/** A recipe as a collectible card: the dish is the hero, the name and numbers sit underneath. Tap it for the whole recipe. */
export function RecipeCard(props: RecipeCardProps) {
  const { title, servings, facts, missing = [], minutes, expiring = false, photo = null, index = 0, className } = props;
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Open ${title}`}
        className={cn(
          "group press lift animate-rise relative block aspect-[4/5] w-full max-h-[30rem] cursor-pointer overflow-hidden rounded-3xl text-left shadow-pop ring-1 ring-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
        style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
      >
        <RecipePhoto title={title} photo={photo} credit={false} className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" aria-hidden="true" />
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2 text-[11px] font-semibold">
          <span className="flex flex-wrap gap-1.5">
            {expiring && <span className="rounded-full bg-warning-soft px-2.5 py-1 text-warning-ink">Use soon</span>}
            {missing.length > 0 && <span className="rounded-full bg-black/55 px-2.5 py-1 text-white backdrop-blur">{missing.length} to buy</span>}
          </span>
          <span className="rounded-full bg-black/55 px-2.5 py-1 text-white backdrop-blur">
            {servings} {servings === 1 ? "serving" : "servings"}
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 space-y-2.5 p-4 text-white">
          <h3 className="font-heading text-2xl font-bold leading-[1.1] drop-shadow-sm">{title}</h3>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-black">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" /> {formatKcal(facts.perServing.kcal)}
            </span>
            <span className="rounded-full bg-white/20 px-2.5 py-1 backdrop-blur">{formatProtein(facts.perServing.protein_g)}</span>
            {minutes ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 backdrop-blur">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {minutes} min
              </span>
            ) : null}
          </div>
        </div>
      </button>
      {open && <RecipeDetail {...props} onClose={() => setOpen(false)} />}
    </>
  );
}
