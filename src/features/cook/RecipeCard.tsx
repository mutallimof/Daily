import { useState, type ReactNode } from "react";
import { Clock, Flame } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LineStatus } from "./can-cook";
import { RecipeDetail } from "./RecipeDetail";
import { CookMode } from "./CookMode";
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
  /** How many of the ingredients are in the pantry, e.g. 6 of 8. */
  stock?: { have: number; total: number };
  /** Position in a list: later cards slide in a little after earlier ones. */
  index?: number;
  /** The buttons in the detail view. */
  actions?: ReactNode;
  className?: string;
};

/** A recipe card: the dish on its plate over a soft colour, the name and numbers underneath. Tap it for the whole recipe. */
export function RecipeCard(props: RecipeCardProps) {
  const {
    title,
    servings,
    facts,
    lines = [],
    missing = [],
    minutes,
    expiring = false,
    photo = null,
    stock,
    index = 0,
    className,
  } = props;
  const [open, setOpen] = useState(false);
  const [cooking, setCooking] = useState(false);
  const full = stock && stock.total > 0 && stock.have === stock.total;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-pet-perch
        aria-label={`Open ${title}`}
        className={cn(
          "group press lift animate-rise relative flex w-full cursor-pointer flex-col overflow-hidden rounded-3xl bg-card text-left text-card-foreground shadow-pop ring-1 ring-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
        style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
      >
        <div className="relative">
          <RecipePhoto
            title={title}
            photo={photo}
            ingredients={lines.map((l) => l.need.name)}
            credit={false}
            className="aspect-[4/3] w-full p-5 transition-transform duration-300 ease-out-soft group-hover:scale-[1.03]"
          />
          <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2 text-[11px] font-semibold">
            <span className="flex flex-wrap gap-1.5">
              {stock && stock.total > 0 && (
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1",
                    full
                      ? "bg-primary text-primary-foreground"
                      : "bg-background/85 text-foreground backdrop-blur",
                  )}
                >
                  {stock.have}/{stock.total} in pantry
                </span>
              )}
              {expiring && (
                <span className="rounded-full bg-warning-soft px-2.5 py-1 text-warning-ink">
                  Use soon
                </span>
              )}
            </span>
            <span className="rounded-full bg-background/85 px-2.5 py-1 text-foreground backdrop-blur">
              {servings} {servings === 1 ? "serving" : "servings"}
            </span>
          </div>
        </div>
        <div className="space-y-2 p-4">
          <h3 className="font-heading text-xl font-bold leading-tight">{title}</h3>
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-secondary-foreground">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />{" "}
              {formatKcal(facts.perServing.kcal)}
            </span>
            <span className="rounded-full bg-secondary px-2.5 py-1 text-secondary-foreground">
              {formatProtein(facts.perServing.protein_g)}
            </span>
            {minutes ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-secondary-foreground">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {minutes} min
              </span>
            ) : null}
            {missing.length > 0 && <span className="px-1">{missing.length} to buy</span>}
          </div>
        </div>
      </button>
      {open && (
        <RecipeDetail
          {...props}
          onClose={() => setOpen(false)}
          onCookMode={() => {
            setOpen(false);
            setCooking(true);
          }}
        />
      )}
      {cooking && (
        <CookMode
          title={title}
          steps={props.steps ?? []}
          lines={lines}
          onClose={() => setCooking(false)}
        />
      )}
    </>
  );
}
