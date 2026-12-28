import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cx } from "./cx";

/** A plain sheet of parchment in a gilded frame: the details of the quest picked in the quest log. */
export function ParchmentSheet({ className, ...props }: ComponentPropsWithoutRef<"article">) {
  return <article className={cx("m-0.5 rounded-lg p-4 parchment parchment-frame", className)} {...props} />;
}

/**
 * A quest card: a framed sheet of parchment with a ribbon across the top edge (the XP
 * reward), a progress pill across the bottom edge, and room for one icon button in the top
 * right corner. Its content is centered.
 */
export function ParchmentCard(props: {
  badge: ReactNode;
  /** An IconButton. */
  corner?: ReactNode;
  pill: { label: string; value: number; max: number; text: string };
  children: ReactNode;
}) {
  return (
    <article className="relative my-5 rounded-lg p-1 parchment parchment-frame">
      <div className="flex flex-col items-center gap-3 rounded-md border border-frame-inner px-3 pb-8 pt-9 text-center">
        {props.children}
      </div>
      <Flourish className="left-0.5 top-0.5" />
      <Flourish className="right-0.5 top-0.5 rotate-90" />
      <Flourish className="bottom-0.5 right-0.5 rotate-180" />
      <Flourish className="bottom-0.5 left-0.5 -rotate-90" />
      <p className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 drop-shadow-md">
        <span className="block whitespace-nowrap px-8 py-1.5 font-display text-xl font-bold seal clip-ribbon">{props.badge}</span>
      </p>
      {props.corner && <div className="absolute right-3 top-3">{props.corner}</div>}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2">
        <ProgressPill {...props.pill} />
      </div>
    </article>
  );
}

/** A corner of the frame: a bracket with a curl and a diamond. Drawn for the top left. */
function Flourish({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      className={cx("pointer-events-none absolute size-8 text-frame", className)}
    >
      <path d="M3 30V9a6 6 0 0 1 6-6h21" />
      <path d="M8 24c0-4 1-6 3.5-6s2.5 3.5.2 3.5M24 8c-4 0-6 1-6 3.5s3.5 2.5 3.5.2" />
      <path d="m10 6.5 3.5 3.5-3.5 3.5L6.5 10Z" fill="currentColor" />
    </svg>
  );
}

/** "12 / 30" in a pill that fills as the quest moves forward. */
export function ProgressPill(props: { label: string; value: number; max: number; text: string }) {
  const percent = props.max > 0 ? Math.min(100, Math.max(0, (props.value / props.max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={props.label}
      aria-valuemin={0}
      aria-valuemax={props.max}
      aria-valuenow={props.value}
      aria-valuetext={props.text}
      className="relative min-w-32 overflow-hidden rounded-lg border-2 border-parchment-edge bg-surface px-5 py-1 text-center shadow-sm"
    >
      <div aria-hidden="true" className="absolute inset-y-0 left-0 bg-good/30" style={{ width: `${percent}%` }} />
      <span className="relative whitespace-nowrap text-sm font-bold tabular-nums">{props.text}</span>
    </div>
  );
}
