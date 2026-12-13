import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Logo, LogoMark } from "@/components/Logo";
import { SHARE_META, SITE_URL } from "@/lib/site";

const TITLE = "Daily: your gym and your kitchen in one app";
const DESCRIPTION =
  "Plan gym sessions, keep a pantry you can see, cook from what you have, and ask an AI coach. Two looks: phone widgets or a voxel town.";
const GITHUB = "https://github.com/mutallimof/Daily";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: SITE_URL },
      ...SHARE_META,
    ],
  }),
  component: Index,
});

/** Fades a block in the first time it scrolls into view. Without an observer (old browsers, tests) it is simply shown. */
function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return (
    <div
      ref={ref}
      className={cn(
        "transition-all duration-700 ease-out-soft",
        seen ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
        className,
      )}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

const cap = "text-[10px] font-bold uppercase tracking-[0.14em]";
const phone =
  "relative w-[15.5rem] shrink-0 overflow-hidden rounded-[2.6rem] border-[6px] border-[#2A2A2D] shadow-[0_40px_80px_-30px_rgba(0,0,0,.8)]";

/** The Widgets look, drawn small: a sentence widget, the LED display and three tinted widgets. */
function WidgetsPhone() {
  return (
    <div className={cn(phone, "-rotate-3 bg-[#0E0E0E] p-3 text-[#F5F5F7]")} aria-hidden="true">
      <div className="flex items-center justify-between px-1 pb-2 pt-1">
        <LogoMark skin="widgets" className="h-4 w-5" />
        <span className={cn(cap, "text-[#8E8E93]")}>Mon 18:00</span>
      </div>
      <div className="rounded-[18px] bg-[#1C1C1E] p-3 text-[13px] font-semibold leading-snug text-[#8E8E93]">
        Good evening. <b className="text-[#F05A28]">Push day</b> is next,{" "}
        <b className="text-[#E3B5FF]">45 min</b>. <b className="text-white">23</b> things in the
        kitchen.
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="ledbg h-28 rounded-[18px] p-2.5">
          <div className={cn(cap, "text-[8px] text-[#666]")}>Next</div>
          <div className="led text-2xl leading-none text-[#F05A28]">PUSH</div>
          <div className="led text-2xl leading-none text-[#F05A28]">
            18<span className="skin-blink">:</span>00
          </div>
        </div>
        <div className="relative h-28 rounded-[18px] bg-[#F05A28]">
          <img
            src="/art/clay/dumbbell-dark.svg"
            alt=""
            className="skin-bob absolute inset-x-2 top-4 h-16 w-[calc(100%-1rem)]"
          />
          <span className="absolute bottom-2 left-2.5 text-[11px] font-extrabold text-[#0E0E0E]">
            Start
          </span>
        </div>
        <div className="relative h-28 rounded-[18px] bg-[#E3B5FF] text-[#2a1838]">
          <img
            src="/art/clay/ramen.svg"
            alt=""
            className="skin-bob absolute inset-x-1 top-0 h-20 w-[calc(100%-.5rem)] [animation-delay:-1s]"
          />
          <span className="absolute bottom-2 left-2.5 text-[11px] font-extrabold">
            Ramen tonight
          </span>
        </div>
        <div className="relative h-28 rounded-[18px] bg-[#FFB8D7] text-[#3a1426]">
          <img
            src="/art/food/clay/avocado.svg"
            alt=""
            className="absolute -right-1 top-2 h-14 w-14"
          />
          <div className="p-2.5">
            <div className={cn(cap, "text-[8px] opacity-80")}>Use soon</div>
            <div className="text-xl font-extrabold">3</div>
          </div>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5">
        {["milk", "egg", "tomato", "cheese", "bread", "carrot", "chicken", "berries"].map((k) => (
          <div key={k} className="rounded-xl bg-[#1C1C1E] p-1">
            <img src={`/art/food/clay/${k}.svg`} alt="" className="h-10 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** The Voxel look, drawn small: the town with its three buildings and a quest list. */
function VoxelPhone() {
  return (
    <div
      className={cn(
        phone,
        "translate-y-10 rotate-3 bg-gradient-to-b from-[#120E26] to-[#2A1D57] p-3 text-[#EDE9FF]",
      )}
      aria-hidden="true"
    >
      <div className="flex items-center justify-between px-1 pb-1 pt-1">
        <span className="px-tag text-[#9B93C7]">XP 620</span>
        <span className="px-tag rounded-full bg-[#FFC94A] px-1.5 text-[#3a2a00]">LV 7</span>
      </div>
      <div className="h-2 overflow-hidden rounded bg-[#14102A]">
        <div className="h-full w-3/5 bg-[#B6F35C]" />
      </div>
      <div className="relative -mx-3 aspect-square">
        <img src="/art/vox/town.webp" alt="" className="absolute inset-0 h-full w-full" />
        {[
          ["Gym", "#FF6FB5", 50, 17],
          ["Pantry", "#FFC94A", 72, 35],
          ["AI coach", "#9FF3FF", 24, 64],
        ].map(([t, c, x, y]) => (
          <span
            key={t as string}
            className="px-font absolute -translate-x-1/2 -translate-y-full rounded-full border border-white/15 bg-[#120E26]/90 px-2 py-0.5 text-[10px]"
            style={{ left: `${x}%`, top: `${y}%`, color: c as string }}
          >
            {t}
          </span>
        ))}
      </div>
      <div className="rounded-xl border border-[#3A2E6B] bg-[#211A42] p-2 text-[11px]">
        {[
          ["Beat Push day", "+120", "#FF6FB5"],
          ["Use the avocado", "+40", "#FFC94A"],
          ["Cook from the bag", "+60", "#B6F35C"],
        ].map(([t, x, c]) => (
          <div
            key={t}
            className="flex justify-between border-b border-[#3A2E6B] py-1.5 last:border-0"
          >
            <span>{t}</span>
            <span className="px-tag" style={{ color: c }}>
              {x} XP
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const FEATURES: {
  n: string;
  title: string;
  text: string;
  art: string[];
  bg: string;
  ink: string;
}[] = [
  {
    n: "01 Gym",
    title: "Sessions, sets and rest.",
    text: "Build a plan, start a session, tick sets. The rest timer runs on its own, and a calendar shows the month.",
    art: ["/art/clay/dumbbell-dark.svg", "/art/vox/kettle.svg"],
    bg: "#F05A28",
    ink: "#0E0E0E",
  },
  {
    n: "02 Pantry",
    title: "See your whole kitchen.",
    text: "Scan a receipt and the fridge, freezer and shelves fill themselves, each item drawn, with what goes off first.",
    art: ["/art/food/clay/milk.svg", "/art/food/vox/tomato.svg", "/art/food/clay/bread.svg"],
    bg: "#B9C46A",
    ink: "#1d1f12",
  },
  {
    n: "03 Cook",
    title: "Meals from what you have.",
    text: "Recipes ranked by what is already in your kitchen. A week plan for any number of people, calories counted.",
    art: ["/art/clay/ramen.svg", "/art/vox/bowl.svg"],
    bg: "#E3B5FF",
    ink: "#2a1838",
  },
  {
    n: "04 AI coach",
    title: "Ask, and it changes the plan.",
    text: "Swap an exercise, plan next week, ask what to cook tonight. It reads your plan and your pantry. Optional.",
    art: ["/art/vox/tower.svg"],
    bg: "#FFB8D7",
    ink: "#3a1426",
  },
];

function Index() {
  const navigate = useNavigate();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/home" });
    });
  }, [navigate]);

  return (
    <div className="min-h-dvh overflow-x-clip bg-[#0E0E0E] text-[#F5F5F7]">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 pb-2 pt-[calc(1.25rem+env(safe-area-inset-top))]">
        <a href="/" aria-label="Daily, home">
          <Logo skin="widgets" markClassName="h-7 w-9" />
        </a>
        <nav className="flex items-center gap-6 text-sm" aria-label="Main">
          <a
            href="#features"
            className="hidden text-[#8E8E93] transition-colors hover:text-white sm:block"
          >
            Features
          </a>
          <a
            href="#looks"
            className="hidden text-[#8E8E93] transition-colors hover:text-white sm:block"
          >
            Two looks
          </a>
          <Link
            to="/auth"
            className="press rounded-full bg-[#F5F5F7] px-5 py-2.5 font-semibold text-[#0E0E0E] transition-transform hover:-translate-y-0.5"
          >
            Open the app
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid w-full max-w-5xl items-center gap-10 px-6 pb-24 pt-10 lg:grid-cols-2">
          <div className="min-w-0 animate-rise space-y-6">
            <p className={cn(cap, "text-[#8E8E93]")}>Gym · Pantry · Cook · AI coach</p>
            <h1 className="font-heading text-[clamp(3.2rem,7vw,5.6rem)] uppercase leading-[0.86]">
              Your gym and your kitchen. <span className="text-[#F05A28]">One app.</span>
            </h1>
            <p className="max-w-md text-lg leading-relaxed text-[#B0B0B5]">
              Train with a plan, see everything in your fridge and shelves, cook from what you have,
              and ask a coach when you are stuck.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/auth"
                className="press rounded-full bg-[#F05A28] px-7 py-3.5 font-semibold text-[#0E0E0E] transition-transform hover:-translate-y-0.5"
              >
                Get started, it is free
              </Link>
              <Link
                to="/demo"
                className="press rounded-full border border-[#F05A28] px-7 py-3.5 font-semibold text-[#F05A28] transition-transform hover:-translate-y-0.5"
              >
                Try the demo
              </Link>
              <a
                href={GITHUB}
                className="press rounded-full border border-[#3a3a3e] px-7 py-3.5 font-semibold transition-transform hover:-translate-y-0.5"
              >
                View on GitHub
              </a>
            </div>
          </div>
          <div id="looks" className="flex min-w-0 justify-center">
            <div className="-mb-48 flex origin-top scale-[0.64] gap-6 pb-10 sm:mb-0 sm:scale-100">
              <WidgetsPhone />
              <VoxelPhone />
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto w-full max-w-5xl px-6 pb-20">
          <Reveal className="mb-5 flex items-baseline justify-between gap-4">
            <h2 className="font-heading text-5xl uppercase leading-none sm:text-6xl">
              Four things, done well
            </h2>
          </Reveal>
          <div className="grid gap-4 md:grid-cols-2">
            {FEATURES.map((f, i) => (
              <Reveal key={f.n} delay={(i % 2) * 80}>
                <div
                  className="lift relative flex min-h-72 flex-col justify-between overflow-hidden rounded-[2rem] p-7"
                  style={{ background: f.bg, color: f.ink }}
                >
                  <div className="relative z-10 max-w-[56%] space-y-2">
                    <p className={cn(cap, "opacity-80")}>{f.n}</p>
                    <p className="font-heading text-4xl uppercase leading-[0.9]">{f.title}</p>
                    <p className="text-sm leading-relaxed opacity-80">{f.text}</p>
                  </div>
                  <div className="absolute -right-2 bottom-2 flex items-end">
                    {f.art.map((a, k) => (
                      <img
                        key={a}
                        src={a}
                        alt=""
                        className="skin-bob h-24 w-24 sm:h-28 sm:w-28"
                        style={{ animationDelay: `-${k * 0.8}s` }}
                      />
                    ))}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="mx-auto w-full max-w-5xl px-6 pb-20">
          <Reveal className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[2rem] bg-[#1C1C1E] p-7">
              <LogoMark skin="widgets" className="h-6 w-8" />
              <p className="mt-4 font-heading text-4xl uppercase leading-none">Widgets</p>
              <p className="mt-2 text-sm text-[#B0B0B5]">
                Your day as a board of phone widgets: an LED display for the next session, clay
                drawings for food and kit.
              </p>
            </div>
            <div className="rounded-[2rem] border border-[#3A2E6B] bg-gradient-to-br from-[#120E26] to-[#2A1D57] p-7">
              <LogoMark skin="voxel" className="h-8 w-8" />
              <p className="px-font mt-3 text-4xl leading-none">Voxel town</p>
              <p className="mt-2 text-sm text-[#B0B0B5]">
                The same app as a small town: sessions are quests, the pantry is a bag of items, the
                coach lives in a tower.
              </p>
            </div>
          </Reveal>
          <p className="mt-3 text-center text-sm text-[#8E8E93]">
            Switch between them any time in Profile.
          </p>
        </section>

        <section id="privacy" className="mx-auto w-full max-w-5xl px-6 pb-14">
          <Reveal>
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-[1.75rem] bg-[#F5F5F7] px-8 py-7 text-[#0E0E0E]">
              <p className="font-heading text-4xl uppercase leading-none">Your data stays yours</p>
              <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm opacity-80">
                <li>Free and open source</li>
                <li>AI is optional</li>
                <li>No ads, no tracking</li>
              </ul>
              <a
                href={`${GITHUB}#readme`}
                className="press rounded-full bg-[#0E0E0E] px-6 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
              >
                How it is built
              </a>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-6 pb-[max(2rem,env(safe-area-inset-bottom))] text-sm text-[#8E8E93]">
        <Logo skin="widgets" markClassName="h-6 w-8" className="text-white" />
        <span>MIT license · Built by Fikrat Mutallimov · 2026</span>
        <span className="w-full text-xs text-[#9A9AA0]">
          Avatars from 100 Avatars (Polygonal Mind), KayKit (Kay Lousberg) and Vuena, CC0.
          Additional artwork by Mike Judge (Mini Mike&apos;s Metro Minis, CC BY 4.0).
        </span>
      </footer>
    </div>
  );
}
