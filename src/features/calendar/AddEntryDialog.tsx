import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { gym } from "@/features/gym/data";
import { recipesQuery } from "@/features/cook/data";
import { calendar, useInvalidateCalendar } from "./data";
import {
  CATEGORY_LABEL,
  EVENT_CATEGORIES,
  REPEAT_LABEL,
  REPEATS,
  dateOf,
  parseEntry,
  type EventCategory,
  type Repeat,
} from "./model";

type Choice = EventCategory | "workout" | "meal";
const CHOICES: { id: Choice; label: string }[] = [
  { id: "workout", label: "Workout" },
  { id: "meal", label: "Meal" },
  ...EVENT_CATEGORIES.map((c) => ({ id: c, label: CATEGORY_LABEL[c] })),
];
const SLOTS = [
  ["breakfast", "Breakfast"],
  ["lunch", "Lunch"],
  ["dinner", "Dinner"],
] as const;
const field = "h-11 text-base sm:text-sm";
const chip = (on: boolean) =>
  cn(
    "min-h-11 rounded-full px-3.5 text-[13px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    on ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
  );

/** Adds a workout, a meal (with who cooks) or your own entry to a day. */
export function AddEntryDialog({
  day,
  sessions,
  members,
  me,
  initial,
  onClose,
}: {
  day: string;
  sessions: { id: string; name: string; exercises: number }[];
  members: { id: string; name: string; me: boolean }[];
  me: string | null;
  initial?: Choice | undefined;
  onClose: () => void;
}) {
  const invalidate = useInvalidateCalendar();
  const [kind, setKind] = useState<Choice>(initial ?? "work");
  const [date, setDate] = useState(day);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await action();
      await invalidate();
      toast.success(done);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
      setBusy(false);
    }
  }

  const when = dateOf(date).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add to {when}</DialogTitle>
          <DialogDescription>Workouts, meals and your own plans in one place.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="What to add">
          {CHOICES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={kind === c.id}
              onClick={() => {
                setKind(c.id);
                setError(null);
              }}
              className={chip(kind === c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
        <label className="block space-y-1 text-xs font-medium text-muted-foreground">
          Date
          <Input
            type="date"
            className={field}
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
          />
        </label>

        {kind === "workout" ? (
          <WorkoutForm
            sessions={sessions}
            busy={busy}
            onSave={(s) => void run(() => gym.schedule(s.id, date), `${s.name} on ${when}`)}
          />
        ) : kind === "meal" ? (
          <MealForm
            members={members}
            me={me}
            busy={busy}
            onSave={(m) =>
              void run(() => calendar.planMeal({ ...m, day: date }), `${m.title} planned`)
            }
          />
        ) : (
          <EntryForm
            category={kind}
            canShare={members.length > 1}
            busy={busy}
            onSave={(draft) => {
              const r = parseEntry({ ...draft, category: kind, date });
              if (!r.ok) return setError(r.error);
              void run(() => calendar.addEvent(r.value), `${r.value.title} added`);
            }}
          />
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

function WorkoutForm({
  sessions,
  busy,
  onSave,
}: {
  sessions: { id: string; name: string; exercises: number }[];
  busy: boolean;
  onSave: (s: { id: string; name: string }) => void;
}) {
  if (!sessions.length)
    return (
      <p className="text-sm text-muted-foreground">
        No workouts in your plan yet. Make one in Gym first.
      </p>
    );
  return (
    <ul className="space-y-1.5" aria-label="Your workouts">
      {sessions.map((s) => (
        <li key={s.id}>
          <button
            type="button"
            disabled={busy}
            onClick={() => onSave(s)}
            className="flex min-h-12 w-full items-center justify-between rounded-2xl border border-input bg-card px-4 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <span className="font-semibold">{s.name}</span>
            <span className="text-xs text-muted-foreground">{s.exercises} exercises · +50 XP</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function MealForm({
  members,
  me,
  busy,
  onSave,
}: {
  members: { id: string; name: string; me: boolean }[];
  me: string | null;
  busy: boolean;
  onSave: (m: {
    slot: string;
    title: string;
    recipe_id: string | null;
    people: number;
    cook_user_id: string | null;
  }) => void;
}) {
  const recipes = useQuery(recipesQuery).data?.recipes ?? [];
  const [slot, setSlot] = useState<string>("dinner");
  const [title, setTitle] = useState("");
  const [recipeId, setRecipeId] = useState<string>("");
  const [people, setPeople] = useState(String(Math.max(1, members.length)));
  const [cook, setCook] = useState<string>(me ?? "");
  const n = Number(people);
  const name = recipeId ? (recipes.find((r) => r.id === recipeId)?.title ?? title) : title.trim();
  const ok = !!name && Number.isFinite(n) && n > 0 && n <= 50;
  return (
    <div className="space-y-3">
      <div className="flex gap-1.5" role="radiogroup" aria-label="Meal">
        {SLOTS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={slot === id}
            onClick={() => setSlot(id)}
            className={chip(slot === id)}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="block space-y-1 text-xs font-medium text-muted-foreground">
        From your recipes
        <select
          className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
          value={recipeId}
          onChange={(e) => setRecipeId(e.target.value)}
        >
          <option value="">Type a name instead</option>
          {recipes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title}
            </option>
          ))}
        </select>
      </label>
      {!recipeId && (
        <Input
          aria-label="Meal name"
          placeholder="What's cooking?"
          className={field}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1 text-xs font-medium text-muted-foreground">
          Who cooks
          <select
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
            value={cook}
            onChange={(e) => setCook(e.target.value)}
          >
            <option value="">Not decided</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">
          For how many
          <Input
            type="number"
            min={1}
            max={50}
            inputMode="numeric"
            className={field}
            value={people}
            onChange={(e) => setPeople(e.target.value)}
          />
        </label>
      </div>
      {members.length > 1 && (
        <p className="text-xs text-muted-foreground">
          Everyone in your kitchen sees planned meals and who cooks.
        </p>
      )}
      <Button
        className="h-12 w-full"
        disabled={busy || !ok}
        onClick={() =>
          onSave({
            slot,
            title: name,
            recipe_id: recipeId || null,
            people: n,
            cook_user_id: cook || null,
          })
        }
      >
        Plan it
      </Button>
    </div>
  );
}

function EntryForm({
  category,
  canShare,
  busy,
  onSave,
}: {
  category: EventCategory;
  canShare: boolean;
  busy: boolean;
  onSave: (d: {
    title: string;
    start: string;
    end: string;
    repeat: Repeat;
    note: string;
    shared: boolean;
  }) => void;
}) {
  const [f, setF] = useState({
    title: "",
    start: "",
    end: "",
    repeat: "none" as Repeat,
    note: "",
    shared: false,
  });
  const isNote = category === "note";
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(f);
      }}
    >
      <Input
        aria-label="Title"
        placeholder={isNote ? "Title (optional)" : CATEGORY_LABEL[category]}
        className={field}
        value={f.title}
        onChange={(e) => setF({ ...f, title: e.target.value })}
      />
      {!isNote && (
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            From (optional)
            <Input
              type="time"
              className={field}
              value={f.start}
              onChange={(e) => setF({ ...f, start: e.target.value })}
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            To (optional)
            <Input
              type="time"
              className={field}
              value={f.end}
              onChange={(e) => setF({ ...f, end: e.target.value })}
            />
          </label>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Repeat">
        <span className="mr-1 text-xs font-medium text-muted-foreground">Repeat</span>
        {REPEATS.map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={f.repeat === r}
            onClick={() => setF({ ...f, repeat: r })}
            className={chip(f.repeat === r)}
          >
            {REPEAT_LABEL[r]}
          </button>
        ))}
      </div>
      <label className="block space-y-1 text-xs font-medium text-muted-foreground">
        {isNote ? "Note" : "Note (optional)"}
        <textarea
          rows={isNote ? 3 : 2}
          maxLength={1000}
          placeholder={isNote ? "Anything to remember" : "Place, people, anything"}
          className="w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground sm:text-sm"
          value={f.note}
          onChange={(e) => setF({ ...f, note: e.target.value })}
        />
      </label>
      {canShare && (
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
          Show to my kitchen
          <Switch
            checked={f.shared}
            onCheckedChange={(shared) => setF({ ...f, shared })}
            aria-label="Show to my kitchen"
          />
        </label>
      )}
      <p className="rounded-xl bg-secondary px-3 py-2 text-xs text-muted-foreground">
        The AI sees your calendar, so "Ask AI to plan" fits workouts and meals around this.
      </p>
      <Button type="submit" className="h-12 w-full" disabled={busy}>
        Add to calendar
      </Button>
    </form>
  );
}
