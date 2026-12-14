import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Dumbbell, Sparkles, Utensils, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { OPEN_CHAT_EVENT } from "@/components/ChatPanel";
import { daysUntil, type HomeData } from "./data";
import { soonLabel } from "./today";
import { ShowMe } from "./ShowMe";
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
  // the real XP from the database when it is there (migration 0022), else the old estimate from this week
  const level = d.level ?? 1 + Math.floor(d.weekDone / 2);
  const xp =
    d.levelShare != null
      ? Math.round(d.levelShare * 100)
      : Math.min(100, (d.weekDone % 2) * 50 + 12);
  const place = PLACES.find((p) => p.id === pick);
  type Quest = {
    t: string;
    sub?: string | undefined;
    x?: number;
    value?: string;
    bar?: number;
    c: string;
    done: boolean;
  };
  const eatShare = d.eatenKcal / Math.max(1, d.targetKcal);
  const quests: Quest[] = [
    {
      t: d.workoutToday ? "Workout done" : d.next ? `Beat ${d.next.name}` : "Plan your first quest",
      sub: !d.workoutToday && d.next ? `${d.next.items.length} moves, ${d.minutes} min` : undefined,
      x: 50,
      c: "#FF6FB5",
      done: d.workoutToday,
    },
    {
      t: "Eat on target",
      value: `${Math.round(d.eatenKcal)} / ${d.targetKcal}`,
      bar: Math.min(1, eatShare),
      c: "#B6F35C",
      done: eatShare >= 0.9 && eatShare <= 1.1,
    },
    d.tonight
      ? {
          t: `${d.tonight.slot === "lunch" ? "Lunch" : "Dinner"}: ${d.tonight.title}`,
          sub: d.tonight.cook
            ? d.tonight.cook === "You"
              ? "you cook"
              : `${d.tonight.cook} cooks`
            : "no cook yet",
          x: 20,
          c: "#FFC94A",
          done: false,
        }
      : { t: "Cook from what you have", x: 20, c: "#FFC94A", done: false },
    { t: "Weigh in", x: 10, c: "#9FF3FF", done: d.weighedToday },
  ];
  const soon = d.soon[0];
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
        <span className="px-tag text-muted-foreground">
          {d.xp != null && d.nextXp != null ? `XP ${d.xp} / ${d.nextXp}` : `XP ${xp * 10} / 1000`}
          {d.streak ? ` · ${d.streak} day streak` : ""}
        </span>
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
        {d.setup && !pick && (
          <div className="absolute inset-x-3 bottom-3 rounded-[10px] border-2 border-[#1A1438] bg-[#EDE9FF] px-2.5 py-2 text-[#1A1438] shadow-[0_4px_0_rgba(0,0,0,0.35)]">
            <span
              className="absolute -top-2 left-[55%] h-3.5 w-3.5 rotate-45 border-l-2 border-t-2 border-[#1A1438] bg-[#EDE9FF]"
              aria-hidden="true"
            />
            <span className="px-tag block text-[8px] text-[#6a3fd1]">
              QUEST {d.setup.n} OF {d.setupTotal} · SETUP
            </span>
            <span className="block text-[13px] leading-snug">{d.setup.say}</span>
            <ShowMe
              step={d.setup}
              label="Show me, I'll walk you there ›"
              className="px-font inline-flex min-h-8 items-center text-[13px] text-[#3c6b0c] underline-offset-4 hover:underline"
            />
          </div>
        )}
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
              : `${quests.filter((q) => q.done).length} of ${quests.length} done`}
          </span>
        </div>
        {place
          ? detail[place.id].map((t) => (
              <div key={t} className="border-t border-border px-3 py-2.5 text-sm">
                {t}
              </div>
            ))
          : quests.map((q) => (
              <div key={q.t} className="border-t border-border px-3 py-2.5">
                <div className="flex items-center gap-3">
                  <span
                    className="h-6 w-6 shrink-0 rounded-md border-2"
                    style={{ borderColor: q.c, background: q.done ? q.c : "transparent" }}
                    aria-label={q.done ? "done" : undefined}
                  />
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate text-sm",
                      q.done && "text-muted-foreground line-through",
                    )}
                  >
                    {q.t}
                    {q.sub && <span className="text-xs text-muted-foreground"> · {q.sub}</span>}
                  </span>
                  {q.value ? (
                    <span className="px-font shrink-0 text-[13px]" style={{ color: q.c }}>
                      {q.value}
                    </span>
                  ) : (
                    <span className="px-tag shrink-0" style={{ color: q.c }}>
                      +{q.x} XP
                    </span>
                  )}
                </div>
                {q.bar != null && (
                  <div className="ml-9 mt-1.5 h-1.5 rounded bg-[#14102A]">
                    <div
                      className="h-full rounded"
                      style={{ width: `${q.bar * 100}%`, background: q.c }}
                    />
                  </div>
                )}
              </div>
            ))}
        {!place && (
          <div className="grid grid-cols-2 gap-1.5 px-2 pt-2">
            <Link
              to="/pantry"
              className="flex min-h-11 items-center rounded-[10px] border-[1.5px] border-border bg-[#14102A] px-2.5 text-xs"
            >
              {soon?.expires_on ? (
                <span className="truncate">
                  Save the {soonLabel(soon.name, daysUntil(soon.expires_on))}
                </span>
              ) : (
                <span className="text-muted-foreground">Nothing goes off soon</span>
              )}
            </Link>
            <Link
              to="/pantry"
              search={{ sheet: "cook", view: "shopping" }}
              className="flex min-h-11 items-center justify-between rounded-[10px] border-[1.5px] border-border bg-[#14102A] px-2.5 text-xs"
            >
              <span>
                Shopping{d.members > 1 && <span className="text-[#5AA9FF]"> · shared</span>}
              </span>
              <span className="px-font text-base text-[#5AA9FF]">{d.shoppingCount}</span>
            </Link>
          </div>
        )}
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
