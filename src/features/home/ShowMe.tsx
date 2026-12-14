import { Link } from "@tanstack/react-router";
import type { SetupStep } from "./today";

/** The avatar's "Show me" link: goes to where the setup step is done. */
export function ShowMe({
  step,
  className,
  label = "Show me →",
}: {
  step: SetupStep;
  className?: string;
  label?: string;
}) {
  if (step.search)
    return (
      <Link to="/pantry" search={step.search} className={className}>
        {label}
      </Link>
    );
  return (
    <Link to={step.to} className={className}>
      {label}
    </Link>
  );
}
