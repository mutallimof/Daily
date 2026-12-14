import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Bell, BellOff, Check, Info, Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { QueryError } from "@/components/states";
import { BodyMap } from "@/features/gym/BodyMap";
import { ExerciseBrowser } from "@/features/gym/ExerciseBrowser";
import { useWeightEstimate } from "@/features/gym/use-estimate";
import { ScanReminder } from "@/features/gym/ScanReminder";
import { ExerciseGuide } from "@/features/gym/ExerciseGuide";
import {
  exercisesQuery,
  gym,
  planQuery,
  recordsQuery,
  useInvalidateGym,
} from "@/features/gym/data";
import { newRecords, personalRecords } from "@/features/gym/records";
import {
  canNotify,
  scheduleRestEnd,
  setRestNotify,
  useRestNotify,
} from "@/features/gym/rest-notify";
import { feedback } from "@/lib/feedback";
import { weightUpdates, type WeightUpdate } from "@/features/gym/progress";
import {
  canResume,
  draftFromPlan,
  extraExercise,
  isExtra,
  planAdditions,
  setRowsFromDraft,
  withSetAdded,
  withSetRemoved,
  type DraftExercise,
  type PlanAddition,
} from "@/features/gym/workout";
import { cn } from "@/lib/utils";
import { useSkin } from "@/lib/skins";
import { WorkoutHero } from "@/features/skins/WorkoutHero";
import { petCheer, petSay } from "@/features/pet/store";

export const Route = createFileRoute("/_authenticated/_shell/gym/workout/$id")({
  head: () => ({ meta: [{ title: "Workout — Daily" }] }),
  component: WorkoutPage,
});

type Saved = { startedAt: string; draft: DraftExercise[] };
const key = (id: string) => `lifeplan:workout:${id}`;

function load(id: string): Saved | null {
  try {
    const raw = localStorage.getItem(key(id));
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}
function store(id: string, v: Saved | null) {
  try {
    if (v) localStorage.setItem(key(id), JSON.stringify(v));
    else localStorage.removeItem(key(id));
  } catch {
    /* storage blocked: the workout still works, it just won't survive a reload */
  }
}

function WorkoutPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const invalidate = useInvalidateGym();
  const { data: sessions, isLoading, isError, refetch } = useQuery(planQuery);
  const session = sessions?.find((s) => s.id === id);
  const { data: library } = useQuery(exercisesQuery);
  const [info, setInfo] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const estimate = useWeightEstimate();

  const [state, setState] = useState<Saved | null>(null);
  const [saving, setSaving] = useState(false);
  /** After saving: plan changes to offer (new weights, exercises added today). Nothing changes unless accepted. */
  const [offer, setOffer] = useState<{ weights: WeightUpdate[]; adds: PlanAddition[] } | null>(
    null,
  );
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const started = useRef(false);
  const skin = useSkin();
  const records = useQuery(recordsQuery);
  const notify = useRestNotify();
  const cancelRest = useRef<(() => void) | null>(null);
  useEffect(() => () => cancelRest.current?.(), []);

  // Resume an unfinished workout for this session, or start from the plan.
  useEffect(() => {
    if (!session || started.current) return;
    started.current = true;
    const saved = load(id);
    const fresh = draftFromPlan(session.items);
    // exercises taken out or added during the workout survive a reload
    const usable = saved && canResume(saved.draft, fresh);
    setState(usable ? saved : { startedAt: new Date().toISOString(), draft: fresh });
  }, [session, id]);

  useEffect(() => {
    if (state) store(id, state);
  }, [state, id]);

  const doneCount = useMemo(
    () => state?.draft.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0) ?? 0,
    [state],
  );
  const totalCount = useMemo(
    () => state?.draft.reduce((n, e) => n + e.sets.length, 0) ?? 0,
    [state],
  );

  // Rest timer: finishing a set starts 90 seconds of rest; it counts down on its own.
  const [rest, setRest] = useState(0);
  const lastDone = useRef<number | null>(null);
  useEffect(() => {
    if (lastDone.current !== null && doneCount > lastDone.current) {
      setRest(90);
      petCheer();
      feedback("done");
      cancelRest.current?.();
      cancelRest.current = scheduleRestEnd(90);
    }
    if (lastDone.current !== null && doneCount < lastDone.current) {
      setRest(0);
      cancelRest.current?.();
    }
    lastDone.current = doneCount;
  }, [doneCount]);
  useEffect(() => {
    if (rest <= 0) return;
    const t = setTimeout(() => setRest((r) => r - 1), 1000);
    return () => clearTimeout(t);
  }, [rest]);

  if (isLoading) return <div className="h-64 animate-pulse tile" />;
  if (isError) return <QueryError onRetry={() => refetch()} />;
  if (!session) return <p className="text-muted-foreground">Session not found.</p>;
  if (!state) return <div className="h-64 animate-pulse tile" />;
  function update(ei: number, si: number, patch: Partial<DraftExercise["sets"][number]>) {
    setState(
      (s) =>
        s && {
          ...s,
          draft: s.draft.map((e, i) =>
            i !== ei
              ? e
              : { ...e, sets: e.sets.map((x, j) => (j === si ? { ...x, ...patch } : x)) },
          ),
        },
    );
  }

  function changeExercise(ei: number, change: (e: DraftExercise) => DraftExercise) {
    setState((s) => s && { ...s, draft: s.draft.map((e, i) => (i === ei ? change(e) : e)) });
  }

  /** Takes an exercise out of this workout only (the plan stays). Undo puts it back where it was. */
  function removeExercise(ei: number) {
    const gone = state?.draft[ei];
    if (!gone) return;
    setState((s) => s && { ...s, draft: s.draft.filter((_, i) => i !== ei) });
    toast(`${gone.name} removed from this workout`, {
      action: {
        label: "Undo",
        onClick: () =>
          setState(
            (s) =>
              s && {
                ...s,
                draft: [...s.draft.slice(0, ei), gone, ...s.draft.slice(ei)],
              },
          ),
      },
    });
  }

  function addExercise(e: { id: string; name: string; family: string; equipment: string }) {
    const est = estimate(e, 8);
    const ex = {
      ...extraExercise(e, est?.weight ?? null),
      note: est?.basis ?? "New for you: start light",
    };
    setState((s) => s && { ...s, draft: [...s.draft, ex] });
    setAdding(false);
    feedback("tap");
    // let the new card render, then bring it into view
    window.setTimeout(
      () =>
        document
          .getElementById(`ex-${ex.itemId}`)
          ?.scrollIntoView?.({ behavior: "smooth", block: "center" }),
      80,
    );
  }

  function leave() {
    navigate({ to: "/gym" });
  }

  async function finish() {
    if (!session || !state) return;
    setSaving(true);
    try {
      const sets = setRowsFromDraft(state.draft);
      await gym.saveWorkout({
        sessionId: session.id,
        sessionName: session.name,
        startedAt: state.startedAt,
        sets,
      });
      store(id, null);
      await invalidate();
      const performed = state.draft.map((e) => ({
        exercise_id: e.exerciseId,
        sets: sets
          .filter((s) => s.exercise_id === e.exerciseId)
          .map((s) => ({ done: s.done, weight_kg: s.weight_kg })),
      }));
      const ups = weightUpdates(session.items, performed);
      cancelRest.current?.();
      const before = new Map(
        personalRecords(records.data?.sets ?? [], records.data?.dates ?? new Map()).map((r) => [
          r.exerciseId,
          r.weight,
        ]),
      );
      const prs = newRecords(
        performed.map((e) => ({
          exerciseId: e.exercise_id,
          sets: e.sets.map((x) => ({ done: x.done, weight: x.weight_kg })),
        })),
        before,
      );
      feedback("cheer");
      if (prs.length) {
        const names = prs.map((p) => state.draft.find((e) => e.exerciseId === p)?.name ?? "a lift");
        petSay("flex", `New PR: ${names[0]}${names.length > 1 ? ` +${names.length - 1}` : ""}! 🏆`);
        toast.success(`🏆 New personal record${prs.length > 1 ? "s" : ""}: ${names.join(", ")}`);
      } else petCheer();
      toast.success("Workout saved");
      const adds = planAdditions(state.draft);
      if (ups.length || adds.length) {
        setSkip(new Set());
        setOffer({ weights: ups, adds });
      } else leave();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the workout");
    } finally {
      setSaving(false);
    }
  }

  async function applyUpdates() {
    if (!offer || !session) return;
    try {
      const weights = offer.weights.filter((u) => !skip.has(`w:${u.itemId}`));
      const adds = offer.adds.filter((a) => !skip.has(`a:${a.exerciseId}`));
      await Promise.all(weights.map((u) => gym.updateItem(u.itemId, { weight_kg: u.to })));
      // one after another, so positions stay in order
      let position = session.items.length;
      for (const a of adds)
        await gym.addItem(session.id, a.exerciseId, position++, {
          sets: a.sets,
          reps: a.reps,
          weight_kg: a.weight,
        });
      await invalidate();
      if (adds.length)
        toast.success(`Added to ${session.name}: ${adds.map((a) => a.name).join(", ")}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update the plan");
    }
    setOffer(null);
    leave();
  }

  const infoExercise = info ? library?.find((e) => e.id === info) : undefined;
  const names = new Map(state.draft.map((d) => [d.exerciseId, d.name]));

  return (
    <div className="space-y-5 pb-44 md:pb-24">
      <Link
        to="/gym/session/$id"
        params={{ id }}
        className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {session.name}
      </Link>

      <ScanReminder />

      {(() => {
        const cur = state.draft.find((e) => e.sets.some((x) => !x.done));
        return (
          <WorkoutHero
            skin={skin}
            session={session.name}
            exercise={cur?.name ?? null}
            target={
              cur
                ? `${cur.sets.length} × ${cur.plannedReps}${cur.plannedWeight != null ? ` · ${cur.plannedWeight} kg` : ""}`
                : "Finish and save"
            }
            done={doneCount}
            total={totalCount}
            rest={rest}
          />
        );
      })()}

      <div className="grid gap-4 lg:grid-cols-2">
        {state.draft.map((ex, ei) => (
          <section
            key={ex.itemId}
            id={`ex-${ex.itemId}`}
            className="animate-rise scroll-mb-48 space-y-3 tile p-4"
            style={{ animationDelay: `${Math.min(ei, 8) * 60}ms` }}
            aria-label={ex.name}
          >
            <div
              className={cn(
                "gym-block -mx-4 -mt-4 mb-1 flex h-24 items-end justify-between !rounded-b-none !rounded-t-3xl",
                ["gym-block-ink", "gym-block-cobalt", "gym-block-saffron"][ei % 3],
              )}
              aria-hidden="true"
            >
              <span className="eyebrow opacity-80">
                {String(ei + 1).padStart(2, "0")} / {String(state.draft.length).padStart(2, "0")}
              </span>
              <span className="gym-big text-5xl">
                {ex.sets.length}×{ex.plannedReps}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-medium">{ex.name}</h2>
                <p className="text-xs text-muted-foreground">
                  {ex.sets.length} × {ex.plannedReps}
                  {ex.plannedWeight != null && ` · ${ex.plannedWeight} kg`}
                  {isExtra(ex) && " · added today"}
                </p>
                {ex.note && <p className="mt-0.5 text-xs text-primary-ink">{ex.note}</p>}
              </div>
              <div className="-mr-2 -mt-2 flex shrink-0">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`How to do ${ex.name}`}
                  onClick={() => setInfo(ex.exerciseId)}
                >
                  <Info className="h-5 w-5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Remove ${ex.name} from this workout`}
                  onClick={() => removeExercise(ei)}
                >
                  <Trash2 className="h-5 w-5" />
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-[1.5rem_1fr_1fr_2.75rem] items-center gap-2 text-xs text-muted-foreground">
              <span />
              <span>Reps</span>
              {library?.find((l) => l.id === ex.exerciseId)?.equipment === "dumbbell" ? (
                <span title="Weight of one dumbbell">kg each</span>
              ) : (
                <span>kg</span>
              )}
              <span aria-hidden />
              {ex.sets.map((s, si) => (
                <SetRow
                  key={si}
                  n={si + 1}
                  exercise={ex.name}
                  set={s}
                  onChange={(patch) => update(ei, si, patch)}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="h-11 flex-1"
                onClick={() => changeExercise(ei, withSetAdded)}
              >
                <Plus className="mr-1 h-4 w-4" /> Set
              </Button>
              <Button
                variant="secondary"
                className="h-11 flex-1"
                disabled={ex.sets.length <= 1}
                aria-label={`Remove the last set of ${ex.name}`}
                onClick={() => changeExercise(ei, withSetRemoved)}
              >
                <Minus className="mr-1 h-4 w-4" /> Set
              </Button>
            </div>
          </section>
        ))}
      </div>

      {!state.draft.length && (
        <p className="rounded-2xl border border-dashed border-input p-6 text-center text-sm text-muted-foreground">
          No exercises in this workout. Add one below.
        </p>
      )}
      <Button variant="outline" className="h-12 w-full" onClick={() => setAdding(true)}>
        <Plus className="mr-1 h-5 w-5" /> Add exercise
      </Button>

      <div
        data-pet-floor
        className="fixed inset-x-3 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4rem+0.75rem)] z-20 rounded-full border bg-card/95 p-1.5 shadow-pop backdrop-blur md:sticky md:inset-x-auto md:bottom-4"
      >
        {rest > 0 && (
          <div
            className="mx-1 mb-1.5 flex animate-rise items-center justify-between rounded-full bg-foreground px-4 py-2 text-background"
            role="timer"
            aria-label="Rest timer"
          >
            <span className="text-xs font-medium tracking-wide opacity-70">REST</span>
            <span className="text-lg font-semibold tabular-nums">
              {Math.floor(rest / 60)}:{String(rest % 60).padStart(2, "0")}
            </span>
            <span className="flex items-center gap-1.5">
              {canNotify() && (
                <button
                  type="button"
                  aria-pressed={notify}
                  aria-label={
                    notify ? "Don't notify me when rest ends" : "Notify me when rest ends"
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-background/30"
                  onClick={() =>
                    void setRestNotify(!notify).then((on) => {
                      if (!on && !notify)
                        toast.error("Notifications are blocked in your browser settings");
                    })
                  }
                >
                  {notify ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
                </button>
              )}
              <button
                type="button"
                className="rounded-full border border-background/30 px-3 py-1 text-xs font-medium"
                onClick={() => {
                  setRest(0);
                  cancelRest.current?.();
                }}
              >
                Skip
              </button>
            </span>
          </div>
        )}
        <div className="mx-auto flex max-w-5xl gap-2 md:px-0">
          <Button className="h-12 flex-1" disabled={saving || doneCount === 0} onClick={finish}>
            Finish workout
          </Button>
          <Button
            variant="outline"
            className="h-12"
            onClick={() => {
              store(id, null);
              leave();
            }}
          >
            Discard
          </Button>
        </div>
      </div>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add an exercise</DialogTitle>
          </DialogHeader>
          <p className="-mt-2 text-sm text-muted-foreground">
            Only for this workout. The weight is estimated from what you have lifted.
          </p>
          <ExerciseBrowser onPick={addExercise} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!infoExercise} onOpenChange={(o) => !o && setInfo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{infoExercise?.name}</DialogTitle>
          </DialogHeader>
          {infoExercise && (
            <div className="space-y-5">
              <BodyMap
                primary={infoExercise.primary_muscles}
                secondary={infoExercise.secondary_muscles}
              />
              <ExerciseGuide exercise={infoExercise} />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!offer}
        onOpenChange={(o) => {
          if (!o) {
            setOffer(null);
            leave();
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update your plan?</DialogTitle>
          </DialogHeader>
          <p className="-mt-2 text-sm text-muted-foreground">
            Untick what should stay as it is. Nothing changes unless you press Update.
          </p>
          {!!offer?.weights.length && (
            <fieldset className="space-y-1">
              <legend className="mb-1 text-xs font-medium text-muted-foreground">
                New weights
              </legend>
              {offer.weights.map((u) => (
                <OfferRow
                  key={u.itemId}
                  checked={!skip.has(`w:${u.itemId}`)}
                  onToggle={() => setSkip((x) => toggled(x, `w:${u.itemId}`))}
                  label={names.get(u.exerciseId) ?? "Exercise"}
                  detail={
                    <>
                      {u.from} → <span className="font-medium text-foreground">{u.to} kg</span>
                    </>
                  }
                />
              ))}
            </fieldset>
          )}
          {!!offer?.adds.length && (
            <fieldset className="space-y-1">
              <legend className="mb-1 text-xs font-medium text-muted-foreground">
                Added today: put in {session.name}?
              </legend>
              {offer.adds.map((a) => (
                <OfferRow
                  key={a.exerciseId}
                  checked={!skip.has(`a:${a.exerciseId}`)}
                  onToggle={() => setSkip((x) => toggled(x, `a:${a.exerciseId}`))}
                  label={a.name}
                  detail={`${a.sets} × ${a.reps}${a.weight != null ? ` · ${a.weight} kg` : ""}`}
                />
              ))}
            </fieldset>
          )}
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              className="h-11"
              onClick={() => {
                setOffer(null);
                leave();
              }}
            >
              Keep plan
            </Button>
            <Button className="h-11" onClick={applyUpdates}>
              Update
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SetRow({
  n,
  exercise,
  set,
  onChange,
}: {
  n: number;
  exercise: string;
  set: DraftExercise["sets"][number];
  onChange: (patch: Partial<DraftExercise["sets"][number]>) => void;
}) {
  return (
    <>
      <span className="text-sm text-foreground">{n}</span>
      <Input
        className="h-11"
        inputMode="numeric"
        aria-label={`${exercise} set ${n} reps`}
        value={set.reps}
        onChange={(e) => onChange({ reps: e.target.value })}
      />
      <Input
        className="h-11"
        inputMode="decimal"
        aria-label={`${exercise} set ${n} weight in kg`}
        value={set.weight}
        onChange={(e) => onChange({ weight: e.target.value })}
      />
      <button
        type="button"
        role="checkbox"
        aria-checked={set.done}
        aria-label={`${exercise} set ${n} done`}
        onClick={() => onChange({ done: !set.done })}
        className={cn(
          "flex h-11 w-11 items-center justify-center rounded-xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          set.done
            ? "animate-pop border-primary bg-primary text-primary-foreground"
            : "bg-background text-transparent",
        )}
      >
        <Check className="h-5 w-5" />
      </button>
    </>
  );
}

const toggled = (set: Set<string>, key: string) => {
  const next = new Set(set);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
};

function OfferRow({
  checked,
  onToggle,
  label,
  detail,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  detail: React.ReactNode;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <input
        type="checkbox"
        className="h-5 w-5 accent-primary"
        checked={checked}
        onChange={onToggle}
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="shrink-0 text-muted-foreground">{detail}</span>
    </label>
  );
}
