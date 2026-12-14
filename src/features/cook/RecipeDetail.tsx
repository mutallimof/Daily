import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Check, Circle, Maximize2, X } from "lucide-react";
import { missingText } from "./can-cook";
import { MissingToList } from "./MissingToList";
import { RecipePhoto } from "./RecipePhoto";
import { approxLabel, formatKcal } from "./nutrition";
import type { RecipeCardProps } from "./RecipeCard";

type Props = RecipeCardProps & { onClose: () => void; onCookMode: () => void };

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-secondary px-3 py-2.5">
      <p className="font-heading text-xl font-bold leading-none">{value}</p>
      <p className="eyebrow mt-1.5">{label}</p>
    </div>
  );
}

const grams = (n: number) => `${n < 10 ? Math.round(n * 10) / 10 : Math.round(n)} g`;

/** The whole recipe: big photo, the numbers, what goes in (and what you are missing), and the steps. */
export function RecipeDetail({
  title,
  servings,
  facts,
  lines = [],
  missing = [],
  steps = [],
  minutes,
  expiring,
  photo = null,
  actions,
  onClose,
  onCookMode,
}: Props) {
  const per = facts.perServing;
  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content className="fixed inset-x-0 bottom-0 top-0 z-50 mx-auto flex max-w-xl flex-col overflow-hidden bg-background shadow-float duration-300 ease-out-soft data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-10 data-[state=open]:fade-in-0 sm:inset-y-4 sm:rounded-3xl">
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="relative h-80 shrink-0">
              <RecipePhoto
                title={title}
                photo={photo}
                ingredients={lines.map((l) => l.need.name)}
                credit={false}
                className="h-full w-full p-8"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent"
                aria-hidden="true"
              />
              <DialogPrimitive.Close className="absolute right-3 top-[calc(0.75rem+env(safe-area-inset-top))] flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <X className="h-5 w-5" />
                <span className="sr-only">Close</span>
              </DialogPrimitive.Close>
              <div className="absolute inset-x-0 bottom-0 space-y-1 p-5 text-white">
                {expiring && (
                  <span className="inline-block rounded-full bg-warning-soft px-2.5 py-1 text-[11px] font-semibold text-warning-ink">
                    Uses food that expires soon
                  </span>
                )}
                <DialogPrimitive.Title className="font-heading text-3xl font-bold leading-[1.05]">
                  {title}
                </DialogPrimitive.Title>
              </div>
              {photo && (
                <a
                  href={photo.link}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="absolute right-3 top-16 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur"
                >
                  {photo.credit ? `${photo.credit} / Unsplash` : "Unsplash"}
                </a>
              )}
            </div>

            <DialogPrimitive.Description className="sr-only">
              Ingredients, nutrition and steps for {title}
            </DialogPrimitive.Description>

            <div className="space-y-6 p-5">
              <section aria-label="Nutrition per serving" className="space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  <Stat value={formatKcal(per.kcal).replace(" kcal", "")} label="kcal" />
                  <Stat value={grams(per.protein_g)} label="protein" />
                  <Stat
                    value={minutes ? `${minutes} min` : `${servings}×`}
                    label={minutes ? "time" : "servings"}
                  />
                  {per.carbs_g !== null && <Stat value={grams(per.carbs_g)} label="carbs" />}
                  {per.fat_g !== null && <Stat value={grams(per.fat_g)} label="fat" />}
                  {minutes ? (
                    <Stat value={`${servings}×`} label={servings === 1 ? "serving" : "servings"} />
                  ) : null}
                </div>
                <p className="px-1 text-xs text-muted-foreground">
                  Per serving ({approxLabel(facts.missing.length)}).
                </p>
              </section>

              {missing.length > 0 && <MissingToList missing={missing} />}

              {lines.length > 0 && (
                <section className="space-y-3">
                  <h2 className="eyebrow">Ingredients</h2>
                  <ul className="divide-y divide-border/70 rounded-2xl bg-card px-4 ring-1 ring-border/60">
                    {lines.map((l, i) => (
                      <li key={i} className="flex items-start gap-3 py-3 text-[15px]">
                        {l.state === "ok" ? (
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                            aria-label="In your pantry"
                          />
                        ) : (
                          <Circle
                            className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                            aria-label="Missing"
                          />
                        )}
                        <span className={l.state === "ok" ? "" : "text-muted-foreground"}>
                          <span className="font-medium">
                            {l.need.quantity} {l.need.unit}
                          </span>{" "}
                          {l.need.name}
                          {l.state !== "ok" && (
                            <span className="block text-xs">
                              {missingText(l).replace(l.need.name, "").trim() || "missing"}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {steps.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="eyebrow">How to cook it</h2>
                    <button
                      type="button"
                      onClick={onCookMode}
                      className="press inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
                    >
                      <Maximize2 className="h-4 w-4" aria-hidden="true" /> Cook mode
                    </button>
                  </div>
                  <ol className="space-y-3">
                    {steps.map((s, i) => (
                      <li
                        key={i}
                        className="animate-rise flex gap-3"
                        style={{ animationDelay: `${Math.min(i, 10) * 50}ms` }}
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary font-heading text-sm font-bold text-primary-foreground">
                          {i + 1}
                        </span>
                        <p className="pt-1 text-[15px] leading-relaxed">{s}</p>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </div>
          </div>
          {actions && (
            <div className="flex flex-wrap gap-2 border-t border-border/70 bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] [&>*]:flex-1">
              {actions}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
