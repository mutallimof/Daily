import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Play, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Loading, QueryError } from "@/components/states";
import { gym, logsQuery, planQuery, useInvalidateGym } from "@/features/gym/data";
import { estimateMinutes, suggestNext } from "@/features/gym/workout";
import { GymArt } from "@/components/Illustration";
import { useSkin } from "@/lib/skins";
import { GymPlanStudio, GymPlanVoxel, GymPlanWidgets } from "@/features/skins/GymPlanSkins";

export const Route = createFileRoute("/_authenticated/_shell/gym/")({
  head: () => ({ meta: [{ title: "Plan — Lifeplan" }] }),
  component: PlanPage,
});

function PlanPage() {
  const { data: sessions = [], isLoading, isError, refetch } = useQuery(planQuery);
  const { data: logs = [] } = useQuery(logsQuery);
  const invalidate = useInvalidateGym();
  const navigate = useNavigate();
  const next = suggestNext(sessions, logs);

  async function add() {
    try {
      const s = await gym.createSession(`Session ${sessions.length + 1}`, sessions.length);
      await invalidate();
      navigate({ to: "/gym/session/$id", params: { id: s.id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add the session");
    }
  }

  const skin = useSkin();
  if (skin !== "classic" && isError && !sessions.length)
    return <QueryError onRetry={() => refetch()} />;
  if (skin !== "classic" && isLoading) return <Loading rows={3} className="h-24" />;
  const nextId = next?.session.id ?? null;
  if (skin === "widgets") return <GymPlanWidgets sessions={sessions} nextId={nextId} onAdd={add} />;
  if (skin === "voxel") return <GymPlanVoxel sessions={sessions} nextId={nextId} onAdd={add} />;
  if (skin === "studio") return <GymPlanStudio sessions={sessions} nextId={nextId} onAdd={add} />;
  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const minutes = next && next.session.items.length > 0 ? estimateMinutes(next.session.items) : 0;
  const pill = "h-12 rounded-full px-6 font-semibold";

  return (
    <div className="space-y-5">
      <div className="animate-rise">
        <p className="eyebrow">{today}</p>
        <h1 className="mt-1 text-4xl leading-tight">Your plan</h1>
      </div>

      {isError && !sessions.length && <QueryError onRetry={() => refetch()} />}

      {next && next.session.items.length > 0 && (
        <section
          aria-label="Next session"
          className="animate-rise flex items-center gap-4 rounded-[2rem] bg-card p-3 pr-5 text-card-foreground shadow-card"
          style={{ animationDelay: "60ms" }}
        >
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full">
            <GymArt name={next.session.name} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="eyebrow">Next · about {minutes} min</p>
            <p className="gym-big truncate text-3xl">{next.session.name}</p>
            <Button asChild className={`${pill} mt-2 h-10 px-5`}>
              <Link to="/gym/workout/$id" params={{ id: next.session.id }}>
                <Play className="mr-1 h-4 w-4" /> Start
              </Link>
            </Button>
          </div>
        </section>
      )}

      {isLoading ? (
        <Loading rows={3} className="h-24" />
      ) : (
        <ol className="relative space-y-3">
          <span
            aria-hidden="true"
            className="absolute bottom-6 left-[2.15rem] top-6 w-px bg-foreground/15"
          />
          {sessions.map((s, i) => {
            const isNext = next?.session.id === s.id;
            return (
              <li
                key={s.id}
                className="animate-rise relative"
                style={{ animationDelay: `${Math.min(i, 8) * 50 + 120}ms` }}
              >
                <Link
                  to="/gym/session/$id"
                  params={{ id: s.id }}
                  className="flex items-center gap-4 rounded-[2rem] bg-card p-3 pr-5 text-card-foreground shadow-card transition active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="relative h-[4.5rem] w-[4.5rem] shrink-0 overflow-hidden rounded-full ring-4 ring-background">
                    <GymArt name={s.name} index={i} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="gym-big truncate text-2xl">{s.name}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {s.items.length
                        ? `${s.items.length} ${s.items.length === 1 ? "exercise" : "exercises"} · ${s.items
                            .slice(0, 2)
                            .map((it) => it.exercise.name)
                            .join(", ")}`
                        : "No exercises yet"}
                    </p>
                  </div>
                  {isNext && (
                    <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                      Next
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              onClick={add}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-full border-2 border-dashed border-foreground/25 text-sm font-semibold text-muted-foreground transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Plus className="h-5 w-5" /> Add session
            </button>
          </li>
        </ol>
      )}
    </div>
  );
}
