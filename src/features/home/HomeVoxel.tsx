import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Dumbbell, Sparkles, Utensils, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { OPEN_CHAT_EVENT } from "@/components/ChatPanel";
import type { HomeData } from "./data";
import { MyAvatar } from "@/features/pet/MyAvatar";

type Place = {
  id: "gym" | "pantry" | "ai";
  label: string;
  icon: LucideIcon;
  color: string;
  x: number;
  y: number;
};
/** Where each building's label sits on the town picture, in percent of its box. */
const PLACES: Place[] = [
  { id: "gym", label: "Gym", icon: Dumbbell, color: "#FF6FB5", x: 50, y: 17 },
  { id: "pantry", label: "Pantry", icon: Utensils, color: "#FFC94A", x: 73, y: 35 },
  { id: "ai", label: "AI coach", icon: Sparkles, color: "#9FF3FF", x: 24, y: 64 },
];

const btn =
  "px-font flex h-12 w-full items-center justify-center rounded-xl bg-primary text-lg text-primary-foreground shadow-[0_4px_0_#6E9E2E] active:translate-y-0.5 active:shadow-[0_1px_0_#6E9E2E]";

/** Voxel: Home is a small town with three buildings: the gym, the pantry (kitchen and cooking) and the AI coach's tower. */
export function HomeVoxel({ d }: { d: HomeData }) {
  const [pick, setPick] = useState<Place["id"] | null>(null);
  const sub: Record<Place["id"], string> = {
    gym: d.next ? `${d.next.name} next` : "Plan a quest",
    pantry: `${d.itemCount} items`,
    ai: "Ask anything",
  };
  const level = 1 + Math.floor(d.weekDone / 2);
  const xp = Math.min(100, (d.weekDone % 2) * 50 + 12);
  const place = PLACES.find((p) => p.id === pick);
  const quests = [
    {
      t: d.next ? `Beat ${d.next.name}` : "Plan your first quest",
      x: 120,
      c: "#FF6FB5",
      done: false,
    },
    {
      t: d.soon.length ? `Use ${d.soon[0]?.name}` : "Stock the pantry",
      x: 40,
      c: "#FFC94A",
      done: d.soon.length === 0 && d.itemCount > 0,
    },
    { t: "Cook from what you have", x: 60, c: "#B6F35C", done: false },
  ];
  const detail: Record<Place["id"], string[]> = {
    gym: [
      d.next
        ? `${d.next.name}: ${d.next.items.length} moves, about ${d.minutes} min`
        : "No session planned yet",
      `${d.weekDone} sessions this week`,
    ],
    pantry: [
      `${d.itemCount} things in the kitchen`,
      d.soon.length
        ? `${d.soon.length} to use soon: ${d.soon
            .slice(0, 2)
            .map((s) => s.name)
            .join(", ")}`
        : "Nothing going off soon",
    ],
    ai: ["Plan sessions, swap exercises, ask what to cook", "Talks to your plan and pantry"],
  };
  return (
    <div className="relative mx-auto max-w-md">
      <div className="mb-2 flex items-center justify-between">
        <span className="px-tag text-muted-foreground">XP {xp * 10} / 1000</span>
        <span className="px-tag rounded-full bg-[#FFC94A] px-2 py-1 text-[#3a2a00]">
          LV {level}
        </span>
      </div>
      <div className="h-3 overflow-hidden rounded border-[1.5px] border-border bg-[#14102A]">
        <div
          className="skin-fill h-full"
          style={{
            width: `${xp}%`,
            background: "repeating-linear-gradient(90deg,#B6F35C 0 10px,#9FDA48 10px 12px)",
          }}
        />
      </div>
      <div className="relative -mx-4 aspect-square overflow-hidden" data-pet-perch>
        <div
          className="absolute left-0 top-[8%] h-6 w-24 rounded-full bg-white/10"
          style={{ animation: "skin-cloud 38s linear infinite" }}
        />
        <img
          src="/art/vox/town.webp"
          alt="A small voxel town with a gym, a pantry and the AI coach's tower"
          className="absolute inset-0 h-full w-full"
        />
        <MyAvatar className="skin-bob absolute left-[47%] top-[52%] h-20 w-20" />
        {PLACES.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPick(pick === p.id ? null : p.id)}
            aria-pressed={pick === p.id}
            className={cn(
              "absolute flex -translate-x-1/2 -translate-y-full animate-pop items-center gap-2 rounded-full border border-white/15 bg-[#120E26]/90 py-1.5 pl-1.5 pr-3.5 text-left backdrop-blur transition",
              pick === p.id && "ring-2 ring-primary",
            )}
            style={{ left: `${p.x}%`, top: `${p.y}%`, animationDelay: `${400 + i * 120}ms` }}
          >
            <span
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#120E26]"
              style={{ background: p.color }}
            >
              <p.icon className="h-3.5 w-3.5" />
            </span>
            <span className="leading-tight">
              <span className="px-font block text-sm">{p.label}</span>
              <span className="text-[11px] text-muted-foreground">{sub[p.id]}</span>
            </span>
          </button>
        ))}
      </div>
      <section className="rounded-2xl border-[1.5px] border-border bg-card p-1 pt-3">
        <div className="flex justify-between px-3 pb-2">
          <span className="px-font text-lg">{place ? place.label : "Daily quests"}</span>
          <span className="px-tag text-muted-foreground">
            {place
              ? "Tap the label again to close"
              : `${quests.filter((q) => q.done).length} of 3 done`}
          </span>
        </div>
        {place
          ? detail[place.id].map((t) => (
              <div key={t} className="border-t border-border px-3 py-2.5 text-sm">
                {t}
              </div>
            ))
          : quests.map((q) => (
              <div key={q.t} className="flex items-center gap-3 border-t border-border px-3 py-2.5">
                <span
                  className="h-6 w-6 rounded-md border-2"
                  style={{ borderColor: q.c, background: q.done ? q.c : "transparent" }}
                />
                <span
                  className={cn(
                    "flex-1 truncate text-sm",
                    q.done && "text-muted-foreground line-through",
                  )}
                >
                  {q.t}
                </span>
                <span className="px-tag" style={{ color: q.c }}>
                  +{q.x} XP
                </span>
              </div>
            ))}
        <div className="p-2">
          {place?.id === "ai" ? (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(OPEN_CHAT_EVENT))}
              className={btn}
            >
              Ask the coach ▸
            </button>
          ) : place?.id === "pantry" ? (
            <Link to="/pantry" className={btn}>
              Enter the pantry ▸
            </Link>
          ) : place?.id === "gym" ? (
            <Link to="/gym" className={btn}>
              Enter the gym ▸
            </Link>
          ) : d.next ? (
            <Link to="/gym/workout/$id" params={{ id: d.next.id }} className={btn}>
              Start {d.next.name} ▸
            </Link>
          ) : (
            <Link to="/gym" className={btn}>
              Open the gym ▸
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
