import { cx } from "./cx";

/** What a bar measures, which decides its color. The attributes go by their own names. */
export type ProgressTone =
  | "gold"
  | "xp"
  | "mastery"
  | "quest"
  | "streak"
  | "strength"
  | "endurance"
  | "dexterity"
  | "knowledge"
  | "focus"
  | "charisma"
  | "vitality";

const TONE_CLASS: Record<ProgressTone, string> = {
  gold: "tone-gold",
  xp: "tone-xp",
  mastery: "tone-mastery",
  quest: "tone-quest",
  streak: "tone-streak",
  strength: "tone-strength",
  endurance: "tone-endurance",
  dexterity: "tone-dexterity",
  knowledge: "tone-knowledge",
  focus: "tone-focus",
  charisma: "tone-charisma",
  vitality: "tone-vitality",
};

/**
 * A glowing bar: quest progress, character XP, mastery XP, attributes and achievements.
 * `percent` is how full it is (0 to 100); the aria values say what it measures. `striped`
 * draws XP owed. `slim` draws a thin bar, `large` the character's own bar, and `muted` softens its color, for achievements not
 * yet earned. `newPercent` is the last part of `percent`, drawn in cream: what was just added.
 */
export function ProgressBar(props: {
  label: string;
  value: number;
  max: number;
  percent: number;
  newPercent?: number;
  valueText?: string;
  striped?: boolean;
  tone?: ProgressTone;
  slim?: boolean;
  large?: boolean;
  muted?: boolean;
}) {
  const filled = Math.min(100, Math.max(0, props.percent));
  const added = Math.min(filled, Math.max(0, props.newPercent ?? 0));
  return (
    <div
      role="progressbar"
      aria-label={props.label}
      aria-valuemin={0}
      aria-valuemax={props.max}
      aria-valuenow={props.value}
      aria-valuetext={props.valueText}
      className={cx("flex rounded-sm bg-well", props.large ? "h-6 border-2 border-frame" : cx("border border-frame-inner", props.slim ? "h-2" : "h-3.5"), TONE_CLASS[props.tone ?? "quest"])}
    >
      <div
        className={cx("h-full rounded-sm", props.striped ? "bar-owed" : "bar-fill", props.muted && "opacity-60 saturate-50")}
        style={{ width: `${filled - added}%` }}
      />
      {added > 0 && (
        <div className="h-full origin-left rounded-sm bar-new motion-safe:animate-bar-grow" style={{ width: `${added}%` }} />
      )}
    </div>
  );
}
