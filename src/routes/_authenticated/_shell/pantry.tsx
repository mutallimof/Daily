import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/_shell/pantry")({
  head: () => ({
    meta: [
      { title: "Pantry — Daily" },
      { name: "description", content: "What you have in the kitchen." },
    ],
  }),
  component: () => (
    <div className="space-y-4">
      <h1 className="text-3xl">Pantry</h1>
      <Outlet />
    </div>
  ),
});
