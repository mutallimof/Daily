import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { gym } from "@/features/gym/data";
import { calendar, useInvalidateCalendar } from "./data";
import { dateOf, type CalendarItem } from "./model";

/** One thing on the calendar: what it is, and what can be done with it. */
export function ItemDialog({
  item,
  members,
  onClose,
}: {
  item: CalendarItem;
  members: { id: string; name: string; me: boolean }[];
  onClose: () => void;
}) {
  const invalidate = useInvalidateCalendar();
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await action();
      await invalidate();
      toast.success(done);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change it");
      setBusy(false);
    }
  }

  const when = [
    dateOf(item.date).toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "short",
    }),
    item.time ? (item.endTime ? `${item.time}–${item.endTime}` : item.time) : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const ownEvent = !!item.ref.eventId && !item.fromKitchen;
  const repeating = item.ref.repeat && item.ref.repeat !== "none";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{item.title}</DialogTitle>
          <DialogDescription>{when}</DialogDescription>
        </DialogHeader>
        {item.detail && <p className="text-sm text-muted-foreground">{item.detail}</p>}
        {item.xp > 0 && (
          <p className="text-sm font-semibold text-primary-ink">
            {item.done ? `+${item.xp} XP earned` : `+${item.xp} XP when done`}
          </p>
        )}

        {item.kind === "workout" && !item.done && item.ref.sessionId && (
          <div className="space-y-2">
            <Button asChild className="h-12 w-full">
              <Link to="/gym/workout/$id" params={{ id: item.ref.sessionId }}>
                Start workout
              </Link>
            </Button>
            {item.ref.scheduledId && (
              <Button
                variant="outline"
                className="h-11 w-full"
                disabled={busy}
                onClick={() =>
                  void run(() => gym.unschedule(item.ref.scheduledId!), "Taken off the calendar")
                }
              >
                Take off this day
              </Button>
            )}
          </div>
        )}

        {item.kind === "meal" && !item.done && item.ref.mealPlanId && (
          <div className="space-y-2">
            <label className="block space-y-1 text-xs font-medium text-muted-foreground">
              Who cooks
              <select
                className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                defaultValue={item.ref.cookId ?? ""}
                disabled={busy}
                onChange={(e) =>
                  void run(
                    () => calendar.setCook(item.ref.mealPlanId!, e.target.value || null),
                    "Cook updated",
                  )
                }
              >
                <option value="">Not decided</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            {members.length > 1 && (
              <p className="text-xs text-muted-foreground">
                Your kitchen sees this meal and its cook.
              </p>
            )}
            <Button
              variant="outline"
              className="h-11 w-full"
              disabled={busy}
              onClick={() =>
                void run(() => calendar.removeMeal(item.ref.mealPlanId!), "Meal taken off the plan")
              }
            >
              Take off the plan
            </Button>
          </div>
        )}

        {item.kind === "scan" && (
          <Button asChild className="h-12 w-full">
            <Link to="/profile">Log the scan</Link>
          </Button>
        )}

        {ownEvent && (
          <div className="space-y-2">
            {members.length > 1 && (
              <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                Show to my kitchen
                <Switch
                  checked={item.detail.includes("shared with your kitchen")}
                  disabled={busy}
                  onCheckedChange={(on) =>
                    void run(
                      () => calendar.shareEvent(item.ref.eventId!, on),
                      on ? "Shared with your kitchen" : "Private again",
                    )
                  }
                  aria-label="Show to my kitchen"
                />
              </label>
            )}
            <Button
              variant="outline"
              className="h-11 w-full text-destructive"
              disabled={busy}
              onClick={() => void run(() => calendar.deleteEvent(item.ref.eventId!), "Deleted")}
            >
              {repeating ? "Delete (every repeat)" : "Delete"}
            </Button>
          </div>
        )}
        {item.fromKitchen && (
          <p className="text-xs text-muted-foreground">
            Shared by someone in your kitchen. Only they can change it.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
