import { useQuery } from "@tanstack/react-query";
import { logsQuery, profileQuery } from "@/features/gym/data";
import type { SkinId } from "@/lib/skins";
import { MyAvatar } from "@/features/pet/MyAvatar";
import { levelShare, parseGoals, useProgress } from "@/features/social/progress";

/** Big Widgets name on one line: the longer the name, the smaller the type. */
export function nameSize(name: string): string {
  const n = [...name].length;
  if (n <= 5) return "5.5rem";
  if (n <= 7) return "4.25rem";
  if (n <= 9) return "3.4rem";
  if (n <= 12) return "2.6rem";
  return "2rem";
}

/** First name from the sign-in: the name the account gave, else the part of the email before the @. */
export function displayName(
  user: { email?: string | undefined; user_metadata?: Record<string, unknown> } | null | undefined,
): string {
  const full = user?.user_metadata?.["full_name"] ?? user?.user_metadata?.["name"];
  if (typeof full === "string" && full.trim()) return full.trim().split(/\s+/)[0]!;
  const local = user?.email?.split("@")[0]?.split(/[._-]/)[0] ?? "";
  return local ? local[0]!.toUpperCase() + local.slice(1) : "You";
}

/** The top of Profile in each style: big name and widgets, a voxel hero with stats, or a wide name with a spec table. */
export function ProfileHero({ skin, name }: { skin: Exclude<SkinId, "classic">; name: string }) {
  const p = useQuery(profileQuery).data;
  const logs = useQuery(logsQuery).data ?? [];
  const per = p?.sessions_per_week ?? 3;
  const month = logs.filter((l) => Date.now() - Date.parse(l.finished_at) < 30 * 86_400_000).length;
  const consistency = Math.min(100, Math.round((month / Math.max(1, per * 4.3)) * 100));
  const progress = useProgress();
  const goals = parseGoals(p?.goal);
  const share = progress ? levelShare(progress) : 0;

  if (skin === "widgets")
    return (
      <div className="space-y-3">
        <div className="flex items-end justify-between gap-2">
          <h1
            className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap leading-[0.85]"
            style={{ fontSize: nameSize(name) }}
          >
            {name}
          </h1>
          <MyAvatar className="-mb-2 h-28 w-28 shrink-0" />
        </div>
        {progress && (
          <div
            className="flex items-center gap-3 rounded-[28px] bg-[#0E0E0E] p-4 text-[#F4F1EA]"
            aria-label={`Level ${progress.level}, ${progress.xp} XP, ${progress.streak} day streak`}
          >
            <div className="text-center">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">
                Lvl
              </div>
              <div className="led text-4xl leading-none text-[#F05A28]">
                {String(progress.level).padStart(2, "0")}
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex justify-between text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">
                <span>{progress.xp} XP</span>
                <span>{progress.next_level - progress.xp} to next</span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-[#B9C46A]"
                  style={{ width: `${share * 100}%` }}
                />
              </div>
            </div>
            <div className="text-center">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">
                Streak
              </div>
              <div className="led text-4xl leading-none">
                {String(progress.streak).padStart(2, "0")}
              </div>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3" data-pet-perch>
          <div className="h-36 rounded-[28px] p-4 text-[#0E0E0E]" style={{ background: "#F05A28" }}>
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">
              Last 30 days
            </div>
            <div className="led mt-2 text-5xl leading-none">{String(month).padStart(2, "0")}</div>
            <div className="text-xs font-bold">workouts</div>
          </div>
          <div className="h-36 rounded-[28px] p-4 text-[#1d1f12]" style={{ background: "#B9C46A" }}>
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">Goal</div>
            <div
              className={`mt-2 break-words font-heading uppercase leading-[0.9] ${goals.length > 1 ? "text-xl" : "text-3xl"}`}
            >
              {goals.length ? goals.join(" · ") : "Set a goal"}
            </div>
          </div>
        </div>
      </div>
    );

  if (skin === "voxel") {
    const level = progress?.level ?? 1;
    const stats: [string, number, string][] = [
      ["Consistency", consistency, "#FFC94A"],
      ["Strength", Math.min(100, 30 + logs.length * 2), "#FF6FB5"],
      ["Plan", Math.min(100, per * 20), "#5AA9FF"],
    ];
    return (
      <div className="space-y-3">
        <div
          className="relative h-56 overflow-hidden rounded-2xl border-[1.5px] border-border"
          style={{ background: "radial-gradient(circle at 30% 60%,#3B2A7A,#211A42 70%)" }}
        >
          <MyAvatar className="skin-bob absolute bottom-3 left-2 h-40 w-40" />
          <div className="absolute left-44 right-3 top-4">
            <div className="px-tag text-[#FFC94A]">
              Level {level}
              {progress && progress.streak > 0 && (
                <span className="ml-2 text-[#FF6FB5]">🔥{progress.streak}</span>
              )}
            </div>
            <div className="px-font truncate text-3xl leading-none">{name}</div>
            <div className="mt-1.5 text-xs text-muted-foreground">
              {p?.height_cm ?? "—"} cm · {p?.weight_kg ?? "—"} kg
              <br />
              {goals.length ? goals.join(" · ") : "No goal yet"}
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded border-[1.5px] border-border bg-[#14102A]">
              <div
                className="skin-fill h-full bg-primary"
                style={{ width: `${Math.max(4, share * 100)}%` }}
              />
            </div>
            {progress && (
              <div className="mt-1 text-[10px] text-muted-foreground">
                {progress.xp} XP · {progress.next_level - progress.xp} to level {level + 1}
              </div>
            )}
          </div>
        </div>
        <div className="rounded-2xl border-[1.5px] border-border bg-card p-4">
          {stats.map(([n, v, c]) => (
            <div key={n} className="mb-2.5 last:mb-0">
              <div className="flex justify-between text-sm">
                <span>{n}</span>
                <span className="px-font" style={{ color: c }}>
                  {v}
                </span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded bg-[#14102A]">
                <div className="skin-fill h-full" style={{ width: `${v}%`, background: c }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
}
