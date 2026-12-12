import { createFileRoute, Outlet } from "@tanstack/react-router";
import { PalettePicker } from "@/components/PalettePicker";

export const Route = createFileRoute("/_authenticated/_shell/pantry")({
  head: () => ({ meta: [{ title: "Pantry — Lifeplan" }, { name: "description", content: "What you have in the kitchen." }] }),
  component: () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Pantry</h1>
        <PalettePicker area="pantry" />
      </div>
      <Outlet />
    </div>
  ),
});
