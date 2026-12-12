import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SkinId } from "@/lib/skins";
import { recipesQuery } from "@/features/cook/data";
import { itemsQuery } from "@/features/pantry/data";
import { foodArt, itemArt } from "./art";

const norm = (s: string) => s.toLowerCase().trim();

/** Recipes with how many of their ingredients you have, best first. */
function useRanked() {
  const book = useQuery(recipesQuery).data;
  const itemsData = useQuery(itemsQuery).data;
  return useMemo(() => {
    const items = itemsData ?? [];
    const have = items.map((i) => norm(i.name));
    const ids = new Set(items.map((i) => i.id));
    return (book?.recipes ?? [])
      .map((r) => {
        const ing = (book?.ingredients ?? []).filter((x) => x.recipe_id === r.id);
        const rows = ing.map((x) => ({
          name: x.name,
          have:
            (x.pantry_item_id != null && ids.has(x.pantry_item_id)) ||
            have.some((h) => h.includes(norm(x.name)) || norm(x.name).includes(h)),
        }));
        return { r, rows, got: rows.filter((x) => x.have).length };
      })
      .sort((a, b) => b.got / Math.max(1, b.rows.length) - a.got / Math.max(1, a.rows.length));
  }, [book, itemsData]);
}

/** The top of Cook in each style: a "tonight" widget, a crafting table, or "create your bowl". */
export function CookHero({
  skin,
  onOpen,
}: {
  skin: Exclude<SkinId, "classic">;
  onOpen: () => void;
}) {
  const ranked = useRanked();
  const [k, setK] = useState(0);
  if (!ranked.length) return null;
  const cur = ranked[k % ranked.length]!;
  const missing = cur.rows.length - cur.got;

  if (skin === "widgets")
    return (
      <div
        className="relative h-64 overflow-hidden rounded-[28px] p-5"
        style={{ background: "#E3B5FF", color: "#2a1838" }}
      >
        <div className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">
          Tonight · you have {cur.got} of {cur.rows.length}
        </div>
        <div className="relative z-10 mt-2 max-w-[60%] font-heading text-5xl uppercase leading-[0.86]">
          {cur.r.title}
        </div>
        <img
          src={foodArt(cur.r.title, "widgets")}
          alt=""
          className="skin-bob absolute -right-6 top-14 h-44 w-52 object-contain"
        />
        <div className="absolute bottom-5 left-5 flex gap-2">
          <button
            type="button"
            onClick={onOpen}
            className="flex h-9 items-center gap-1.5 rounded-full bg-[#2a1838] px-4 text-sm font-semibold text-[#E3B5FF]"
          >
            <Play className="h-3.5 w-3.5" /> Cook
          </button>
          <button
            type="button"
            onClick={() => setK(k + 1)}
            className="h-9 rounded-full bg-black/10 px-4 text-sm font-semibold"
          >
            Swap
          </button>
        </div>
      </div>
    );

  if (skin === "voxel")
    return (
      <div className="space-y-2">
        <div className="px-tag text-muted-foreground">Recipe · {cur.r.servings} servings</div>
        <div className="px-font truncate text-3xl leading-none">{cur.r.title}</div>
        <div className="flex items-center gap-2 rounded-2xl border-[1.5px] border-border bg-card p-3">
          <div className="grid w-52 grid-cols-3 gap-1.5">
            {Array.from({ length: 9 }, (_, i) => {
              const x = cur.rows[i];
              return (
                <div
                  key={i}
                  title={x?.name}
                  className={cn(
                    "relative h-16 rounded-xl border-[1.5px] bg-secondary p-1",
                    x
                      ? x.have
                        ? "border-border"
                        : "border-[#FF6FB5] opacity-60"
                      : "border-border opacity-35",
                  )}
                >
                  {x && (
                    <img src={itemArt(x.name, "voxel")} alt={x.name} className="h-full w-full" />
                  )}
                  {x && !x.have && (
                    <span className="px-tag absolute bottom-0.5 left-1 text-[#FF6FB5]">buy</span>
                  )}
                </div>
              );
            })}
          </div>
          <ArrowRight className="h-6 w-6 shrink-0 text-primary" />
          <div className="relative h-28 flex-1 rounded-xl border-[1.5px] border-[#FFC94A] bg-[radial-gradient(circle,#4A3A10,#2A2152)]">
            <img
              src={foodArt(cur.r.title, "voxel")}
              alt=""
              className="skin-bob absolute inset-1.5 h-[calc(100%-.75rem)] w-[calc(100%-.75rem)]"
            />
          </div>
        </div>
        <div className="flex justify-between text-sm text-muted-foreground">
          <span>
            {cur.got} of {cur.rows.length} in your bag
          </span>
          {missing > 0 && <span className="text-[#FF6FB5]">{missing} to buy</span>}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onOpen}
            className="px-font h-12 flex-1 rounded-xl bg-primary text-lg text-primary-foreground shadow-[0_4px_0_#6E9E2E]"
          >
            Craft ▸
          </button>
          <button
            type="button"
            onClick={() => setK(k + 1)}
            className="px-font h-12 flex-1 rounded-xl border-[1.5px] border-border bg-card"
          >
            Next recipe
          </button>
        </div>
      </div>
    );

  return null;
}
