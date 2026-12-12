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

  const three = ranked.slice(0, 3);
  const on = k % three.length;
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground">
        Create your bowl · pick one
      </div>
      <h1 className="mt-1 truncate text-4xl">{three[on]!.r.title}</h1>
      <div className="relative mx-auto mt-3 h-64 w-64">
        <svg viewBox="0 0 260 260" className="absolute inset-0" aria-hidden="true">
          <polygon
            points={Array.from({ length: 8 }, (_, i) => {
              const a = (Math.PI / 180) * (22.5 + 45 * i);
              return `${130 + 128 * Math.cos(a)},${130 + 128 * Math.sin(a)}`;
            }).join(" ")}
            fill="none"
            stroke="var(--border)"
            strokeWidth="1.5"
          />
          {Array.from({ length: 60 }, (_, i) => (
            <line
              key={i}
              x1="130"
              y1="6"
              x2="130"
              y2={i % 5 ? 14 : 20}
              stroke="var(--foreground)"
              strokeWidth="1.2"
              opacity={i < 60 * (three[on]!.got / Math.max(1, three[on]!.rows.length)) ? 0.8 : 0.2}
              transform={`rotate(${i * 6} 130 130)`}
            />
          ))}
        </svg>
        {three.map((x, i) => (
          <img
            key={x.r.id}
            src={foodArt(x.r.title, "studio")}
            alt=""
            className="skin-spin absolute inset-8 h-[calc(100%-4rem)] w-[calc(100%-4rem)] transition-[opacity,transform] duration-700 [animation-duration:40s]"
            style={{ opacity: i === on ? 1 : 0, scale: i === on ? "1" : "0.7" }}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs uppercase tracking-wider">
        <span>{three[on]!.r.servings} servings</span>
        <span>
          You have {three[on]!.got} / {three[on]!.rows.length}
        </span>
      </div>
      <div className="mt-3 flex gap-2">
        {three.map((x, i) => (
          <button
            key={x.r.id}
            type="button"
            onClick={() => setK(i)}
            className={cn(
              "h-11 flex-1 truncate rounded-full border-[1.5px] border-foreground px-2 text-sm",
              i === on && "bg-[#D7FF3A]",
            )}
          >
            {x.r.title.split(" ")[0]}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onOpen}
        className="wide mt-3 flex h-12 w-full items-center justify-center rounded-full bg-[#D7FF3A] text-[#1D1F22]"
      >
        Cook it ▸
      </button>
    </div>
  );
}
