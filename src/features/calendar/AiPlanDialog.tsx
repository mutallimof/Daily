import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loading } from "@/components/states";
import { gym } from "@/features/gym/data";
import { planCalendar } from "./ai.functions";
import { calendar, useInvalidateCalendar } from "./data";
import { dateOf, isoOf } from "./model";
import type { Proposal } from "./proposals";

const dayText = (iso: string) =>
  dateOf(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** "Ask AI to plan": the AI suggests workouts and meals for the week from the chosen day; you tick what to add. */
export function AiPlanDialog({ from, onClose }: { from: string; onClose: () => void }) {
  const plan = useServerFn(planCalendar);
  const invalidate = useInvalidateCalendar();
  const [state, setState] = useState<
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "ready"; list: Proposal[] }
  >({
    status: "loading",
  });
  const [off, setOff] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    plan({ data: { from, today: isoOf(new Date()) } })
      .then((r) => live && setState({ status: "ready", list: r.proposals }))
      .catch(
        (e: unknown) =>
          live &&
          setState({ status: "error", message: e instanceof Error ? e.message : "Could not plan" }),
      );
    return () => {
      live = false;
    };
  }, [plan, from]);

  async function add(list: Proposal[]) {
    setBusy(true);
    try {
      for (const p of list.filter((x) => !off.has(x.key))) {
        if (p.kind === "workout") await gym.schedule(p.sessionId, p.date);
        else
          await calendar.planMeal({
            day: p.date,
            slot: p.slot,
            title: p.title,
            recipe_id: p.recipeId,
            people: 1,
            cook_user_id: null,
          });
      }
      await invalidate();
      toast.success("Added to your calendar");
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add");
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Plan my week</DialogTitle>
          <DialogDescription>
            Workouts and meals for {dayText(from)} and the 6 days after, around what's already on
            your calendar. Nothing is added until you press Add.
          </DialogDescription>
        </DialogHeader>
        {state.status === "loading" && <Loading rows={4} className="h-12" />}
        {state.status === "error" && (
          <p role="alert" className="text-sm text-destructive">
            {state.message}
          </p>
        )}
        {state.status === "ready" && (
          <>
            <ul className="space-y-1.5" aria-label="Suggestions">
              {state.list.map((p) => (
                <li key={p.key}>
                  <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-2xl border border-input px-3 py-2.5 text-sm">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-5 w-5 accent-primary"
                      checked={!off.has(p.key)}
                      onChange={() =>
                        setOff((s) => {
                          const n = new Set(s);
                          if (n.has(p.key)) n.delete(p.key);
                          else n.add(p.key);
                          return n;
                        })
                      }
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        {dayText(p.date)} ·{" "}
                        {p.kind === "workout"
                          ? p.title
                          : `${p.slot[0]!.toUpperCase()}${p.slot.slice(1)}: ${p.title}`}
                      </span>
                      {p.why && (
                        <span className="block text-xs text-muted-foreground">{p.why}</span>
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <Button
              className="h-12 w-full"
              disabled={busy || state.list.every((p) => off.has(p.key))}
              onClick={() => void add(state.list)}
            >
              Add {state.list.filter((p) => !off.has(p.key)).length} to calendar
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
