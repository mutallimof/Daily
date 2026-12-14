import { createFileRoute } from "@tanstack/react-router";
import { useSkin } from "@/lib/skins";
import { CalendarScreen, type CalendarView } from "@/features/calendar/CalendarScreen";
import { isoOf } from "@/features/calendar/model";

type Search = { d?: string | undefined; view?: CalendarView | undefined };

export const Route = createFileRoute("/_authenticated/_shell/calendar")({
  head: () => ({
    meta: [
      { title: "Calendar — Daily" },
      { name: "description", content: "Workouts, meals and your plans in one calendar." },
    ],
  }),
  validateSearch: (raw: Record<string, unknown>): Search => ({
    d: typeof raw["d"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw["d"]) ? raw["d"] : undefined,
    view: raw["view"] === "month" ? "month" : undefined,
  }),
  component: CalendarPage,
});

function CalendarPage() {
  const { d, view } = Route.useSearch();
  const navigate = Route.useNavigate();
  const skin = useSkin();
  return (
    <CalendarScreen
      skin={skin}
      day={d ?? isoOf(new Date())}
      view={view ?? "week"}
      onDay={(iso) => void navigate({ search: (s) => ({ ...s, d: iso }), replace: true })}
      onView={(v) =>
        void navigate({
          search: (s) => ({ ...s, view: v === "month" ? "month" : undefined }),
          replace: true,
        })
      }
    />
  );
}
