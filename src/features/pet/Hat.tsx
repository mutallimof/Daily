import type { Hat as HatKind } from "./tips";

/** A small hat drawn over the avatar's head: a party hat on your birthday, a beanie in winter. */
export function Hat({
  kind,
  x,
  y,
  className = "",
}: {
  kind: Exclude<HatKind, null>;
  x: number;
  y: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={`pointer-events-none absolute h-[34%] w-[34%] ${className}`}
      style={{ left: `${x}%`, top: `${y}%`, transform: "translate(-50%, -78%)" }}
    >
      {kind === "party" ? (
        <>
          <path d="M20 3 L31 34 H9 Z" fill="#FF6FB5" />
          <path d="M14.5 18 L25.5 18 M12 26 L28 26" stroke="#FFC94A" strokeWidth="3" />
          <circle cx="20" cy="4" r="4" fill="#9FF3FF" />
          <ellipse cx="20" cy="34" rx="12" ry="3" fill="#E0559C" />
        </>
      ) : (
        <>
          <path d="M6 30 Q6 10 20 10 Q34 10 34 30 Z" fill="#E5484D" />
          <path d="M9 22 H31" stroke="#F4F1EA" strokeWidth="3" />
          <rect x="4" y="28" width="32" height="7" rx="3" fill="#F4F1EA" />
          <circle cx="20" cy="8" r="5" fill="#F4F1EA" />
        </>
      )}
    </svg>
  );
}
