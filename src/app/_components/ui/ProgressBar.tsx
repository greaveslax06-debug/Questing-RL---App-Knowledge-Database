import { cx } from "./cx";

/** Bar colors: the accent, or one per kind of achievement progress (R3.4). */
export type ProgressTone = "accent" | "level" | "streak" | "quests" | "mastery";

const TONE_CLASS: Record<ProgressTone, string> = {
  accent: "bg-accent",
  level: "bg-progress-level",
  streak: "bg-progress-streak",
  quests: "bg-progress-quests",
  mastery: "bg-progress-mastery",
};

/**
 * A progress bar: quest progress, character XP, mastery XP and achievements. `percent` is
 * how full it is (0 to 100); the aria values say what it measures. `striped` draws XP
 * owed; `tone` picks the fill color (the accent unless given). `slim` draws a thin bar and
 * `muted` softens its color, for achievements not yet earned.
 */
export function ProgressBar(props: {
  label: string;
  value: number;
  max: number;
  percent: number;
  valueText?: string;
  striped?: boolean;
  tone?: ProgressTone;
  slim?: boolean;
  muted?: boolean;
}) {
  const width = `${Math.min(100, Math.max(0, props.percent))}%`;
  return (
    <div
      role="progressbar"
      aria-label={props.label}
      aria-valuemin={0}
      aria-valuemax={props.max}
      aria-valuenow={props.value}
      aria-valuetext={props.valueText}
      className={cx("overflow-hidden rounded-full", props.slim ? "h-1.5 bg-current/10" : "h-3 bg-current/15")}
    >
      <div
        className={cx(
          "h-full rounded-full",
          props.striped ? "border border-accent bg-owed opacity-60" : TONE_CLASS[props.tone ?? "accent"],
          props.muted && "opacity-50 saturate-50",
        )}
        style={{ width }}
      />
    </div>
  );
}
