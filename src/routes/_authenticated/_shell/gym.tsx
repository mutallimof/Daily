import { createFileRoute, Link, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/_shell/gym")({
  head: () => ({
    meta: [
      { title: "Gym — Daily" },
      { name: "description", content: "Your gym plan and exercise library." },
    ],
  }),
  component: GymLayout,
});

const TABS = [
  { to: "/gym", label: "Plan", exact: true },
  { to: "/calendar", label: "Calendar", exact: false },
  { to: "/gym/library", label: "Library", exact: false },
] as const;

function GymLayout() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="seg min-w-0 flex-1">
          {TABS.map((t) => (
            <Link key={t.to} to={t.to} activeOptions={{ exact: t.exact }} className="seg-item">
              {t.label}
            </Link>
          ))}
        </div>
      </div>
      <Outlet />
    </div>
  );
}
