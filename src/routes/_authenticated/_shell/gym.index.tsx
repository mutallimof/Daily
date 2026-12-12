import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loading, QueryError } from "@/components/states";
import { gym, logsQuery, planQuery, useInvalidateGym } from "@/features/gym/data";
import { suggestNext } from "@/features/gym/workout";
import { useSkin } from "@/lib/skins";
import { GymPlanVoxel, GymPlanWidgets } from "@/features/skins/GymPlanSkins";

export const Route = createFileRoute("/_authenticated/_shell/gym/")({
  head: () => ({ meta: [{ title: "Plan — Daily" }] }),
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
  if (isError && !sessions.length) return <QueryError onRetry={() => refetch()} />;
  if (isLoading) return <Loading rows={3} className="h-24" />;
  const nextId = next?.session.id ?? null;
  if (skin === "voxel") return <GymPlanVoxel sessions={sessions} nextId={nextId} onAdd={add} />;
  return <GymPlanWidgets sessions={sessions} nextId={nextId} onAdd={add} />;
}
