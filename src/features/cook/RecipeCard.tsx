import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { LineStatus } from "./can-cook";
import { MissingToList } from "./MissingToList";
import { RecipeArt } from "./RecipeArt";
import { approxLabel, formatAmounts, type RecipeNutrition } from "./nutrition";

export function NutritionLine({ facts }: { facts: RecipeNutrition }) {
  return (
    <p className="text-sm text-muted-foreground">
      {formatAmounts(facts.perServing)} per serving ({approxLabel(facts.missing.length)})
    </p>
  );
}

const TINTS = ["bg-soft-butter", "bg-soft-sage", "bg-soft-blush", "bg-soft-sky"] as const;

/** The same title always gets the same tint, so a recipe keeps its colour. */
export function tintFor(title: string): (typeof TINTS)[number] {
  let h = 0;
  for (const ch of title) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length] as (typeof TINTS)[number];
}

type Props = {
  title: string;
  servings: number;
  facts: RecipeNutrition;
  /** Ingredients that are not fully in the pantry. */
  missing?: readonly LineStatus[];
  expiring?: boolean;
  /** Ingredient names: they choose the colours of the picture. */
  ingredients?: readonly string[];
  /** Position in a list: later cards slide in a little after earlier ones. */
  index?: number;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
};

export function RecipeCard({ title, servings, facts, missing = [], expiring = false, ingredients = [], index = 0, actions, children, className }: Props) {
  return (
    <article className={cn("group lift animate-rise overflow-hidden tile", className)} style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}>
      <div className={cn("h-36 overflow-hidden px-6 pt-2", tintFor(title))}>
        <RecipeArt title={title} ingredients={ingredients} className="transition-transform duration-500 ease-out-soft group-hover:scale-105" />
      </div>
      <div className="space-y-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[17px] font-semibold leading-snug">{title}</h3>
        <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
          {servings} {servings === 1 ? "serving" : "servings"}
        </span>
      </div>
      <NutritionLine facts={facts} />
      {expiring && <span className="inline-block rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-semibold text-warning-ink">Uses food that expires soon</span>}
      {missing.length > 0 && <MissingToList missing={missing} />}
      {children}
      {actions && <div className="flex flex-wrap gap-2 pt-1">{actions}</div>}
      </div>
    </article>
  );
}
