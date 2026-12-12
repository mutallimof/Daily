import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { PalettePicker } from "@/components/PalettePicker";
import { planQuery, profileQuery, logsQuery } from "@/features/gym/data";
import { suggestNext } from "@/features/gym/workout";
import { photoFor } from "@/features/gym/photos";

export const Route = createFileRoute("/_authenticated/_shell/home")({
  head: () => ({ meta: [{ title: "Home — Lifeplan" }] }),
  component: HomePage,
});

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function HomePage() {
  const { data: profile } = useQuery(profileQuery);
  const { data: sessions = [] } = useQuery(planQuery);
  const { data: logs = [] } = useQuery(logsQuery);
  const next = suggestNext(sessions, logs);
  const name = (profile as { display_name?: string | null } | undefined)?.display_name?.split(" ")[0];
  const day = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">{day}</p>
        <h1 className="mt-1 text-4xl leading-tight">
          {greeting()}
          {name ? `, ${name}` : ""}
        </h1>
        <p className="mt-1 text-muted-foreground">What are we doing today?</p>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <Link to="/gym" className="group block overflow-hidden rounded-[2rem] bg-card p-2 text-card-foreground shadow-card transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <div className="arch aspect-[3/4] w-full">
            <img src={photoFor(next?.session.name ?? "gym", 0)} alt="" className="h-full w-full object-cover" loading="lazy" />
          </div>
          <div className="px-2 pb-2 pt-3">
            <p className="font-heading text-2xl italic">Gym</p>
            <p className="truncate text-sm text-muted-foreground">{next ? `Next: ${next.session.name}` : "Build your plan"}</p>
          </div>
        </Link>
        <Link to="/pantry" className="group block overflow-hidden rounded-[2rem] bg-card p-2 text-card-foreground shadow-card transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <div className="arch aspect-[3/4] w-full">
            <img src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&q=70&fm=jpg&fit=crop" alt="" className="h-full w-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
          </div>
          <div className="px-2 pb-2 pt-3">
            <p className="font-heading text-2xl italic">Pantry</p>
            <p className="truncate text-sm text-muted-foreground">Kitchen, scan, cook</p>
          </div>
        </Link>
      </div>

      {next && next.session.items.length > 0 && (
        <Link to="/gym/workout/$id" params={{ id: next.session.id }} className="flex items-center justify-between rounded-full bg-primary px-6 py-4 font-semibold text-primary-foreground shadow-pop focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Start {next.session.name}
          <ArrowRight className="h-5 w-5" />
        </Link>
      )}

      <section className="flex items-center justify-between rounded-3xl bg-card p-4 text-card-foreground">
        <p className="text-sm font-semibold">Colours</p>
        <PalettePicker area="home" />
      </section>
    </div>
  );
}
