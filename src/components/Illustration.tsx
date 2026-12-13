import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Flat illustrations that stand in for photos: a dish per recipe, a piece of kit per session.
 * Food keeps its own colours; the gym ones follow the palette (--primary, --card, --foreground).
 */

const FOOD: [RegExp, string][] = [
  [/suppe|soup|eintopf|curry|dal|chili|stew/i, "soup"],
  [/pasta|spaghetti|nudel|tagliatelle|lasagne|penne|noodle|ramen/i, "pasta"],
  [/salat|salad|bowl|poke|quinoa|gemüse|veggie|vegetable/i, "salad"],
  [/ei\b|eier|egg|omelett|toast|brot|bread|frühstück|breakfast|rührei/i, "egg"],
  [/fisch|lachs|salmon|fish|thunfisch|tuna|garnele|shrimp/i, "fish"],
  [/reis|rice|risotto|sushi/i, "rice"],
  [
    /pfannkuchen|pancake|waffel|kuchen|cake|dessert|joghurt|yogurt|müsli|muesli|oat|haferflocken|porridge|beere|berry|obst|fruit|traube|nektarine|apfel|apple/i,
    "sweet",
  ],
  [/hähnchen|huhn|chicken|fleisch|beef|rind|schwein|pork|steak|burger|pute|turkey|hack/i, "meat"],
];

export function foodKind(title: string): string {
  return FOOD.find(([re]) => re.test(title))?.[1] ?? "bowl";
}

const plate = (
  <>
    <ellipse cx="60" cy="74" rx="44" ry="13" fill="#000" opacity="0.08" />
    <ellipse cx="60" cy="68" rx="44" ry="14" fill="#fff" />
    <ellipse cx="60" cy="67" rx="33" ry="9.5" fill="#F1ECE2" />
  </>
);
const bowl = (fill: string, rim = "#fff") => (
  <>
    <ellipse cx="60" cy="86" rx="30" ry="5" fill="#000" opacity="0.08" />
    <path d="M18 56h84c0 26-18 38-42 38S18 82 18 56z" fill={rim} />
    <ellipse cx="60" cy="56" rx="42" ry="10" fill={fill} />
  </>
);

const DISHES: Record<string, ReactNode> = {
  soup: (
    <>
      {bowl("#E8893F")}
      <ellipse cx="60" cy="56" rx="30" ry="6" fill="#F2A965" />
      <circle cx="48" cy="55" r="3" fill="#7BA05B" />
      <circle cx="68" cy="57" r="2.5" fill="#7BA05B" />
      <circle cx="75" cy="54" r="2" fill="#F6E7C8" />
      <path
        d="M46 36c-4-5 4-8 0-13M60 38c-4-5 4-8 0-13M74 36c-4-5 4-8 0-13"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        opacity="0.8"
      />
    </>
  ),
  pasta: (
    <>
      {plate}
      <path
        d="M36 64c4-14 20-18 28-12 8 6 2 16-8 14s-10-12 0-12 14 8 22 4"
        stroke="#EDC25B"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M42 62c10 6 24 8 36-2"
        stroke="#E2AE3D"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="58" cy="52" r="6" fill="#D9503B" />
      <path d="M62 44c4-1 7 1 8 4-4 0-7-1-8-4z" fill="#6D9A4E" />
    </>
  ),
  salad: (
    <>
      {bowl("#8DBB5F")}
      <circle cx="44" cy="52" r="6" fill="#D9503B" />
      <ellipse cx="62" cy="50" rx="7" ry="5" fill="#fff" />
      <circle cx="62" cy="50" r="3" fill="#F2B632" />
      <circle cx="78" cy="53" r="5" fill="#8A4F7D" />
      <circle cx="54" cy="58" r="3" fill="#F2B632" />
      <path
        d="M36 54c6-8 12-6 14 0M72 48c4-6 12-4 12 2"
        stroke="#5E8C3A"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  egg: (
    <>
      {plate}
      <path
        d="M40 64c-4-10 6-18 16-14s6 20-2 20-12-2-14-6z"
        fill="#fff"
        stroke="#E9E2D4"
        strokeWidth="1.5"
      />
      <circle cx="50" cy="60" r="6" fill="#F2B632" />
      <rect
        x="66"
        y="52"
        width="24"
        height="18"
        rx="5"
        fill="#D9A560"
        transform="rotate(-8 78 61)"
      />
      <rect
        x="69"
        y="55"
        width="18"
        height="12"
        rx="3"
        fill="#EAC083"
        transform="rotate(-8 78 61)"
      />
    </>
  ),
  fish: (
    <>
      {plate}
      <path d="M32 64c10-12 28-14 40-4l12-6v22l-12-6c-12 8-30 6-40-6z" fill="#F08A6B" />
      <path
        d="M44 56c4 6 4 10 0 16M54 54c4 6 4 12 0 18"
        stroke="#F8B9A2"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="40" cy="62" r="2" fill="#3A2A2E" />
      <circle cx="88" cy="58" r="8" fill="#F2D24B" />
      <circle cx="88" cy="58" r="4" fill="#F8E88A" />
    </>
  ),
  rice: (
    <>
      {bowl("#FBF7EE")}
      <path d="M30 56c4-16 56-16 60 0z" fill="#fff" />
      <circle cx="46" cy="50" r="5" fill="#E8893F" />
      <circle cx="64" cy="46" r="5" fill="#7BA05B" />
      <circle cx="78" cy="52" r="4" fill="#D9503B" />
      <path d="M44 42h2M60 38h2M72 42h2" stroke="#D9D2C2" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  sweet: (
    <>
      {plate}
      <ellipse cx="60" cy="62" rx="26" ry="8" fill="#D9A560" />
      <ellipse cx="60" cy="56" rx="26" ry="8" fill="#EAC083" />
      <ellipse cx="60" cy="50" rx="26" ry="8" fill="#D9A560" />
      <ellipse cx="60" cy="44" rx="26" ry="8" fill="#EAC083" />
      <circle cx="52" cy="40" r="5" fill="#B4425E" />
      <circle cx="66" cy="38" r="5" fill="#8A4F7D" />
      <path
        d="M60 40c4 2 4 8 0 10"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />
    </>
  ),
  meat: (
    <>
      {plate}
      <path d="M34 62c-2-12 12-18 24-14 12 4 14 16 4 22s-26 6-28-8z" fill="#C9854F" />
      <path
        d="M44 58c6-4 14-2 16 4"
        stroke="#E0A874"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="78" cy="58" r="6" fill="#E8893F" />
      <circle cx="86" cy="66" r="5" fill="#7BA05B" />
      <circle cx="74" cy="68" r="4" fill="#D9503B" />
    </>
  ),
  bowl: (
    <>
      {bowl("#F2A965")}
      <circle cx="46" cy="54" r="5" fill="#7BA05B" />
      <circle cx="62" cy="52" r="6" fill="#D9503B" />
      <circle cx="76" cy="55" r="4" fill="#F2D24B" />
    </>
  ),
};

/** A dish drawn flat, sized by its parent. */
export function FoodArt({ title, className }: { title: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 120 100"
      className={cn("h-full w-full", className)}
      role="img"
      aria-label=""
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
    >
      {DISHES[foodKind(title)]}
    </svg>
  );
}

const GYM: [RegExp, string][] = [
  [/push|chest|bench|press|shoulder|upper/i, "barbell"],
  [/leg|squat|lower|glute|ham|quad/i, "kettlebell"],
  [/pull|back|row|lat/i, "pullup"],
  [/arm|bicep|tricep|curl/i, "dumbbell"],
  [/stretch|mobility|yoga|core|abs|rest/i, "mat"],
  [/cardio|run|hiit|bike/i, "shoe"],
];
export function gymKind(name: string, index = 0): string {
  return (
    GYM.find(([re]) => re.test(name))?.[1] ??
    ["dumbbell", "barbell", "kettlebell", "pullup"][Math.abs(index) % 4]!
  );
}

const P = "var(--primary)";
const C = "var(--foreground)";
const KIT: Record<string, ReactNode> = {
  barbell: (
    <>
      <rect x="14" y="58" width="92" height="5" rx="2.5" fill={C} />
      <rect x="22" y="38" width="9" height="46" rx="3" fill={P} />
      <rect x="33" y="46" width="7" height="30" rx="3" fill={C} opacity="0.75" />
      <rect x="89" y="38" width="9" height="46" rx="3" fill={P} />
      <rect x="80" y="46" width="7" height="30" rx="3" fill={C} opacity="0.75" />
    </>
  ),
  dumbbell: (
    <g transform="rotate(-25 60 60)">
      <rect x="34" y="57" width="52" height="7" rx="3.5" fill={C} />
      <rect x="22" y="42" width="12" height="37" rx="4" fill={P} />
      <rect x="86" y="42" width="12" height="37" rx="4" fill={P} />
      <rect x="15" y="48" width="7" height="25" rx="3" fill={C} opacity="0.75" />
      <rect x="98" y="48" width="7" height="25" rx="3" fill={C} opacity="0.75" />
    </g>
  ),
  kettlebell: (
    <>
      <path
        d="M44 44c0-20 32-20 32 0"
        stroke={C}
        strokeWidth="8"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="60" cy="70" r="26" fill={P} />
      <ellipse cx="50" cy="62" rx="6" ry="9" fill="#fff" opacity="0.25" />
    </>
  ),
  pullup: (
    <>
      <rect x="16" y="28" width="88" height="6" rx="3" fill={C} />
      <rect x="22" y="28" width="5" height="62" rx="2" fill={C} opacity="0.5" />
      <rect x="93" y="28" width="5" height="62" rx="2" fill={C} opacity="0.5" />
      <circle cx="60" cy="48" r="8" fill={P} />
      <path
        d="M44 34l8 18M76 34l-8 18M52 58h16l-3 26h-10z"
        stroke={P}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={P}
      />
    </>
  ),
  mat: (
    <>
      <rect x="14" y="68" width="92" height="14" rx="7" fill={P} />
      <rect x="14" y="68" width="14" height="14" rx="7" fill={C} opacity="0.25" />
      <circle cx="60" cy="46" r="9" fill={C} />
      <path
        d="M60 56v10M60 60l-14 6M60 60l14 6"
        stroke={C}
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  shoe: (
    <>
      <path d="M22 78c0-8 4-10 10-12l14-18c4 4 12 6 18 4l22 14c8 4 14 6 14 12v4H22z" fill={P} />
      <rect x="22" y="80" width="78" height="7" rx="3.5" fill={C} />
      <path
        d="M52 56l6 6M62 60l6 6"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.8"
      />
    </>
  ),
};

/** A piece of gym kit on a soft round or arched ground; the colours follow the current palette. */
export function GymArt({
  name,
  index = 0,
  className,
}: {
  name: string;
  index?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={cn("h-full w-full", className)}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="120" height="120" fill="var(--primary-soft)" />
      <circle cx="60" cy="64" r="40" fill="var(--card)" opacity="0.55" />
      {KIT[gymKind(name, index)]}
    </svg>
  );
}
