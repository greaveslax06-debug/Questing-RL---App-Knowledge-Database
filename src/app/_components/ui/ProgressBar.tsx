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

const FILLS_AFTER = ["", "motion-safe:fills-second", "motion-safe:fills-third"] as const;

/**
 * A glowing bar: quest progress, character XP, mastery XP, attributes and achievements.
 * `percent` is how full it is (0 to 100); the aria values say what it measures. `striped`
 * draws XP owed. `slim` draws a thin bar, `tall` one on a big moment's screen, `large` the character's own bar,
 * and `muted` softens its color, for achievements not yet earned. `newPercent` is the last part of `percent`, drawn in cream: what was just added.
 * With `order`, bars shown together fill one after another, from 0.
 */
export function ProgressBar(props: {
  label: string;
  value: number;
  max: number;
  percent: number;
  newPercent?: number;
  order?: 0 | 1 | 2;
  valueText?: string;
  striped?: boolean;
  tone?: ProgressTone;
  slim?: boolean;
  tall?: boolean;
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
      className={cx("flex rounded-sm bg-well", props.large ? "h-6 border-2 border-frame" : cx("border border-frame-inner", props.slim ? "h-2" : props.tall ? "h-5" : "h-3.5"), TONE_CLASS[props.tone ?? "quest"])}
    >
      <div
        className={cx("h-full rounded-sm", props.striped ? "bar-owed" : "bar-fill", props.muted && "opacity-60 saturate-50")}
        style={{ width: `${filled - added}%` }}
      />
      {added > 0 && (
        <div className={cx("h-full origin-left rounded-sm bar-new motion-safe:animate-bar-grow", FILLS_AFTER[props.order ?? 0])} style={{ width: `${added}%` }} />
      )}
    </div>
  );
}
