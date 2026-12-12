import type { ReactElement } from "react";

type Kind = "bench" | "press" | "squat" | "pull" | "curl" | "lift";

/** Picks a drawing from the exercise name. */
export function exerciseKind(name: string): Kind {
  const n = name.toLowerCase();
  if (/bench|push-?up|fly|chest|dip/.test(n)) return "bench";
  if (/squat|lunge|leg|calf|glute/.test(n)) return "squat";
  if (/pull|chin|row|lat/.test(n)) return "pull";
  if (/curl|tricep|pushdown|extension|raise/.test(n)) return "curl";
  if (/press|shoulder|overhead/.test(n)) return "press";
  return "lift";
}

const INK = "#1C1B18";
const L = { fill: "none", stroke: INK, strokeWidth: 5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const Head = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r="9" fill="#F7EBD6" stroke={INK} strokeWidth="4" />;
const Plate = ({ x, y }: { x: number; y: number }) => (
  <>
    <rect x={x - 5} y={y - 15} width="10" height="30" rx="3" fill="#C8391B" stroke={INK} strokeWidth="3" />
  </>
);

function Figure({ kind }: { kind: Kind }): ReactElement {
  switch (kind) {
    case "bench":
      return (
        <g>
          <rect x="62" y="124" width="120" height="12" rx="5" fill="#fff" stroke={INK} strokeWidth="4" />
          <path d="M80 136v22M170 136v22" {...L} />
          <Head x={72} y={112} />
          <path d="M84 118h70M154 118l16 22M154 118l10 22" {...L} />
          <path d="M104 118V74M136 118V74" {...L} />
          <path d="M70 74h98" {...L} strokeWidth={6} />
          <Plate x={74} y={74} />
          <Plate x={164} y={74} />
        </g>
      );
    case "squat":
      return (
        <g>
          <Head x={120} y={52} />
          <path d="M70 66h100" {...L} strokeWidth={6} />
          <Plate x={72} y={66} />
          <Plate x={168} y={66} />
          <path d="M120 64v44M120 108l-26 12 6 34M120 108l30 12-6 34" {...L} />
          <path d="M84 156h30M136 156h30" {...L} />
        </g>
      );
    case "pull":
      return (
        <g>
          <path d="M60 36h120" {...L} strokeWidth={6} />
          <Head x={120} y={72} />
          <path d="M96 38l12 28M144 38l-12 28" {...L} />
          <path d="M120 82v46M120 128l-14 32M120 128l14 32" {...L} />
        </g>
      );
    case "curl":
      return (
        <g>
          <Head x={120} y={46} />
          <path d="M120 56v54M120 110l-14 48M120 110l14 48" {...L} />
          <path d="M120 66l-28 22 10 -22" {...L} />
          <path d="M120 66l32 24-8-34" {...L} />
          <path d="M92 52h-20M144 40h-6" {...L} strokeWidth={6} />
          <rect x="62" y="44" width="10" height="18" rx="3" fill="#C8391B" stroke={INK} strokeWidth="3" />
          <rect x="140" y="30" width="10" height="18" rx="3" fill="#C8391B" stroke={INK} strokeWidth="3" />
        </g>
      );
    case "press":
      return (
        <g>
          <path d="M70 26h100" {...L} strokeWidth={6} />
          <Plate x={72} y={26} />
          <Plate x={168} y={26} />
          <Head x={120} y={74} />
          <path d="M98 28l12 36M142 28l-12 36" {...L} />
          <path d="M120 84v46M120 130l-14 30M120 130l14 30" {...L} />
        </g>
      );
    default:
      return (
        <g>
          <Head x={96} y={62} />
          <path d="M100 72l30 44M130 116l-24 40M130 116l30 40" {...L} />
          <path d="M104 80l36 14" {...L} />
          <path d="M136 92h40" {...L} strokeWidth={6} />
          <Plate x={138} y={92} />
          <Plate x={176} y={92} />
        </g>
      );
  }
}

/** A small drawing for an exercise: the same hand-drawn look as the recipe pictures. */
export function ExerciseArt({ name, className }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 240 180" className={className} aria-hidden="true" focusable="false">
      <ellipse cx="120" cy="166" rx="84" ry="7" fill="rgba(28,27,24,.12)" />
      <Figure kind={exerciseKind(name)} />
    </svg>
  );
}
