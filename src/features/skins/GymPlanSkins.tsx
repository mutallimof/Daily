import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Play, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { estimateMinutes } from "@/features/gym/workout";
import type { Session } from "@/features/gym/data";
import { gymArt } from "./art";

type Props = { sessions: Session[]; nextId: string | null; onAdd: () => void };
const meta = (s: Session) =>
  `${s.items.length} ${s.items.length === 1 ? "exercise" : "exercises"} · ${s.items.length ? estimateMinutes(s.items) : 0} min`;

const TINTS = [
  { bg: "#F05A28", ink: "#0E0E0E" },
  { bg: "#E3B5FF", ink: "#2a1838" },
  { bg: "#B9C46A", ink: "#1d1f12" },
  { bg: "#FFB8D7", ink: "#3a1426" },
];

/** Widgets: one tinted widget per session with clay kit; tap to flip it and see the exercises. */
export function GymPlanWidgets({ sessions, nextId, onAdd }: Props) {
  const [flipped, setFlipped] = useState<string | null>(null);
  const next = sessions.find((s) => s.id === nextId);
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <h1 className="text-[5.5rem] leading-[0.85]">Plan</h1>
        <span className="mt-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-foreground text-sm font-extrabold">
          {sessions.length}
        </span>
      </div>
      {next && (
        <Link
          to="/gym/workout/$id"
          params={{ id: next.id }}
          className="ledbg flex h-14 items-center justify-between rounded-[22px] px-4"
        >
          <span className="led truncate text-xl text-primary">NEXT▸{next.name.toUpperCase()}</span>
          <span className="led text-xl text-primary">
            {next.items.length ? estimateMinutes(next.items) : 0}
            <span className="skin-blink">:</span>00
          </span>
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {sessions.map((s, i) => {
          const t = TINTS[i % TINTS.length]!;
          const on = flipped === s.id;
          return (
            <div
              key={s.id}
              className="animate-rise [perspective:800px]"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <button
                type="button"
                onClick={() => setFlipped(on ? null : s.id)}
                aria-label={`${s.name}, tap to ${on ? "hide" : "see"} exercises`}
                className="relative block h-52 w-full text-left transition-transform duration-500 ease-out-soft [transform-style:preserve-3d]"
                style={{ transform: on ? "rotateY(180deg)" : "none" }}
              >
                <span
                  className="absolute inset-0 overflow-hidden rounded-[28px] p-3.5 [backface-visibility:hidden]"
                  style={{ background: t.bg, color: t.ink }}
                >
                  <span className="block text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">
                    {meta(s)}
                  </span>
                  <img
                    src={gymArt(s.name, "widgets", i)}
                    alt=""
                    className="skin-bob absolute inset-x-3 top-8 h-24 w-[calc(100%-1.5rem)] object-contain"
                    style={{ animationDelay: `-${i * 0.7}s` }}
                  />
                  <span className="absolute inset-x-3.5 bottom-3 font-heading text-3xl uppercase leading-[0.85]">
                    {s.name}
                  </span>
                </span>
                <span className="absolute inset-0 overflow-hidden rounded-[28px] bg-card p-3.5 [backface-visibility:hidden] [transform:rotateY(180deg)]">
                  <span
                    className="block text-[10px] font-bold uppercase tracking-[0.14em]"
                    style={{ color: t.bg }}
                  >
                    {s.name}
                  </span>
                  <span className="mt-1 block space-y-0">
                    {s.items.slice(0, 5).map((it) => (
                      <span
                        key={it.id}
                        className="block truncate border-t border-border py-1.5 text-xs font-semibold"
                      >
                        {it.exercise.name}
                      </span>
                    ))}
                    {!s.items.length && (
                      <span className="block py-1.5 text-xs text-muted-foreground">
                        No exercises yet
                      </span>
                    )}
                  </span>
                </span>
              </button>
              <div className="mt-1.5 flex gap-1.5">
                <Link
                  to="/gym/session/$id"
                  params={{ id: s.id }}
                  className="flex h-9 flex-1 items-center justify-center rounded-full bg-card text-xs font-semibold"
                >
                  Edit
                </Link>
                {s.items.length > 0 && (
                  <Link
                    to="/gym/workout/$id"
                    params={{ id: s.id }}
                    aria-label={`Start ${s.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-full"
                    style={{ background: t.bg, color: t.ink }}
                  >
                    <Play className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </div>
          );
        })}
        <button
          type="button"
          onClick={onAdd}
          className="flex h-52 flex-col items-center justify-center gap-2 rounded-[28px] border-2 border-dashed border-border text-sm font-semibold text-muted-foreground"
        >
          <Plus className="h-5 w-5" /> Add session
        </button>
      </div>
    </div>
  );
}

const RARITY = [
  { name: "Epic", c: "#9B6BFF", bg: "#2E1F5E" },
  { name: "Rare", c: "#5AA9FF", bg: "#1C2A55" },
  { name: "Legendary", c: "#FFC94A", bg: "#3A2C14" },
  { name: "Common", c: "#8C86B0", bg: "#2A2152" },
];

/** Voxel: sessions are quests with a rarity and XP; the next one glows. */
export function GymPlanVoxel({ sessions, nextId, onAdd }: Props) {
  const total = sessions.reduce((n, s) => n + (s.items.length ? estimateMinutes(s.items) : 0), 0);
  return (
    <div className="space-y-3">
      <div
        className="relative overflow-hidden rounded-2xl border-[1.5px] border-border p-4"
        style={{ background: "linear-gradient(135deg,#3B2A7A,#5B3FB0)" }}
      >
        <img
          src="/art/vox/kettle.svg"
          alt=""
          className="skin-bob absolute -right-1 -top-1 h-32 w-32"
        />
        <div className="px-tag text-[#FFC94A]">This week</div>
        <div className="px-font mt-1 text-3xl leading-tight">
          {sessions.length} quests
          <br />
          {Math.floor(total / 60)} h {total % 60} m
        </div>
      </div>
      <div className="space-y-2.5">
        {sessions.map((s, i) => {
          const r = RARITY[i % RARITY.length]!;
          const next = s.id === nextId;
          return (
            <div
              key={s.id}
              className={cn(
                "flex animate-rise items-center gap-3 rounded-2xl border-2 p-2.5",
                next && "shadow-[0_0_18px_rgba(182,243,92,.45)]",
              )}
              style={{ borderColor: r.c, background: r.bg, animationDelay: `${i * 60}ms` }}
            >
              <Link
                to="/gym/session/$id"
                params={{ id: s.id }}
                className="flex min-w-0 flex-1 items-center gap-3"
              >
                <span className="h-16 w-16 shrink-0 rounded-xl bg-white/5 p-1.5">
                  <img src={gymArt(s.name, "voxel", i)} alt="" className="h-full w-full" />
                </span>
                <span className="min-w-0">
                  <span className="px-tag block" style={{ color: r.c }}>
                    {r.name}
                    {next ? " · next" : ""}
                  </span>
                  <span className="px-font block truncate text-xl">{s.name}</span>
                  <span className="block text-xs text-muted-foreground">{meta(s)}</span>
                </span>
              </Link>
              {s.items.length > 0 ? (
                <Link
                  to="/gym/workout/$id"
                  params={{ id: s.id }}
                  className="px-font flex h-11 shrink-0 items-center rounded-xl bg-primary px-3 text-primary-foreground shadow-[0_3px_0_#6E9E2E]"
                >
                  +{20 + s.items.length * 15} XP ▸
                </Link>
              ) : (
                <span className="px-tag text-muted-foreground">empty</span>
              )}
            </div>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onAdd}
        className="px-font flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border text-muted-foreground"
      >
        <Plus className="h-4 w-4" /> New quest
      </button>
    </div>
  );
}

const DECK = ["#1D1F22", "#D7FF3A", "#FFFFFF", "#E4E4E4"];

/** Studio: a fanned deck of session cards; tap to shuffle. A hairline spec table describes the top card. */
export function GymPlanStudio({ sessions, nextId, onAdd }: Props) {
  const start = Math.max(
    0,
    sessions.findIndex((s) => s.id === nextId),
  );
  const [top, setTop] = useState(start);
  const n = sessions.length;
  const cur = sessions[top % Math.max(1, n)];
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2">
        <h1 className="text-6xl">Plan</h1>
        <span className="mt-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-foreground text-xs font-bold">
          {n}
        </span>
      </div>
      {n > 0 && (
        <button
          type="button"
          onClick={() => setTop((t) => (t + 1) % n)}
          aria-label="Next session card"
          className="relative mx-auto mt-10 block h-80 w-60 -translate-x-4"
        >
          {sessions.map((s, i) => {
            const k = (i - (top % n) + n) % n;
            const dark = DECK[i % 4] === "#1D1F22";
            return (
              <span
                key={s.id}
                className="absolute inset-0 overflow-hidden rounded-3xl text-left shadow-[0_20px_40px_-18px_rgba(0,0,0,.35)] transition-transform duration-700 ease-out-soft"
                style={{
                  background: DECK[i % 4],
                  color: dark ? "#fff" : "#1D1F22",
                  zIndex: 10 - k,
                  transform: `translate(${Math.min(k, 3) * 12}px, ${-Math.min(k, 3) * 8}px) rotate(${Math.min(k, 3) * 4}deg)`,
                }}
              >
                <span className="block p-4 text-xs uppercase tracking-wider">{meta(s)}</span>
                <img
                  src={gymArt(s.name, "studio", i)}
                  alt=""
                  className="skin-bob absolute inset-x-8 top-14 h-36 w-[calc(100%-4rem)] object-contain"
                />
                <span className="wide absolute bottom-4 left-4 right-4 text-3xl leading-[0.9]">
                  {s.name}
                </span>
              </span>
            );
          })}
        </button>
      )}
      {cur && (
        <div>
          <p className="mb-2 text-sm text-muted-foreground">
            Tap the deck to shuffle · {(top % n) + 1} / {n}
          </p>
          {[
            ["Session", cur.name],
            ["Exercises", String(cur.items.length)],
            ["Duration", `${cur.items.length ? estimateMinutes(cur.items) : 0} min`],
            ["First move", cur.items[0]?.exercise.name ?? "—"],
          ].map(([a, b]) => (
            <div key={a} className="flex justify-between border-t border-border py-2.5">
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                {a}
              </span>
              <span className="text-[15px]">{b}</span>
            </div>
          ))}
          <div className="flex gap-2 border-t border-border pt-3">
            <Link
              to="/gym/session/$id"
              params={{ id: cur.id }}
              className="wide flex h-12 flex-1 items-center justify-center rounded-full border-[1.5px] border-foreground text-sm"
            >
              Edit
            </Link>
            {cur.items.length > 0 && (
              <Link
                to="/gym/workout/$id"
                params={{ id: cur.id }}
                className="wide flex h-12 flex-[2] items-center justify-center rounded-full bg-[#1D1F22] text-sm text-[#D7FF3A]"
              >
                Start ▸
              </Link>
            )}
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={onAdd}
        className="flex h-12 w-full items-center justify-center gap-3 rounded-full border-[1.5px] border-dashed border-foreground text-sm"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D7FF3A]">
          <Plus className="h-4 w-4" />
        </span>{" "}
        Add session
      </button>
    </div>
  );
}
