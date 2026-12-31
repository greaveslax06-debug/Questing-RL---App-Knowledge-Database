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

/** The same color for something beside the bar, such as a medallion. */
export const barToneClass = (tone: ProgressTone) => TONE_CLASS[tone];

/**
 * A bar of polished stone: quest progress, character XP, mastery XP, attributes and achievements.
 * `percent` is how full it is (0 to 100); the aria values say what it measures. `striped`
 * draws XP owed. `slim` draws a thin bar, `tall` one on a big moment's screen, `large` the character's own bar with `text` on it,
 * and `muted` softens its color, for achievements not yet earned. `newPercent` is the last part of `percent`, drawn in a cream light: what was just added.
 * `fillsAt` is when that part grows, in milliseconds, for bars that fill one after another.
 */
export function ProgressBar(props: {
  label: string;
  value: number;
  max: number;
  percent: number;
  newPercent?: number;
  fillsAt?: number;
  valueText?: string;
  striped?: boolean;
  tone?: ProgressTone;
  slim?: boolean;
  tall?: boolean;
  large?: boolean;
  /** Written over a `large` bar. */
  text?: string;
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
      className={cx(
        "relative flex w-full rounded-md border border-frame bg-well",
        props.large ? "h-7" : props.slim ? "h-2.5" : props.tall ? "h-5" : "h-3.5",
        TONE_CLASS[props.tone ?? "quest"],
      )}
    >
      <div
        className={cx("h-full rounded-sm", props.striped ? "bar-owed" : "bar-fill", props.muted && "opacity-80 saturate-50")}
        style={{ width: `${filled - added}%` }}
      />
      {added > 0 && (
        <div
          className="h-full origin-left rounded-sm bar-new motion-safe:animate-bar-grow"
          style={{ width: `${added}%`, animationDelay: props.fillsAt === undefined ? undefined : `${props.fillsAt}ms` }}
        />
      )}
      {props.text && (
        <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums text-on-bar">
          {props.text}
        </span>
      )}
    </div>
  );
}
