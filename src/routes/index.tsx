import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const TITLE = "Lifeplan: plan the week, cook what you have";
const DESCRIPTION = "A gym and kitchen planner. Train with a plan, scan receipts into a pantry, and let a week of meals write itself, calories counted.";
const GITHUB = "https://github.com/mutallimof/Daily";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

/** Fades a block in the first time it scrolls into view. Without an observer (old browsers, tests) it is simply shown. */
function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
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
    <div ref={ref} className={cn("transition-all duration-700 ease-out-soft", seen ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0", className)} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

const label = "text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground";

function PhoneMock() {
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setFilled(true), 350);
    return () => clearTimeout(t);
  }, []);
  const days = ["Mon", "Tue", "Wed", "Thu"];
  return (
    <div aria-hidden="true" className="relative mx-auto flex w-full max-w-sm justify-center py-6">
      <div className="absolute left-0 top-40 z-10 -rotate-6 rounded-3xl bg-soft-sage px-5 py-3 shadow-pop transition-transform duration-500 hover:rotate-0 sm:left-4">
        <p className="font-heading text-4xl leading-none">92%</p>
        <p className="text-xs">of dinners in stock</p>
      </div>
      <div className="absolute bottom-24 right-0 z-10 rotate-6 rounded-3xl bg-soft-butter px-5 py-3 shadow-pop transition-transform duration-500 hover:rotate-0 sm:right-4">
        <p className="font-heading text-4xl leading-none">1,840</p>
        <p className="text-xs">kcal today</p>
      </div>
      <div className="w-[17rem] rounded-[2.75rem] bg-foreground p-2.5 shadow-float">
        <div className="space-y-3 rounded-[2.25rem] bg-background p-4">
          <p className="font-heading text-3xl leading-none">This week</p>
          <div className="grid grid-cols-4 gap-1.5">
            {days.map((d, i) => (
              <span key={d} className={cn("rounded-xl border py-2 text-center text-[11px]", i === 2 ? "border-primary bg-primary font-semibold text-primary-foreground" : "bg-card")}>
                {d}
              </span>
            ))}
          </div>
          <div className="space-y-2 rounded-2xl border bg-card p-3">
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>Calories</span>
              <span>1,840 / 2,200</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
              <div className="h-full rounded-full bg-primary transition-[width] duration-1000 ease-out-soft" style={{ width: filled ? "84%" : "0%" }} />
            </div>
          </div>
          {[
            ["Breakfast", "Oats with banana", "420 kcal", "bg-soft-butter"],
            ["Lunch", "Chickpea tomato stew", "680 kcal", "bg-soft-sage"],
            ["Dinner", "Lentil dal with rice", "740 kcal", "bg-soft-blush"],
          ].map(([slot, name, kcal, tint]) => (
            <div key={slot} className={cn("rounded-2xl px-3 py-2.5", tint)}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-foreground/60">{slot}</p>
              <p className="text-sm font-medium">{name}</p>
              <p className="text-[11px] text-foreground/60">{kcal}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const cardBase = "lift flex min-h-80 flex-col justify-between gap-6 rounded-[2rem] p-7";

function Features() {
  return (
    <section id="features" className="mx-auto w-full max-w-5xl px-6 pb-20">
      <Reveal className="mb-5 flex items-baseline justify-between gap-4">
        <h2 className="font-heading text-4xl sm:text-5xl">Four things, done well.</h2>
        <span className={cn(label, "hidden sm:block")}>What it does</span>
      </Reveal>
      <div className="grid gap-4 md:grid-cols-12">
        <Reveal className="md:col-span-7">
          <div className={cn(cardBase, "h-full bg-soft-sage")}>
            <div className="space-y-2">
              <p className={label}>01 Cook</p>
              <p className="font-heading text-4xl leading-none">Five days for two, from your pantry.</p>
              <p className="max-w-sm text-sm leading-relaxed text-foreground/80">Pick days and people. Meals use what you own first, and the rest goes on a shopping list.</p>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              {["Mon · Dal", "Tue · Stew", "Wed · Pasta"].map((m) => (
                <span key={m} className="rounded-full bg-card px-4 py-2">
                  {m}
                </span>
              ))}
              <span className="rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground">+ 2 more</span>
            </div>
          </div>
        </Reveal>
        <Reveal className="md:col-span-5" delay={80}>
          <div className={cn(cardBase, "h-full border bg-card")}>
            <div className="space-y-2">
              <p className={label}>02 Stock</p>
              <p className="font-heading text-4xl leading-none">Scan a receipt.</p>
              <p className="text-sm leading-relaxed text-foreground/80">The pantry fills itself, with expiry dates.</p>
            </div>
            <ul className="space-y-2 text-sm">
              <li className="flex justify-between border-b pb-2">
                <span>Red lentils 500 g</span>
                <span className="text-muted-foreground">Dec 2027</span>
              </li>
              <li className="flex justify-between border-b pb-2">
                <span>Tomatoes, 2 cans</span>
                <span className="text-muted-foreground">Mar 2027</span>
              </li>
              <li className="flex justify-between">
                <span>Yogurt</span>
                <span className="font-semibold text-primary-ink">3 days</span>
              </li>
            </ul>
          </div>
        </Reveal>
        <Reveal className="md:col-span-5">
          <div className={cn(cardBase, "h-full bg-soft-butter")}>
            <div className="space-y-2">
              <p className={label}>03 Train</p>
              <p className="font-heading text-4xl leading-none">Sessions and sets.</p>
              <p className="text-sm leading-relaxed text-foreground/80">Progress charts, a calendar, and a coach you can talk to.</p>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between rounded-2xl bg-card px-4 py-2.5">
                <span>Bench press</span>
                <b>4 × 8 · 60 kg</b>
              </div>
              <div className="flex justify-between rounded-2xl bg-card/60 px-4 py-2.5">
                <span>Row</span>
                <b>3 × 10 · 45 kg</b>
              </div>
            </div>
          </div>
        </Reveal>
        <Reveal className="md:col-span-7" delay={80}>
          <div className={cn(cardBase, "group h-full border bg-card")}>
            <div className="space-y-2">
              <p className={label}>04 Track</p>
              <p className="font-heading text-4xl leading-none">Calories and protein, every day.</p>
              <p className="max-w-sm text-sm leading-relaxed text-foreground/80">Log breakfast, lunch and dinner. See the day and the week.</p>
            </div>
            <div className="flex h-24 items-end gap-2.5" aria-hidden="true">
              {[55, 75, 90, 65, 80, 40, 60].map((h, i) => (
                <div key={i} className={cn("flex-1 origin-bottom rounded-lg transition-transform duration-300 group-hover:scale-y-110", i === 2 ? "bg-primary" : "bg-secondary")} style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Index() {
  const navigate = useNavigate();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/home" });
    });
  }, [navigate]);

  return (
    <div className="min-h-dvh overflow-x-clip bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 pb-2 pt-[calc(1.25rem+env(safe-area-inset-top))]">
        <a href="/" className="font-heading text-3xl leading-none">
          Lifeplan<span className="text-primary">.</span>
        </a>
        <nav className="flex items-center gap-6 text-sm" aria-label="Main">
          <a href="#features" className="hidden text-muted-foreground transition-colors hover:text-foreground sm:block">
            Features
          </a>
          <a href="#how" className="hidden text-muted-foreground transition-colors hover:text-foreground sm:block">
            How it works
          </a>
          <a href="#privacy" className="hidden text-muted-foreground transition-colors hover:text-foreground sm:block">
            Privacy
          </a>
          <Link to="/auth" className="press rounded-full bg-foreground px-5 py-2.5 font-semibold text-background transition-transform hover:-translate-y-0.5">
            Open the app
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid w-full max-w-5xl items-center gap-8 px-6 pb-20 pt-8 lg:grid-cols-2">
          <div className="animate-rise space-y-6">
            <p className={label}>Gym and kitchen planner</p>
            <h1 className="text-[clamp(3.2rem,7.2vw,5.4rem)] font-normal leading-[0.94] tracking-[-0.025em]">
              Plan the week. Cook what <em className="text-primary">you have.</em>
            </h1>
            <p className="max-w-md text-lg leading-relaxed text-foreground/80">Train with a plan, scan receipts into a pantry you can see, and let a week of meals write itself, calories counted.</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/auth" className="press rounded-full bg-primary px-7 py-3.5 font-semibold text-primary-foreground transition-transform hover:-translate-y-0.5">
                Get started, it is free
              </Link>
              <a href={GITHUB} className="press rounded-full border border-foreground px-7 py-3.5 font-semibold transition-transform hover:-translate-y-0.5">
                View on GitHub
              </a>
            </div>
          </div>
          <PhoneMock />
        </section>

        <Features />

        <section id="how" className="mx-auto w-full max-w-5xl px-6 pb-20">
          <Reveal className="grid gap-6 border-t border-foreground pt-6 sm:grid-cols-3">
            {[
              ["01", "Add what you have", "Scan a receipt or type it in."],
              ["02", "Pick days and people", "Get a plan that uses your stock first."],
              ["03", "Cook and log", "One tap updates pantry and calories."],
            ].map(([n, title, text]) => (
              <div key={n} className="space-y-1.5">
                <p className="text-xs font-semibold tracking-[0.12em] text-primary-ink">{n}</p>
                <p className="text-lg font-semibold">{title}</p>
                <p className="text-sm leading-relaxed text-foreground/80">{text}</p>
              </div>
            ))}
          </Reveal>
        </section>

        <section id="privacy" className="mx-auto w-full max-w-5xl px-6 pb-14">
          <Reveal>
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-[1.75rem] bg-[oklch(0.22_0.006_90)] px-8 py-7 text-[oklch(0.95_0.01_90)]">
              <p className="font-heading text-3xl leading-tight">Your data stays yours.</p>
              <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm opacity-80">
                <li>Free and open source</li>
                <li>AI is optional</li>
                <li>No ads, no tracking</li>
              </ul>
              <a href={`${GITHUB}#readme`} className="press rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-transform hover:-translate-y-0.5">
                How it is built
              </a>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-6 pb-[max(2rem,env(safe-area-inset-bottom))] text-sm text-muted-foreground">
        <span className="font-heading text-2xl text-foreground">
          Lifeplan<span className="text-primary">.</span>
        </span>
        <span>MIT license · Built by Fikrat Mutallimov · 2026</span>
      </footer>
    </div>
  );
}
