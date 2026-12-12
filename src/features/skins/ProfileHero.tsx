import { useQuery } from "@tanstack/react-query";
import { logsQuery, profileQuery } from "@/features/gym/data";
import type { SkinId } from "@/lib/skins";
import { ZIGZAG } from "@/components/Logo";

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

  if (skin === "widgets")
    return (
      <div className="space-y-3">
        <h1 className="text-[5.5rem] leading-[0.85]">{name}</h1>
        <div className="grid grid-cols-2 gap-3">
          <div className="h-36 rounded-[28px] p-4 text-[#0E0E0E]" style={{ background: "#F05A28" }}>
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">
              Last 30 days
            </div>
            <div className="led mt-2 text-5xl leading-none">{String(month).padStart(2, "0")}</div>
            <div className="text-xs font-bold">workouts</div>
          </div>
          <div className="h-36 rounded-[28px] p-4 text-[#1d1f12]" style={{ background: "#B9C46A" }}>
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">Goal</div>
            <div className="mt-2 break-words font-heading text-3xl uppercase leading-[0.9]">
              {p?.goal ?? "Set a goal"}
            </div>
          </div>
        </div>
      </div>
    );

  if (skin === "voxel") {
    const level = 1 + Math.floor(logs.length / 3);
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
          <img
            src="/art/vox/hero.svg"
            alt="Your voxel hero"
            className="skin-bob absolute bottom-2 left-2 h-52 w-40"
          />
          <div className="absolute left-44 right-3 top-4">
            <div className="px-tag text-[#FFC94A]">Level {level}</div>
            <div className="px-font truncate text-3xl leading-none">{name}</div>
            <div className="mt-1.5 text-xs text-muted-foreground">
              {p?.height_cm ?? "—"} cm · {p?.weight_kg ?? "—"} kg
              <br />
              {p?.goal ?? "No goal yet"}
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded border-[1.5px] border-border bg-[#14102A]">
              <div
                className="skin-fill h-full bg-primary"
                style={{ width: `${((logs.length % 3) / 3) * 100 + 10}%` }}
              />
            </div>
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

  return (
    <div>
      <div className="flex items-start gap-2">
        <h1 className="truncate text-6xl">{name}</h1>
        <svg viewBox="0 0 32 32" className="mt-1 h-6 w-6 shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="14.6" fill="none" stroke="currentColor" strokeWidth="2.2" />
          {ZIGZAG.map((d) => (
            <polyline
              key={d}
              points={d}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </svg>
      </div>
      <div className="mt-4">
        {[
          ["Height", p?.height_cm ? `${p.height_cm} cm` : "—"],
          ["Weight", p?.weight_kg ? `${p.weight_kg} kg` : "—"],
          ["Goal", p?.goal ?? "—"],
          ["Sessions", `${per} a week`],
          ["Last 30 days", `${month} workouts`],
        ].map(([a, b]) => (
          <div key={a} className="flex justify-between border-t border-border py-3">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground">{a}</span>
            <span>{b}</span>
          </div>
        ))}
        <div className="border-t border-border" />
      </div>
    </div>
  );
}
