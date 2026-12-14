import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { profileQuery } from "@/features/gym/data";
import { useSkin } from "@/lib/skins";
import { useHomeData } from "@/features/home/data";
import { displayName } from "@/features/skins/ProfileHero";
import { HomeWidgets } from "@/features/home/HomeWidgets";
import { HomeVoxel } from "@/features/home/HomeVoxel";

export const Route = createFileRoute("/_authenticated/_shell/home")({
  head: () => ({ meta: [{ title: "Home — Daily" }] }),
  component: HomeRoute,
});

function HomeRoute() {
  const skin = useSkin();
  const { user } = Route.useRouteContext();
  const nickname = useQuery(profileQuery).data?.nickname;
  const d = useHomeData(nickname || displayName(user));
  return skin === "voxel" ? <HomeVoxel d={d} /> : <HomeWidgets d={d} />;
}
