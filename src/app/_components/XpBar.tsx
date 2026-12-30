import type { LevelView } from "@/lib/types";
import { ProgressBar, Reason } from "./ui";

/** A character level bar, or with `mastery` a skill's mastery bar ("Level" only ever means the character). */
export function XpBar({ progress, label, mastery = false }: { progress: LevelView; label: string; mastery?: boolean }) {
  const { xpIntoLevel, xpForNextLevel, xpOwed } = progress;
  const percent = xpForNextLevel ? Math.min(100, (xpIntoLevel / xpForNextLevel) * 100) : 100;
  // XP owed (docs/CHARACTER_AND_MASTERY.md): a striped stretch the next XP fills first.
  const owedPercent = xpOwed > 0 ? Math.min(100, Math.max(6, (xpOwed / (xpForNextLevel ?? xpOwed)) * 100)) : 0;
  return (
    <div className="flex flex-col gap-1">
      <ProgressBar
        label={label}
        value={xpIntoLevel}
        max={xpForNextLevel ?? xpIntoLevel}
        percent={xpOwed > 0 ? owedPercent : percent}
        striped={xpOwed > 0}
        tone={mastery ? "mastery" : "xp"}
        large={!mastery}
        valueText={xpOwed > 0 ? `${xpOwed} XP owed before progress resumes` : undefined}
      />
      {xpOwed > 0 ? (
        <Reason
          why="It's from a corrected log. Earn it back, and your progress toward the next level resumes."
          className="text-xs text-quiet"
        >
          {xpOwed} XP owed
        </Reason>
      ) : (
        <p className="text-xs text-quiet">
          {mastery
            ? xpForNextLevel === null
              ? "Highest mastery reached"
              : `${xpIntoLevel} / ${xpForNextLevel} mastery XP to Mastery ${progress.level + 1}`
            : xpForNextLevel === null
              ? "Max level reached"
              : `${xpIntoLevel} / ${xpForNextLevel} XP to the next level`}
        </p>
      )}
    </div>
  );
}
