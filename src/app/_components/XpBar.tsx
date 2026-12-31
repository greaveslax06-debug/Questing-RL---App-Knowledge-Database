import type { LevelView } from "@/lib/types";
import { ProgressBar, Reason, type ProgressTone } from "./ui";

/** The character's level bar, with its XP written on it. */
export function XpBar({ progress, label }: { progress: LevelView; label: string }) {
  const { xpIntoLevel, xpForNextLevel, xpOwed } = progress;
  const percent = xpForNextLevel ? Math.min(100, (xpIntoLevel / xpForNextLevel) * 100) : 100;
  // XP owed (docs/CHARACTER_AND_MASTERY.md): a striped stretch the next XP fills first.
  const owedPercent = xpOwed > 0 ? Math.min(100, Math.max(6, (xpOwed / (xpForNextLevel ?? xpOwed)) * 100)) : 0;
  return (
    <div className="flex flex-col">
      <ProgressBar
        label={label}
        value={xpIntoLevel}
        max={xpForNextLevel ?? xpIntoLevel}
        percent={xpOwed > 0 ? owedPercent : percent}
        striped={xpOwed > 0}
        tone="xp"
        large
        text={xpOwed > 0 ? undefined : xpForNextLevel === null ? "Max level reached" : `${xpIntoLevel} / ${xpForNextLevel} XP`}
        valueText={
          xpOwed > 0
            ? `${xpOwed} XP owed before progress resumes`
            : xpForNextLevel === null
              ? "Max level reached"
              : `${xpIntoLevel} of ${xpForNextLevel} XP to the next level`
        }
      />
      {xpOwed > 0 && (
        <Reason
          why="It's from a corrected log. Earn it back, and your progress toward the next level resumes."
          className="text-xs text-quiet"
        >
          {xpOwed} XP owed
        </Reason>
      )}
    </div>
  );
}

/** "35 / 50 mastery XP to Mastery 8". */
export function masteryXpLine({ level, xpIntoLevel, xpForNextLevel }: LevelView): string {
  return xpForNextLevel === null ? "Highest mastery reached" : `${xpIntoLevel} / ${xpForNextLevel} mastery XP to Mastery ${level + 1}`;
}

/** A skill's mastery bar, in the stone of what it trains. */
export function MasteryBar({ progress, label, tone }: { progress: LevelView; label: string; tone: ProgressTone }) {
  const { xpIntoLevel, xpForNextLevel } = progress;
  return (
    <ProgressBar
      label={label}
      value={xpIntoLevel}
      max={xpForNextLevel ?? xpIntoLevel}
      percent={xpForNextLevel === null ? 100 : (xpIntoLevel / xpForNextLevel) * 100}
      valueText={masteryXpLine(progress)}
      tone={tone}
      slim
    />
  );
}
