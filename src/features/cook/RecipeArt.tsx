import { cn } from "@/lib/utils";

/** The look of a dish picture: which drawing, and which colours. Chosen from the title and the ingredients, no photo needed. */
export type ArtKind = "bowl" | "plate" | "pan" | "salad" | "toast";

const KIND_WORDS: [ArtKind, RegExp][] = [
  ["salad", /salad|salat|slaw|bowl of greens/i],
  ["toast", /toast|sandwich|wrap|bread|brot|bagel|pancake|waffle/i],
  ["pan", /egg|omelet|omelette|scramble|shakshuka|frittata|fried|stir.?fry|pan\b/i],
  ["bowl", /soup|stew|dal|dhal|curry|chili|porridge|oat|lentil|chickpea|bean|ragu|broth/i],
  ["plate", /pasta|spaghetti|noodle|pizza|rice|risotto|steak|chicken|fish|salmon|burger|potato|baked|roast/i],
];

export function artKind(title: string): ArtKind {
  return KIND_WORDS.find(([, re]) => re.test(title))?.[0] ?? "bowl";
}

const FOOD_COLORS: [RegExp, string][] = [
  [/lentil|dal|dhal|turmeric|corn|mais/i, "#E3B23C"],
  [/tomato|tomate|pepper|paprika|chili|berry|beet/i, "#D8452B"],
  [/spinach|spinat|kale|basil|herb|parsley|pea|erbse|broccoli|zucchini|cucumber|gurke|lettuce|salat/i, "#5E9B4A"],
  [/chickpea|kichererbse|hummus|potato|kartoffel|pasta|noodle|nudel|cheese|k[aä]se|oat|hafer/i, "#E8C56E"],
  [/carrot|karotte|möhre|pumpkin|k[uü]rbis|sweet potato|orange/i, "#E8862F"],
  [/egg|ei\b|eier|banana|banane/i, "#F2B81C"],
  [/chicken|h[aä]hnchen|pork|beef|rind|meat|fleisch|fish|salmon|lachs/i, "#D9A06B"],
  [/mushroom|pilz|champignon|bean|bohne|cocoa|kakao/i, "#9C6B4E"],
  [/avocado/i, "#7FA650"],
];
const FALLBACK = ["#E3B23C", "#D8452B", "#5E9B4A", "#E8862F"];

/** Up to four food colours from the ingredient names, in order, never the same one twice. */
export function artColors(names: readonly string[]): string[] {
  const out: string[] = [];
  for (const n of names) {
    const hit = FOOD_COLORS.find(([re]) => re.test(n))?.[1];
    if (hit && !out.includes(hit)) out.push(hit);
    if (out.length === 4) break;
  }
  for (const c of FALLBACK) if (out.length < 4 && !out.includes(c)) out.push(c);
  return out;
}

const INK = "#1C1B18";
const CREAM = "#FBF9F3";
const RICE = "#F7F2E6";

function Steam() {
  return (
    <g fill="none" stroke={INK} strokeOpacity=".35" strokeWidth="3" strokeLinecap="round">
      {[132, 160, 188].map((x, i) => (
        <path key={x} className="steam" style={{ animationDelay: `${i * 0.5}s` }} d={`M${x} 70c-8-8 8-14 0-24s8-14 0-22`} />
      ))}
    </g>
  );
}

function Leaf({ x, y, r = 0 }: { x: number; y: number; r?: number }) {
  return <path transform={`translate(${x} ${y}) rotate(${r})`} d="M0 0C-4-9 2-16 12-18C13-8 8-2 0 0Z" fill="#4E8A3E" stroke={INK} strokeWidth="2" strokeLinejoin="round" />;
}

function Bowl({ c }: { c: string[] }) {
  return (
    <g>
      <ellipse cx="160" cy="176" rx="96" ry="9" fill={INK} opacity=".12" />
      <path d="M58 104Q60 170 160 170Q260 170 262 104Z" fill={CREAM} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M64 122Q160 140 256 122" fill="none" stroke={c[1]} strokeWidth="9" strokeLinecap="round" />
      <ellipse cx="160" cy="104" rx="102" ry="22" fill={CREAM} stroke={INK} strokeWidth="3" />
      <ellipse cx="160" cy="105" rx="90" ry="16" fill={c[0]} stroke={INK} strokeWidth="2.5" />
      <ellipse cx="190" cy="104" rx="26" ry="9" fill={RICE} stroke={INK} strokeWidth="2" />
      <circle cx="120" cy="104" r="6" fill={c[1]} stroke={INK} strokeWidth="2" />
      <circle cx="146" cy="110" r="5" fill={c[2]} stroke={INK} strokeWidth="2" />
      <circle cx="132" cy="98" r="4" fill={c[3]} stroke={INK} strokeWidth="2" />
      <Leaf x={156} y={104} r={-20} />
      <Leaf x={166} y={101} r={25} />
      <Steam />
    </g>
  );
}

function Plate({ c }: { c: string[] }) {
  return (
    <g>
      <ellipse cx="160" cy="170" rx="116" ry="12" fill={INK} opacity=".12" />
      <ellipse cx="160" cy="130" rx="116" ry="38" fill={CREAM} stroke={INK} strokeWidth="3" />
      <ellipse cx="160" cy="132" rx="84" ry="25" fill="none" stroke={INK} strokeOpacity=".18" strokeWidth="2" />
      <path d="M92 128c8-34 52-44 76-30 24-12 62-6 68 24-14 18-110 24-144 6Z" fill={c[0]} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M110 120c14-10 28-8 38 0M156 112c14-8 30-6 40 2M126 132c18-6 36-4 52 2" fill="none" stroke={INK} strokeOpacity=".4" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="136" cy="116" r="9" fill={c[1]} stroke={INK} strokeWidth="2.5" />
      <circle cx="184" cy="120" r="8" fill={c[1]} stroke={INK} strokeWidth="2.5" />
      <circle cx="162" cy="126" r="6" fill={c[3]} stroke={INK} strokeWidth="2" />
      <Leaf x={150} y={108} r={-30} />
      <Leaf x={170} y={106} r={20} />
      <Steam />
    </g>
  );
}

function Pan({ c }: { c: string[] }) {
  return (
    <g>
      <ellipse cx="150" cy="176" rx="96" ry="8" fill={INK} opacity=".12" />
      <rect x="236" y="118" width="70" height="14" rx="7" fill={INK} />
      <ellipse cx="150" cy="130" rx="102" ry="40" fill="#3A3833" stroke={INK} strokeWidth="3" />
      <ellipse cx="150" cy="128" rx="88" ry="31" fill="#4A4741" />
      <path d="M96 128c0-18 22-26 42-20 18-8 40 2 38 22-4 16-26 20-44 16-22 4-36-6-36-18Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="132" cy="126" r="14" fill={c[0] === "#E3B23C" ? "#F2B81C" : c[0]} stroke={INK} strokeWidth="2.5" />
      <circle cx="127" cy="121" r="4" fill="#fff" opacity=".6" />
      <path d="M186 124c10-8 28-6 34 4-4 12-26 14-36 6Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="204" cy="128" r="10" fill="#F2B81C" stroke={INK} strokeWidth="2.5" />
      <circle cx="170" cy="112" r="5" fill={c[2]} stroke={INK} strokeWidth="2" />
      <Steam />
    </g>
  );
}

function Salad({ c }: { c: string[] }) {
  return (
    <g>
      <ellipse cx="160" cy="176" rx="96" ry="9" fill={INK} opacity=".12" />
      {[[110, 96, -30], [130, 84, -10], [160, 80, 0], [190, 84, 12], [212, 96, 30], [145, 92, -20], [178, 92, 18]].map(([x, y, r], i) => (
        <path key={i} transform={`translate(${x} ${y}) rotate(${r})`} d="M0 20C-14 6-8-14 0-22C8-14 14 6 0 20Z" fill={i % 2 ? "#5E9B4A" : "#7FB35F"} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      ))}
      <circle cx="140" cy="100" r="9" fill={c[1]} stroke={INK} strokeWidth="2.5" />
      <circle cx="182" cy="102" r="8" fill={c[1]} stroke={INK} strokeWidth="2.5" />
      <circle cx="162" cy="96" r="6" fill={c[3]} stroke={INK} strokeWidth="2" />
      <path d="M58 104Q60 170 160 170Q260 170 262 104Z" fill={CREAM} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M64 124Q160 142 256 124" fill="none" stroke={c[2]} strokeWidth="9" strokeLinecap="round" />
      <ellipse cx="160" cy="104" rx="102" ry="14" fill="none" stroke={INK} strokeWidth="3" />
    </g>
  );
}

function Toast({ c }: { c: string[] }) {
  return (
    <g>
      <ellipse cx="160" cy="170" rx="104" ry="10" fill={INK} opacity=".12" />
      <path d="M96 150V96C70 94 70 58 98 56C112 40 138 44 148 54C160 42 190 42 202 56C232 58 232 94 208 96V150Q152 160 96 150Z" fill="#E8C078" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M110 140V100C98 98 98 72 114 70C124 62 140 64 148 70C160 62 178 64 188 72C204 72 204 98 194 100V140Z" fill={c[0]} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" opacity=".95" />
      <circle cx="138" cy="96" r="8" fill={c[1]} stroke={INK} strokeWidth="2.5" />
      <circle cx="166" cy="104" r="7" fill={c[2]} stroke={INK} strokeWidth="2.5" />
      <Leaf x={150} y={90} r={-10} />
    </g>
  );
}

const DRAW: Record<ArtKind, (p: { c: string[] }) => React.ReactElement> = { bowl: Bowl, plate: Plate, pan: Pan, salad: Salad, toast: Toast };

/**
 * A drawn picture of the dish, made from the title and the ingredients (no photo needed). The steam rises slowly; with
 * reduced motion it stands still. Decorative: the title next to it says what the dish is.
 */
export function RecipeArt({ title, ingredients, className }: { title: string; ingredients: readonly string[]; className?: string | undefined }) {
  const Draw = DRAW[artKind(title)];
  return (
    <svg viewBox="0 0 320 200" className={cn("h-full w-full", className)} aria-hidden="true" focusable="false">
      <Draw c={artColors(ingredients)} />
    </svg>
  );
}
