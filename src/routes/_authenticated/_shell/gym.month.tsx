import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old address: Gym's own month view is now part of the shared calendar. */
export const Route = createFileRoute("/_authenticated/_shell/gym/month")({
  beforeLoad: ({ search }) => {
    const d = (search as { d?: unknown }).d;
    throw redirect({
      to: "/calendar",
      search: { d: typeof d === "string" ? d : undefined, view: "month" },
      replace: true,
    });
  },
});
