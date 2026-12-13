import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Flame, Play, X, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { greeting, type HomeData } from "./data";
import { MyAvatar } from "@/features/pet/MyAvatar";
import { itemArt } from "@/features/skins/art";

const OR = "#F05A28",
  LAV = "#E3B5FF",
  PINK = "#FFB8D7";
const w =
  "relative overflow-hidden rounded-[28px] animate-rise transition-transform duration-300 ease-out-soft hover:-translate-y-0.5 active:scale-[0.98]";

/** Widgets: Home as a board of phone widgets. Tapping the LED or the orange widget opens the session as a sheet. */
export function HomeWidgets({ d }: { d: HomeData }) {
  const [open, setOpen] = useState(false);
  const now = new Date();
  const soon = d.soon[0];
  const word = d.next?.name.split(" ")[0]?.slice(0, 6).toUpperCase() ?? "REST";
  return (
    <div className="relative mx-auto max-w-md space-y-3">
      <div
        className={cn(
          w,
          "relative bg-card p-5 pr-24 text-[22px] font-semibold leading-tight tracking-tight text-muted-foreground",
        )}
        data-pet-perch
      >
        <MyAvatar className="absolute bottom-2 right-2 h-20 w-20" />
        {greeting(now)}
        {d.name ? `, ${d.name}` : ""}.{" "}
        {d.next ? (
          <>
            <b className="text-primary">{d.next.name}</b> is next,{" "}
            <b style={{ color: LAV }}>{d.minutes} min</b>.
          </>
        ) : (
          "No session planned yet."
        )}{" "}
        <b className="text-foreground">{d.itemCount}</b> things in the kitchen.
      </div>
      <div className="grid grid-cols-2 gap-3" data-pet-perch>
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={!d.next}
          className={cn(w, "ledbg h-40 p-4 text-left")}
          style={{ animationDelay: "60ms" }}
        >
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6b6b6b]">
            Next · now
          </div>
          <div className="led mt-3 text-4xl leading-none text-primary">{word}</div>
          <div className="led text-4xl leading-none text-primary">
            {String(now.getHours()).padStart(2, "0")}
            <span className="skin-blink">:</span>
            {String(now.getMinutes()).padStart(2, "0")}
          </div>
          <div className="led mt-1.5 text-xl text-[#5a3a2e]">{d.minutes || "--"}M</div>
        </button>
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={!d.next}
          className={cn(w, "h-40 text-left")}
          style={{ background: OR, animationDelay: "120ms" }}
        >
          <img
            src="/art/clay/dumbbell-dark.svg"
            alt=""
            className="skin-bob absolute inset-x-4 top-7 h-24 w-[calc(100%-2rem)] object-contain"
          />
          <span className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-[#0E0E0E] text-white">
            <Play className="h-3.5 w-3.5" />
          </span>
          <span className="absolute bottom-3 left-3.5 text-base font-extrabold text-[#0E0E0E]">
            {d.next ? `Start ${d.next.name}` : "Plan a session"}
          </span>
        </button>
        <Link
          to="/pantry"
          search={{ sheet: "cook" }}
          className={cn(w, "h-40 p-4")}
          style={{ background: LAV, color: "#2a1838", animationDelay: "180ms" }}
        >
          <img
            src="/art/clay/ramen.svg"
            alt=""
            className="skin-bob absolute inset-x-3 top-1 h-28 w-[calc(100%-1.5rem)] object-contain [animation-delay:-1.2s]"
          />
          <div className="absolute bottom-3 left-3.5">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">Cook</div>
            <div className="text-base font-extrabold">{d.recipeCount} recipes</div>
          </div>
        </Link>
        <Link
          to="/pantry"
          className={cn(w, "h-40 p-4")}
          style={{ background: PINK, color: "#3a1426", animationDelay: "240ms" }}
        >
          <img
            src={soon ? itemArt(soon.name, "widgets", soon.category) : "/art/food/clay/avocado.svg"}
            alt=""
            className="absolute -right-1 top-3 h-24 w-24 object-contain"
          />
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">
            Use soon
          </div>
          <div className="mt-1 text-3xl font-extrabold tracking-tight">{d.soon.length}</div>
          <div className="text-xs font-semibold">items</div>
          {soon && (
            <span
              className="absolute bottom-3 left-3.5 max-w-[80%] truncate rounded-full bg-[#3a1426] px-2.5 py-1 text-[11px] font-semibold"
              style={{ color: PINK }}
            >
              {soon.name}
            </span>
          )}
        </Link>
        <div className={cn(w, "col-span-2 bg-card p-4")} style={{ animationDelay: "300ms" }}>
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary">
              <Flame className="h-4 w-4 text-primary" />
            </span>
            <span className="text-right text-xs">
              <b className="block text-sm">This week</b>
              <span className="text-muted-foreground">
                {d.weekDone} of {Math.max(d.sessions.length, d.weekDone)} sessions
              </span>
            </span>
          </div>
          <div className="mt-3 h-6 overflow-hidden rounded-full bg-secondary">
            <div
              className="skin-fill h-full rounded-full"
              style={{
                width: `${Math.min(100, (d.weekDone / Math.max(1, d.sessions.length)) * 100)}%`,
                background: "#D6F25A",
              }}
            />
          </div>
          <div className="mt-2 flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
            <Zap className="h-3 w-3" /> Charging…
          </div>
        </div>
      </div>

      {d.next && (
        <div
          className={cn(
            "fixed inset-x-2 bottom-2 z-40 mx-auto max-w-md rounded-[36px] p-6 text-[#0E0E0E] shadow-float transition-transform duration-500 ease-out-soft",
            open ? "translate-y-0" : "translate-y-[110%]",
          )}
          style={{ background: OR }}
          aria-hidden={!open}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em]">
              About {d.minutes} min
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0E0E0E] text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2 font-heading text-[84px] uppercase leading-[0.86]">
            {d.next.name}
          </div>
          <ul className="mt-4 font-semibold">
            {d.next.items.slice(0, 5).map((it) => (
              <li
                key={it.id}
                className="flex justify-between border-t border-black/25 py-3 text-sm"
              >
                <span className="truncate">{it.exercise.name}</span>
              </li>
            ))}
          </ul>
          <Link
            to="/gym/workout/$id"
            params={{ id: d.next.id }}
            className="mt-4 flex h-14 items-center justify-center gap-2 rounded-full bg-[#0E0E0E] font-bold text-white"
          >
            <Play className="h-4 w-4" /> Start session
          </Link>
        </div>
      )}
      <p className="pt-1 text-center text-xs text-muted-foreground">Tap a widget to open it</p>
    </div>
  );
}
