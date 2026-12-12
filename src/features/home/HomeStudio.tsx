import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { greeting, type HomeData } from "./data";

/** Text on a circle that turns slowly; the parent sizes it. */
export function RingText({ text, className }: { text: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      className={cn("skin-spin h-full w-full", className)}
      aria-hidden="true"
    >
      <defs>
        <path id="ring-path" d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0" />
      </defs>
      <text className="wide" fontSize="15" letterSpacing="2.5" fill="#B9BBBF">
        <textPath href="#ring-path">{text}</textPath>
      </text>
    </svg>
  );
}

function Row({
  desc,
  title,
  value,
  to,
}: {
  desc: string;
  title: string;
  value: string;
  to: "/gym" | "/pantry";
}) {
  return (
    <Link to={to} className="block border-b border-border py-3.5 animate-rise">
      <div className="text-sm text-muted-foreground">{desc}</div>
      <div className="mt-2 flex items-center justify-between">
        <span className="wide text-base">{title}</span>
        <span className="flex items-center gap-2.5 text-[15px]">
          {value}
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary">
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </span>
      </div>
    </Link>
  );
}

/** Studio: big wide type, a rotating "start session" ring around a clay dumbbell, and a hairline list. */
export function HomeStudio({ d }: { d: HomeData }) {
  const [open, setOpen] = useState(false);
  const [a, b] = d.next
    ? [d.next.name.split(" ")[0] ?? "", d.next.name.split(" ").slice(1).join(" ")]
    : ["Rest", "Day"];
  const day = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return (
    <div className="relative mx-auto max-w-md">
      <p className="text-sm text-muted-foreground">
        {day} · {greeting()}
        {d.name ? `, ${d.name}` : ""}
      </p>
      <div className="relative mt-2 h-72">
        <span className="wide absolute left-0 top-28 text-5xl">{a}</span>
        <span className="wide absolute right-0 top-28 text-5xl">{b}</span>
        <button
          type="button"
          onClick={() => d.next && setOpen(true)}
          aria-label={d.next ? `Start ${d.next.name}` : "No session"}
          className="absolute left-1/2 top-1/2 h-60 w-60 -translate-x-1/2 -translate-y-1/2"
        >
          <RingText
            text={
              d.next
                ? "START SESSION · START SESSION · START SESSION · "
                : "PLAN A SESSION · PLAN A SESSION · "
            }
          />
          <img
            src="/art/clay/dumbbell-blush.svg"
            alt=""
            className="skin-bob absolute left-1/2 top-1/2 h-28 w-32 -translate-x-1/2 -translate-y-1/2 mix-blend-multiply"
          />
        </button>
      </div>
      <div className="border-t border-border">
        <Row
          desc={d.next ? `Train with a plan, about ${d.minutes} minutes:` : "Train with a plan:"}
          title="Gym"
          value={d.next?.name ?? "Plan"}
          to="/gym"
        />
        <Row
          desc="Cook from what you have:"
          title="Pantry"
          value={`${d.itemCount} items`}
          to="/pantry"
        />
        <Row
          desc={d.soon.length ? "Use these first:" : "Your recipe book:"}
          title={d.soon.length ? "Soon" : "Cook"}
          value={d.soon.length ? (d.soon[0]?.name ?? "") : `${d.recipeCount} recipes`}
          to="/pantry"
        />
      </div>
      {d.next && (
        <div
          className="fixed inset-0 z-40 bg-[#1D1F22] px-5 pt-[calc(2.5rem+env(safe-area-inset-top))] text-white transition-[clip-path] duration-700 ease-[cubic-bezier(.65,0,.35,1)]"
          style={{ clipPath: `circle(${open ? 150 : 0}% at 50% 35%)` }}
          aria-hidden={!open}
        >
          <div className="flex justify-between text-xs uppercase tracking-wider">
            <span>About {d.minutes} min</span>
            <button type="button" onClick={() => setOpen(false)}>
              Close ✕
            </button>
          </div>
          <div className="wide mt-10 text-6xl leading-[0.9]">
            {a}
            <br />
            {b}
          </div>
          <ul className="mt-8">
            {d.next.items.slice(0, 6).map((it) => (
              <li key={it.id} className="border-t border-[#3a3c40] py-3.5 text-[15px]">
                {it.exercise.name}
              </li>
            ))}
          </ul>
          <Link
            to="/gym/workout/$id"
            params={{ id: d.next.id }}
            className="wide absolute inset-x-5 bottom-10 flex h-14 items-center justify-center rounded-full bg-[#D7FF3A] text-[#1D1F22]"
          >
            Start ▸
          </Link>
        </div>
      )}
    </div>
  );
}
