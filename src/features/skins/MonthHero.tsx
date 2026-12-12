import type { SkinId } from "@/lib/skins";

type Day = { iso: string; date: number; inMonth: boolean; count: number; today: boolean };
type Props = { skin: Exclude<SkinId, "classic">; title: string; days: Day[] };

const C30 = Math.cos(Math.PI / 6);
const P = (x: number, y: number, z: number) => [(x - y) * C30, (x + y) * 0.5 - z] as const;
const pts = (a: (readonly [number, number])[]) =>
  a.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

/** Voxel: the month as a city; one tower per day, taller for more sessions. Built from three faces per tower. */
function Skyline({ days }: { days: Day[] }) {
  const cols = days.map((d, i) => ({
    d,
    x: (i % 7) * 1.6,
    y: Math.floor(i / 7) * 1.6,
    h: d.inMonth ? 0.4 + d.count * 2.2 : 0.2,
  }));
  const order = [...cols].sort((a, b) => a.x + a.y - (b.x + b.y));
  const color = (c: (typeof cols)[number]) =>
    !c.d.inMonth
      ? "#2A2152"
      : c.d.today
        ? "#FFC94A"
        : c.d.count
          ? ["#9B6BFF", "#B6F35C", "#FF6FB5"][c.d.date % 3]!
          : "#3A2E6B";
  const shade = (hex: string, f: number) => {
    const n = parseInt(hex.slice(1), 16);
    const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) =>
      Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f),
    );
    return `rgb(${ch.join(",")})`;
  };
  return (
    <svg
      viewBox="-10 -9 20 18"
      className="h-72 w-full"
      role="img"
      aria-label="Your month as towers, one per day"
    >
      {order.map((c) => {
        const { x, y, h } = c,
          w = 1.2,
          col = color(c);
        return (
          <g key={c.d.iso}>
            <polygon
              points={pts([P(x, y + w, 0), P(x + w, y + w, 0), P(x + w, y + w, h), P(x, y + w, h)])}
              fill={shade(col, 0.86)}
            />
            <polygon
              points={pts([P(x + w, y, 0), P(x + w, y + w, 0), P(x + w, y + w, h), P(x + w, y, h)])}
              fill={shade(col, 0.66)}
            />
            <polygon
              points={pts([P(x, y, h), P(x + w, y, h), P(x + w, y + w, h), P(x, y + w, h)])}
              fill={shade(col, 1.12)}
            />
          </g>
        );
      })}
    </svg>
  );
}

/** The head of the month page in each style. */
export function MonthHero({ skin, title, days }: Props) {
  const inMonth = days.filter((d) => d.inMonth);
  const planned = inMonth.reduce((n, d) => n + d.count, 0);
  const active = inMonth.filter((d) => d.count).length;
  const [month = "", year = ""] = title.split(" ");
  if (skin === "voxel")
    return (
      <div>
        <div className="px-tag text-muted-foreground">{title}</div>
        <div className="px-font text-3xl leading-none">Your city of effort</div>
        <p className="mt-1 text-sm text-muted-foreground">
          Each tower is a day. Taller means more sessions.
        </p>
        <Skyline days={days} />
        <div className="grid grid-cols-3 gap-2 rounded-2xl border-[1.5px] border-border bg-card p-3 text-center">
          {[
            ["Sessions", planned, "#B6F35C"],
            ["Active days", active, "#FF6FB5"],
            ["Rest days", inMonth.length - active, "#FFC94A"],
          ].map(([t, v, c]) => (
            <div key={t as string}>
              <div className="px-tag text-muted-foreground">{t}</div>
              <div className="px-font text-2xl" style={{ color: c as string }}>
                {v}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  if (skin === "widgets")
    return (
      <div className="flex items-end justify-between">
        <h1 className="min-w-0 truncate text-[4rem] leading-[0.85]">
          {month.slice(0, 3)}
          <span className="text-[#3a3a3e]">{month.slice(3)}</span>
        </h1>
        <div className="ledbg shrink-0 rounded-2xl px-3 py-2 text-right">
          <div className="led text-2xl leading-none text-primary">
            {String(planned).padStart(2, "0")}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#666]">
            planned
          </div>
        </div>
      </div>
    );
  return (
    <div>
      <div className="wide text-[3.2rem] leading-[0.9] text-transparent [-webkit-text-stroke:1.4px_var(--foreground)]">
        {month}
      </div>
      <div className="mt-2 flex justify-between border-y border-border py-2 text-xs uppercase tracking-wider">
        <span>{year}</span>
        <span>{planned} sessions</span>
        <span>{active} active days</span>
      </div>
    </div>
  );
}
