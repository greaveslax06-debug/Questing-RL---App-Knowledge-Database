import { cx } from "./cx";

/**
 * A progress bar: quest progress, character XP and mastery XP. `percent` is how full it
 * is (0 to 100); the aria values say what it measures. `striped` draws XP owed.
 */
export function ProgressBar(props: {
  label: string;
  value: number;
  max: number;
  percent: number;
  valueText?: string;
  striped?: boolean;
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
      className="h-3 overflow-hidden rounded-full bg-current/15"
    >
      <div
        className={cx(
          "h-full rounded-full",
          props.striped ? "border border-accent bg-owed opacity-60" : "bg-accent",
        )}
        style={{ width }}
      />
    </div>
  );
}
