// What a finished quest's screen shows (R11.4 of docs/IMPLEMENTATION_SPEC.md): the character's bar with
// the quest's XP and that of the log that finished it, and that log's own mastery and attribute.
// Only for show: nothing here is paid.

import type { QuestCharacterGain, QuestGainBar } from "@/lib/types";
import { attributeProgress, settle, type LogCredit } from "./attributes";
import { characterProgress, skillProgress, type LevelProgress } from "./levels";

type Standing = { level: number; into: number; forNext: number | null };

/**
 * A bar from where it was to where it is now. One that reaches the next level fills to the end of the
 * level it was on: what the new level brings has its own moment.
 */
function gainBar(before: Standing, after: Standing, added: number): QuestGainBar {
  const risen = after.level > before.level && before.forNext !== null;
  const now = risen ? { level: before.level, into: before.forNext!, forNext: before.forNext } : after;
  const was = now.level === before.level ? before.into : 0;
  const newInLevel = now.forNext === null ? 0 : settle(Math.max(0, now.into - was));
  return { level: now.level, added, into: now.into, forNext: now.forNext, newInLevel };
}

const standing = ({ level, xpIntoLevel, xpForNextLevel }: LevelProgress): Standing => ({
  level,
  into: xpIntoLevel,
  forNext: xpForNextLevel,
});

/**
 * The character's bar for each quest finished together, in order: each starts where the one before
 * ended, and the last ends at `xpAfter`, before any achievement's XP. A log's XP counts with the first
 * quest it finished.
 */
export function questCharacterGains(params: {
  quests: readonly { questId: string; xpPaid: number; finishedBy: string }[];
  /** The character XP of the logs that finished them. */
  logXp: ReadonlyMap<string, number>;
  xpAfter: number;
  levelReached: number;
}): Map<string, QuestCharacterGain> {
  const counted = new Set<string>();
  const amounts = params.quests.map(({ questId, xpPaid, finishedBy }) => {
    const added = xpPaid + (counted.has(finishedBy) ? 0 : (params.logXp.get(finishedBy) ?? 0));
    counted.add(finishedBy);
    return { questId, added };
  });
  let total = params.xpAfter - amounts.reduce((sum, a) => sum + a.added, 0);
  let level = params.levelReached;
  return new Map(
    amounts.map(({ questId, added }) => {
      const before = characterProgress(total, level);
      const after = characterProgress(total + added, before.level);
      total += added;
      level = after.level;
      return [questId, { ...gainBar(standing(before), standing(after), added), xpOwed: after.xpOwed }];
    }),
  );
}

/** A skill's bar for one log. `trainedBefore` is false for the skill's first log ever. */
export function masteryGain(gain: { before: number; after: number; trainedBefore: boolean }): QuestGainBar {
  const { before, after, trainedBefore } = gain;
  return gainBar(standing(skillProgress(before, trainedBefore)), standing(skillProgress(after, true)), after - before);
}

/** An attribute's bar for one log. */
export function attributeGain({ added, total }: LogCredit): QuestGainBar {
  const at = (points: number): Standing => {
    const { level, pointsIntoLevel, pointsForNextLevel } = attributeProgress(points);
    return { level, into: pointsIntoLevel, forNext: pointsForNextLevel };
  };
  return gainBar(at(Math.max(0, total - added)), at(total), added);
}
