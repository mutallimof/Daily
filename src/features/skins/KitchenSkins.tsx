import { useMemo, useState } from "react";
import { ChefHat, List, Plus, Receipt, Refrigerator, Snowflake, Archive } from "lucide-react";
import { cn } from "@/lib/utils";
import { daysUntil } from "@/features/home/data";
import type { SkinId } from "@/lib/skins";
import { itemArt } from "./art";

type Loc = { id: string; name: string; parent_id: string | null; kind?: string };
type Item = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  category: string;
  location_id: string | null;
  expires_on: string | null;
};
type Props = {
  skin: SkinId;
  locations: Loc[];
  items: Item[];
  query?: string;
  highlight?: string | null;
  onReceipt: () => void;
  onAdd: () => void;
  onCook: () => void;
  onList: () => void;
};

/** Top-level places (fridge, freezer, shelf…) with the items in them or on their shelves. Search narrows the items. */
function usePlaces(locations: Loc[], items: Item[], query: string) {
  return useMemo(() => {
    const q = query.trim().toLowerCase();
    const shown = q ? items.filter((i) => i.name.toLowerCase().includes(q)) : items;
    const rootOf = new Map<string, string>();
    for (const l of locations) rootOf.set(l.id, l.parent_id ?? l.id);
    return locations
      .filter((l) => !l.parent_id)
      .map((t) => ({
        ...t,
        items: shown
          .filter((i) => i.location_id && rootOf.get(i.location_id) === t.id)
          .sort((a, b) => (a.expires_on ?? "9").localeCompare(b.expires_on ?? "9")),
      }));
  }, [locations, items, query]);
}

/** 0..1, how far from going off (10 days or more is full). Items without a date keep. */
const fresh = (i: Item) =>
  i.expires_on ? Math.max(0, Math.min(1, daysUntil(i.expires_on) / 10)) : 1;
const left = (i: Item) => {
  if (!i.expires_on) return "keeps";
  const n = daysUntil(i.expires_on);
  return n < 0 ? "expired" : n === 0 ? "today" : `${n} d`;
};
export const amount = (i: Item) =>
  i.unit === "pieces"
    ? `×${i.quantity}`
    : i.unit === "pack"
      ? `${i.quantity} pack`
      : `${i.quantity} ${i.unit}`;
const placeIcon = (name: string, kind?: string) =>
  /freez|tiefk/i.test(name) || kind === "freezer"
    ? Snowflake
    : /fridge|kühl/i.test(name) || kind === "fridge"
      ? Refrigerator
      : Archive;

function Actions({ p, btn }: { p: Props; btn: string }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {[
        { t: "Receipt", i: Receipt, f: p.onReceipt },
        { t: "Add", i: Plus, f: p.onAdd },
        { t: "Cook", i: ChefHat, f: p.onCook },
        { t: "All", i: List, f: p.onList },
      ].map(({ t, i: I, f }) => (
        <button
          key={t}
          type="button"
          onClick={f}
          className={cn(
            "press flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold",
            btn,
          )}
        >
          <I className="h-4 w-4" />
          {t}
        </button>
      ))}
    </div>
  );
}

/** Soft tile colours by category for the Widgets kitchen. */
const TILE: Record<string, string> = {
  vegetables: "#C9E3B0",
  fruit: "#FFD7B8",
  meat: "#F6C1B8",
  poultry: "#FBD9B0",
  fish: "#C8E2F7",
  dairy: "#E8E6FF",
  eggs: "#FFF0C8",
  bakery: "#F3DDB8",
  "dry goods": "#EFE6D4",
  canned: "#F7CFCF",
  "sauces and condiments": "#FAD0C4",
  spices: "#F2D3C2",
  "oils and fats": "#F4ECB0",
  "snacks and sweets": "#F8D2E4",
  drinks: "#D3ECFA",
  frozen: "#DDEEFF",
  household: "#D6F2E6",
};

export function KitchenSkin(p: Props) {
  const places = usePlaces(p.locations, p.items, p.query ?? "");
  const firstWith = Math.max(
    0,
    places.findIndex((pl) => pl.items.length > 0),
  );
  const [sel, setSel] = useState<number | null>(null);
  const idx = Math.min(sel ?? firstWith, Math.max(0, places.length - 1));
  const place = places[idx];
  const [pick, setPick] = useState<string | null>(p.highlight ?? null);
  const all = places.flatMap((pl) => pl.items);
  const soon = all.filter((i) => i.expires_on && daysUntil(i.expires_on) <= 3);

  if (p.skin === "widgets")
    return (
      <div className="space-y-3">
        <div className="flex items-end justify-between">
          <h1 className="text-[4.5rem] leading-[0.85]">Kitchen</h1>
          <span className="ledbg rounded-2xl px-3 py-2 text-right">
            <span className="led block text-2xl leading-none text-primary">
              {String(all.length).padStart(2, "0")}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#666]">
              items
            </span>
          </span>
        </div>
        <div
          className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"
          data-pet-perch
        >
          {places.map((pl, i) => {
            const Icon = placeIcon(pl.name, pl.kind);
            const on = i === idx;
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => setSel(i)}
                aria-pressed={on}
                className={cn(
                  "press relative h-28 w-32 shrink-0 overflow-hidden rounded-[24px] p-3.5 text-left transition-colors",
                  on ? "bg-primary text-[#0E0E0E]" : "bg-card",
                )}
              >
                <Icon
                  className={cn(
                    "absolute bottom-3 right-3 h-9 w-9",
                    on ? "opacity-80" : "text-muted-foreground",
                  )}
                />
                <span className="block truncate text-[10px] font-bold uppercase tracking-[0.14em] opacity-70">
                  {pl.name}
                </span>
                <span className="block text-3xl font-extrabold">{pl.items.length}</span>
              </button>
            );
          })}
        </div>
        {soon.length > 0 && (
          <div
            className="flex items-center gap-2 overflow-x-auto rounded-[22px] p-2.5 [scrollbar-width:none]"
            style={{ background: "#FFB8D7", color: "#3a1426" }}
          >
            <span className="shrink-0 pl-1.5 text-[10px] font-bold uppercase tracking-[0.14em]">
              Use soon
            </span>
            {soon.map((i) => (
              <span
                key={i.id}
                className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#3a1426] py-1 pl-1 pr-3 text-xs font-semibold text-[#FFB8D7]"
              >
                <img
                  src={itemArt(i.name, "widgets", i.category)}
                  alt=""
                  className="h-6 w-6 rounded-full bg-[#FFB8D7] p-0.5"
                />
                {i.name} · {left(i)}
              </span>
            ))}
          </div>
        )}
        <div key={place?.id} className="grid grid-cols-3 gap-2.5">
          {(place?.items ?? []).map((i, k) => {
            const f = fresh(i);
            return (
              <button
                key={i.id}
                type="button"
                onClick={() => setPick(pick === i.id ? null : i.id)}
                className={cn(
                  "press relative flex h-40 animate-rise flex-col overflow-hidden rounded-[24px] p-2.5 text-left text-[#141414]",
                  pick === i.id && "ring-2 ring-primary",
                )}
                style={{
                  background: TILE[i.category] ?? "#EFEAE0",
                  animationDelay: `${Math.min(k, 12) * 35}ms`,
                }}
              >
                <span
                  className={cn(
                    "absolute right-2 top-2 rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                    f > 0.5 ? "bg-black/10" : f > 0.25 ? "bg-[#F5B82E]" : "bg-[#F05A28] text-white",
                  )}
                >
                  {left(i)}
                </span>
                <img
                  src={itemArt(i.name, "widgets", i.category)}
                  alt=""
                  className="mx-auto mt-2 h-20 w-20 object-contain"
                  loading="lazy"
                />
                <span className="mt-auto line-clamp-2 text-[13px] font-bold leading-tight">
                  {i.name}
                </span>
                <span className="text-[11px] font-semibold opacity-60">{amount(i)}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={p.onAdd}
            className="flex h-40 flex-col items-center justify-center gap-1.5 rounded-[24px] border-2 border-dashed border-border text-xs font-semibold text-muted-foreground"
          >
            <Plus className="h-5 w-5" /> Add
          </button>
        </div>
        {!place?.items.length && (
          <p className="text-center text-sm text-muted-foreground">
            {p.query ? "Nothing matches the search here." : "Nothing here yet."}
          </p>
        )}
        <Actions p={p} btn="rounded-[22px] bg-card" />
      </div>
    );

  // Voxel: a game bag. Tabs per place, slots with quantity and a freshness bar, the picked item below.
  const slots = place?.items ?? [];
  const it = slots.find((i) => i.id === pick) ?? slots[0];
  const bar = (f: number) => (f > 0.5 ? "#B6F35C" : f > 0.25 ? "#FFC94A" : "#FF6FB5");
  return (
    <div className="space-y-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" data-pet-perch>
        {places.map((pl, i) => (
          <button
            key={pl.id}
            type="button"
            onClick={() => {
              setSel(i);
              setPick(null);
            }}
            className={cn(
              "px-font h-11 shrink-0 rounded-xl border-[1.5px] px-4 text-sm",
              i === idx
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground",
            )}
          >
            {pl.name} <span className="opacity-70">{pl.items.length}</span>
          </button>
        ))}
      </div>
      {it && (
        <div className="flex items-center gap-3 rounded-2xl border-[1.5px] border-border bg-card p-3">
          <span className="h-16 w-16 shrink-0 rounded-xl bg-secondary p-1">
            <img
              src={itemArt(it.name, "voxel", it.category)}
              alt=""
              className="skin-bob h-full w-full"
            />
          </span>
          <div className="min-w-0 flex-1">
            <div className="px-font truncate text-lg leading-tight">{it.name}</div>
            <div className="text-xs text-muted-foreground">
              {amount(it)} · {it.category} · in {place?.name}
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded bg-[#14102A]">
              <div
                className="h-full"
                style={{ width: `${fresh(it) * 100}%`, background: bar(fresh(it)) }}
              />
            </div>
          </div>
          <span
            className="px-tag shrink-0 rounded-lg px-2 py-1 text-[#120E26]"
            style={{ background: bar(fresh(it)) }}
          >
            {left(it)}
          </span>
        </div>
      )}
      <div className="grid grid-cols-4 gap-2">
        {slots.map((i) => {
          const f = fresh(i);
          return (
            <button
              key={i.id}
              type="button"
              onClick={() => setPick(i.id)}
              aria-label={`${i.name}, ${amount(i)}`}
              className={cn(
                "relative flex h-[6.5rem] flex-col items-center rounded-xl border-[1.5px] bg-secondary px-1 pb-2 pt-1",
                it?.id === i.id ? "border-primary" : "border-border",
              )}
            >
              <span className="px-font absolute right-1.5 top-0.5 text-[11px]">
                {i.unit === "pieces" ? i.quantity : ""}
              </span>
              <img
                src={itemArt(i.name, "voxel", i.category)}
                alt=""
                className="h-14 w-14"
                loading="lazy"
              />
              <span className="mt-0.5 w-full truncate text-center text-[10px] leading-tight text-muted-foreground">
                {i.name}
              </span>
              <span className="absolute inset-x-1.5 bottom-1 h-1 rounded bg-[#14102A]">
                <span
                  className="block h-full rounded"
                  style={{ width: `${f * 100}%`, background: bar(f) }}
                />
              </span>
            </button>
          );
        })}
        {Array.from({ length: (4 - (slots.length % 4)) % 4 || (slots.length ? 0 : 8) }, (_, k) => (
          <div
            key={`e${k}`}
            className="h-[6.5rem] rounded-xl border-[1.5px] border-border bg-secondary opacity-40"
          />
        ))}
      </div>
      <Actions p={p} btn="rounded-xl border-[1.5px] border-border bg-card px-font" />
    </div>
  );
}
