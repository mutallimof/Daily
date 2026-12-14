import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { LogOut, Trash2 } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, Loading, QueryError } from "@/components/states";
import { supabase } from "@/integrations/supabase/client";
import { bodyWeightQuery, gym, profileQuery, useInvalidateGym } from "@/features/gym/data";
import { toISO } from "@/features/gym/dates";
import { parseProfileForm } from "@/features/gym/profile";
import { BodyScanCard } from "@/features/gym/BodyScan";
import { scanValue } from "@/features/gym/body";
import { cn } from "@/lib/utils";
import { StylePicker } from "@/components/StylePicker";
import { ProfileHero, displayName } from "@/features/skins/ProfileHero";
import { useSkin } from "@/lib/skins";
import { AvatarPicker } from "@/features/pet/AvatarPicker";
import { WeeklyRecap } from "@/features/recap/WeeklyRecap";
import { FeedbackSettings } from "@/components/FeedbackSettings";
import { GOALS, MAX_GOALS, joinGoals, parseGoals, toggleGoal } from "@/features/social/progress";
import { FriendsSection, NameSection, SharedKitchen } from "@/features/social/SocialSections";

export const Route = createFileRoute("/_authenticated/_shell/profile")({
  head: () => ({ meta: [{ title: "Profile — Daily" }] }),
  component: ProfilePage,
});

function ProfileForm() {
  const { data: profile, isLoading, isError, refetch } = useQuery(profileQuery);
  const invalidate = useInvalidateGym();
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [goals, setGoals] = useState<string[]>([]);
  const [perWeek, setPerWeek] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setHeight(profile.height_cm?.toString() ?? "");
    setWeight(profile.weight_kg?.toString() ?? "");
    setGoals(parseGoals(profile.goal));
    setPerWeek(profile.sessions_per_week?.toString() ?? "");
  }, [profile]);

  if (isLoading) return <Loading rows={1} className="h-64" />;
  if (isError) return <QueryError onRetry={() => refetch()} />;

  async function save() {
    const parsed = parseProfileForm({ height, weight, perWeek });
    if (!parsed.ok) {
      toast.error(parsed.error);
      return;
    }
    setBusy(true);
    try {
      await gym.saveProfile({ ...parsed.value, goal: joinGoals(goals) || null });
      await invalidate();
      toast.success("Saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section data-pet-perch className="space-y-4 tile p-4 sm:p-5" aria-label="Profile">
      <div className="grid grid-cols-3 gap-3 text-xs text-muted-foreground">
        <label className="space-y-1">
          Height (cm)
          <Input
            className="h-11"
            inputMode="decimal"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
          />
        </label>
        <label className="space-y-1">
          Weight (kg)
          <Input
            className="h-11"
            inputMode="decimal"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </label>
        <label className="space-y-1">
          Sessions / week
          <Input
            className="h-11"
            inputMode="numeric"
            value={perWeek}
            onChange={(e) => setPerWeek(e.target.value)}
          />
        </label>
      </div>
      <div className="space-y-2">
        <p className="text-xs text-muted-foreground" id="goal-label">
          Goals · pick up to {MAX_GOALS}
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="goal-label">
          {GOALS.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={goals.includes(g)}
              onClick={() => setGoals((gs) => toggleGoal(gs, g))}
              className={cn(
                "h-11 rounded-full border px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                goals.includes(g)
                  ? "border-primary-ink bg-accent font-semibold text-accent-foreground"
                  : "border-input bg-card text-muted-foreground",
              )}
            >
              {g}
            </button>
          ))}
        </div>
      </div>
      <Button className="h-12 w-full sm:w-auto sm:px-8" disabled={busy} onClick={save}>
        Save
      </Button>
    </section>
  );
}

function BodyWeight() {
  const { data = [], isLoading, isError, refetch } = useQuery(bodyWeightQuery);
  const { data: profile } = useQuery(profileQuery);
  const invalidate = useInvalidateGym();
  const [date, setDate] = useState(() => toISO(new Date()));
  const [kg, setKg] = useState("");
  const [scan, setScan] = useState({ fat: "", muscle: "", water: "" });

  async function add() {
    const value = Number(kg.replace(",", "."));
    if (!kg.trim() || !Number.isFinite(value) || value < 20 || value > 400) {
      toast.error("Enter a weight in kg");
      return;
    }
    const fat = scanValue(scan.fat, 2, 70);
    const muscle = scanValue(scan.muscle, 5, 150);
    const water = scanValue(scan.water, 20, 80);
    if (fat === "bad") return void toast.error("Body fat must be 2 to 70 %");
    if (muscle === "bad" || (muscle !== null && muscle >= value))
      return void toast.error("Muscle mass must be 5 to 150 kg, and less than your weight");
    if (water === "bad") return void toast.error("Body water must be 20 to 80 %");
    try {
      await gym.saveBodyWeight(date, value, {
        body_fat_pct: fat,
        muscle_kg: muscle,
        water_pct: water,
      });
      // a scan done: the next one goes back to the automatic date
      if (fat !== null || muscle !== null || water !== null)
        await gym.saveProfile({ next_measure_on: null });
      if (!data.some((d) => d.date > date)) await gym.saveProfile({ weight_kg: value });
      await invalidate();
      setKg("");
      setScan({ fat: "", muscle: "", water: "" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    }
  }

  const points = data.map((d) => ({
    label: new Date(d.date + "T00:00:00").toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
    kg: d.weight_kg,
  }));
  const recent = [...data].reverse().slice(0, 8);

  return (
    <section className="space-y-4" aria-label="Body weight">
      <h2 className="text-lg font-semibold">Body weight</h2>
      <div className="grid grid-cols-[minmax(0,1fr)_5.5rem_auto] items-end gap-2 tile p-4">
        <label className="min-w-0 space-y-1 text-xs text-muted-foreground">
          Date
          <Input
            className="h-11 w-full min-w-0 appearance-none [&::-webkit-date-and-time-value]:text-left"
            type="date"
            value={date}
            max={toISO(new Date())}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label className="min-w-0 space-y-1 text-xs text-muted-foreground">
          kg
          <Input
            className="h-11"
            inputMode="decimal"
            placeholder={profile?.weight_kg?.toString() ?? ""}
            value={kg}
            onChange={(e) => setKg(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
        </label>
        <Button className="h-11 px-5" onClick={add}>
          Add
        </Button>
        <details className="col-span-3 text-sm">
          <summary className="min-h-11 cursor-pointer py-3 text-muted-foreground">
            From a body scan (optional)
          </summary>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["fat", "Body fat %"],
                ["muscle", "Muscle kg"],
                ["water", "Water %"],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="min-w-0 space-y-1 text-xs text-muted-foreground">
                {label}
                <Input
                  className="h-11"
                  inputMode="decimal"
                  value={scan[k]}
                  onChange={(e) => setScan((x) => ({ ...x, [k]: e.target.value }))}
                />
              </label>
            ))}
          </div>
        </details>
      </div>

      <BodyScanCard logs={data} />

      {isLoading ? (
        <Loading rows={1} className="h-56" />
      ) : isError ? (
        <QueryError onRetry={() => refetch()} />
      ) : data.length === 0 ? (
        <Empty>No weigh-ins yet.</Empty>
      ) : (
        <>
          {data.length > 1 && (
            <div className="h-56 tile p-4" role="img" aria-label="Body weight over time">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    domain={[(m: number) => Math.floor(m - 1), (m: number) => Math.ceil(m + 1)]}
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                    width={44}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      color: "var(--foreground)",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="kg"
                    stroke="var(--primary)"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <ul className="tile divide-y">
            {recent.map((d) => (
              <li
                key={d.id}
                className="flex min-h-12 items-center justify-between gap-2 px-4 text-sm"
              >
                <span className="text-muted-foreground">
                  {new Date(d.date + "T00:00:00").toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
                <span className="flex items-center gap-1">
                  <span className="font-medium">{d.weight_kg} kg</span>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Delete weigh-in ${d.date}`}
                    onClick={async () => {
                      try {
                        await gym.deleteBodyWeight(d.id);
                        await invalidate();
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Could not delete");
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function ProfilePage() {
  const navigate = useNavigate();
  const skin = useSkin();
  const { user } = Route.useRouteContext();
  const nickname = useQuery(profileQuery).data?.nickname;
  const name = nickname || displayName(user);
  return (
    <div className="space-y-6">
      <ProfileHero skin={skin} name={name} />
      <WeeklyRecap name={name} />
      <NameSection />
      <AvatarPicker skin={skin} />
      <SharedKitchen />
      <FriendsSection skin={skin} />
      <section
        className="space-y-3 rounded-3xl bg-card p-4 text-card-foreground"
        aria-label="Style"
      >
        <h2 className="text-lg">Style</h2>
        <p className="-mt-2 text-xs text-muted-foreground">Each style has its own avatars.</p>
        <StylePicker />
      </section>
      <FeedbackSettings />
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <ProfileForm />
        <BodyWeight />
      </div>
      <Button
        variant="outline"
        className="h-12 w-full md:hidden"
        onClick={async () => {
          await supabase.auth.signOut();
          navigate({ to: "/auth", replace: true });
        }}
      >
        <LogOut className="mr-1 h-4 w-4" /> Sign out
      </Button>
    </div>
  );
}
