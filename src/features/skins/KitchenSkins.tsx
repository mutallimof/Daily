import { useMemo, useState } from "react";
import { ChefHat, List, Plus, Receipt, Snowflake } from "lucide-react";
import { cn } from "@/lib/utils";
import { daysUntil } from "@/features/home/data";
import type { SkinId } from "@/lib/skins";
import { itemArt } from "./art";

type Loc = { id: string; name: string; parent_id: string | null };
type Item = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  location_id: string | null;
  expires_on: string | null;
};
type Props = {
  skin: Exclude<SkinId, "classic">;
  locations: Loc[];
  items: Item[];
  onReceipt: () => void;
  onAdd: () => void;
  onCook: () => void;
  onList: () => void;
};

/** Top-level places (fridge, pantry, freezer…) with the items inside them or their shelves. */
function usePlaces(locations: Loc[], items: Item[]) {
  return useMemo(() => {
    const top = locations.filter((l) => !l.parent_id);
    const rootOf = new Map<string, string>();
    for (const l of locations) rootOf.set(l.id, l.parent_id ?? l.id);
    return top.map((t) => ({
      ...t,
      items: items.filter((i) => i.location_id && rootOf.get(i.location_id) === t.id),
    }));
  }, [locations, items]);
}
const fresh = (i: Item) =>
  i.expires_on ? Math.max(0, Math.min(1, daysUntil(i.expires_on) / 10)) : 1;
const left = (i: Item) =>
  i.expires_on ? `${Math.max(0, daysUntil(i.expires_on))} d left` : "keeps";

function Actions({ p, className, btn }: { p: Props; className?: string; btn: string }) {
  return (
    <div className={cn("grid grid-cols-4 gap-2", className)}>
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
            "flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold",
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

const TINT = ["#B9C46A", "#E3B5FF", "#FFB8D7", "#F05A28"];

export function KitchenSkin(p: Props) {
  const places = usePlaces(p.locations, p.items);
  const [sel, setSel] = useState(0);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const place = places[Math.min(sel, Math.max(0, places.length - 1))];
  const soon = p.items.filter((i) => i.expires_on && daysUntil(i.expires_on) <= 3);

  if (p.skin === "widgets") {
    const first = places[0];
    return (
      <div className="space-y-3">
        <h1 className="text-[4.5rem] leading-[0.85]">Kitchen</h1>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? "Close the fridge" : "Open the fridge"}
          className="relative block h-80 w-full overflow-hidden rounded-[28px] text-left"
          style={{ background: "#EFEAE0", color: "#0E0E0E" }}
        >
          <span className="absolute left-4 top-4">
            <span className="block text-[10px] font-bold uppercase tracking-[0.14em] opacity-50">
              {first?.name ?? "Fridge"}
            </span>
            <span className="text-3xl font-extrabold">{first?.items.length ?? 0}</span>
          </span>
          <span className="absolute right-4 top-4 rounded-full bg-[#0E0E0E] px-3 py-1.5 text-xs font-bold text-white">
            {open ? "Tap to close" : "Tap to open"}
          </span>
          <span className="absolute inset-x-[10%] bottom-4 top-12 [perspective:900px]">
            <span className="absolute inset-x-[20%] inset-y-[5%] grid grid-cols-2 content-start gap-1 overflow-hidden rounded-[18px] bg-[#F7E7C6] p-2">
              {(first?.items ?? []).slice(0, 8).map((i) => (
                <img
                  key={i.id}
                  src={itemArt(i.name, "widgets")}
                  alt={i.name}
                  title={i.name}
                  className="h-11 w-full object-contain"
                />
              ))}
            </span>
            <img
              src="/art/clay/fridge.svg"
              alt=""
              className="absolute inset-0 h-full w-full origin-right object-contain transition-transform duration-700 ease-out-soft"
              style={{ transform: open ? "rotateY(-100deg)" : "none" }}
            />
          </span>
        </button>
        <div className="grid grid-cols-2 gap-3">
          {places.slice(1, 3).map((pl, i) => (
            <button
              key={pl.id}
              type="button"
              onClick={p.onList}
              className="relative h-36 overflow-hidden rounded-[28px] p-4 text-left"
              style={{ background: TINT[i], color: "#1d1f12" }}
            >
              <span className="block text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">
                {pl.name}
              </span>
              <span className="block text-3xl font-extrabold">{pl.items.length}</span>
              {/freez|tiefk/i.test(pl.name) ? (
                <Snowflake className="absolute bottom-3 right-3 h-14 w-14 opacity-80" />
              ) : (
                <img
                  src={itemArt(pl.items[0]?.name ?? "", "widgets")}
                  alt=""
                  className="absolute bottom-2 right-2 h-20 w-20 object-contain"
                />
              )}
            </button>
          ))}
        </div>
        {soon.length > 0 && (
          <div className="rounded-[28px] p-4" style={{ background: "#FFB8D7", color: "#3a1426" }}>
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">
              Use soon
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {soon.slice(0, 6).map((i) => (
                <span
                  key={i.id}
                  className="rounded-full bg-[#3a1426] px-2.5 py-1 text-xs font-semibold text-[#FFB8D7]"
                >
                  {i.name} · {left(i)}
                </span>
              ))}
            </div>
          </div>
        )}
        <Actions p={p} btn="rounded-[22px] bg-card" />
      </div>
    );
  }

  if (p.skin === "voxel") {
    const slots = place?.items ?? [];
    const it = slots.find((i) => i.id === pick) ?? slots[0];
    return (
      <div className="space-y-3">
        <div className="flex gap-2">
          {places.slice(0, 3).map((pl, i) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => {
                setSel(i);
                setPick(null);
              }}
              className={cn(
                "px-font h-11 flex-1 truncate rounded-xl border-[1.5px] px-2 text-sm",
                i === sel
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground",
              )}
            >
              {pl.name}
            </button>
          ))}
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#120E26]/90 py-1 pl-1 pr-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <List className="h-3.5 w-3.5" />
          </span>
          <span className="leading-tight">
            <span className="px-font block text-sm">{place?.name ?? "Bag"}</span>
            <span className="text-[11px] text-muted-foreground">
              owned {slots.length} items{soon.length ? ` · ${soon.length} expire soon` : ""}
            </span>
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: Math.max(12, Math.ceil(slots.length / 4) * 4) }, (_, k) => {
            const i = slots[k];
            if (!i)
              return (
                <div
                  key={k}
                  className="h-20 rounded-xl border-[1.5px] border-border bg-secondary opacity-50"
                />
              );
            const f = fresh(i);
            return (
              <button
                key={i.id}
                type="button"
                onClick={() => setPick(i.id)}
                aria-label={i.name}
                className={cn(
                  "relative h-20 rounded-xl border-[1.5px] bg-secondary p-1.5",
                  it?.id === i.id ? "border-primary" : "border-border",
                )}
              >
                <img src={itemArt(i.name, "voxel")} alt="" className="h-full w-full" />
                <span className="px-font absolute right-1.5 top-0.5 text-xs">{i.quantity}</span>
                <span className="absolute inset-x-1.5 bottom-1 h-1 rounded bg-[#14102A]">
                  <span
                    className="block h-full rounded"
                    style={{
                      width: `${f * 100}%`,
                      background: f > 0.5 ? "#B6F35C" : f > 0.25 ? "#FFC94A" : "#FF6FB5",
                    }}
                  />
                </span>
              </button>
            );
          })}
        </div>
        {it && (
          <div className="flex items-center gap-3 rounded-2xl border-[1.5px] border-border bg-card p-3">
            <img src={itemArt(it.name, "voxel")} alt="" className="h-14 w-14" />
            <div className="min-w-0 flex-1">
              <div className="px-font truncate text-lg">{it.name}</div>
              <div className="text-xs text-muted-foreground">
                {it.quantity} {it.unit} in {place?.name}
              </div>
            </div>
            <span
              className="px-tag rounded-lg px-2 py-1 text-[#120E26]"
              style={{
                background: fresh(it) > 0.5 ? "#B6F35C" : fresh(it) > 0.25 ? "#FFC94A" : "#FF6FB5",
              }}
            >
              {left(it)}
            </span>
          </div>
        )}
        <Actions p={p} btn="rounded-xl border-[1.5px] border-border bg-card px-font" />
      </div>
    );
  }

  const cards = (place?.items ?? []).slice(0, 5);
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Tap a place to see what's inside.</p>
      <div>
        {places.slice(0, 4).map((pl, i) => (
          <button
            key={pl.id}
            type="button"
            onClick={() => setSel(i)}
            className="flex w-full items-start gap-2 border-t border-border py-1.5 text-left"
          >
            <span
              className={cn(
                "wide truncate text-[2.6rem] leading-none transition-colors duration-300 [-webkit-text-stroke:1.4px_var(--foreground)]",
                i === sel ? "text-foreground" : "text-transparent",
              )}
            >
              {pl.name}
            </span>
            <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-[1.5px] border-foreground text-[10px]">
              {pl.items.length}
            </span>
          </button>
        ))}
        <div className="border-t border-border" />
      </div>
      <div key={sel} className="relative h-48">
        {cards.map((i, k) => (
          <div
            key={i.id}
            className="absolute top-2 flex h-40 w-28 animate-rise flex-col rounded-[22px] p-3 shadow-[0_20px_40px_-18px_rgba(0,0,0,.35)]"
            style={{
              left: `${k * 17}%`,
              transform: `rotate(${-8 + k * 5}deg)`,
              background: ["#FFFFFF", "#E4E4E4", "#D7FF3A", "#FFFFFF", "#F4D9CF"][k],
              animationDelay: `${k * 60}ms`,
            }}
          >
            <img src={itemArt(i.name, "studio")} alt="" className="h-20 w-full object-contain" />
            <span className="mt-auto truncate text-sm">{i.name}</span>
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {left(i)}
            </span>
          </div>
        ))}
        {!cards.length && (
          <p className="pt-16 text-center text-sm text-muted-foreground">Nothing here yet.</p>
        )}
      </div>
      <div className="rounded-[22px] bg-[#1D1F22] p-5 text-white">
        <div className="flex flex-wrap items-center gap-3">
          <span className="wide text-3xl">Hello,</span>
          <button
            type="button"
            onClick={p.onAdd}
            className="flex h-10 items-center gap-2 rounded-full border-[1.5px] border-dashed border-[#D7FF3A] pl-1.5 pr-4 text-[15px] text-[#D7FF3A]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D7FF3A] text-[#1D1F22]">
              <Plus className="h-4 w-4" />
            </span>
            Add item
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <button
            type="button"
            onClick={p.onReceipt}
            className="flex h-8 items-center gap-1.5 rounded-full bg-[#33363b] px-3"
          >
            <Receipt className="h-3.5 w-3.5" /> Scan receipt
          </button>
          <button
            type="button"
            onClick={p.onCook}
            className="flex h-8 items-center gap-1.5 rounded-full bg-[#33363b] px-3"
          >
            <ChefHat className="h-3.5 w-3.5" /> Cook
          </button>
          <button
            type="button"
            onClick={p.onList}
            className="flex h-8 items-center gap-1.5 rounded-full bg-[#33363b] px-3"
          >
            <List className="h-3.5 w-3.5" /> All items
          </button>
        </div>
      </div>
    </div>
  );
}
