// Rewards from activity logs and the rules for correcting them
// (docs/ACTIVITY_CATALOG.md: What a Logged Activity Gives, Log corrections, Sleep).

import { reducedXp } from "./attributes";
import { LOGGING } from "./config";
import type { DayState, GameDate } from "./gameDay";
import { INTENSITY_RANK, type Intensity } from "./quests";

/** What decides which version of an activity a log is. */
export type ActivityVersion = {
  code: string;
  intensity: Intensity;
  defaultAmount: number;
  versionsDifferBy: "AMOUNT" | "KIND";
};

/**
 * An activity's versions from Light to Heavy when the amount picks between them, or null when
 * the player has to say which one they did (docs/ACTIVITY_CATALOG.md, Logging Flows). The
 * amount picks when the versions add up (AMOUNT) and each one's default is above the one
 * before. Healthy eating and Home cooking have two versions with the same default, so they ask.
 */
export function versionsByAmount<T extends ActivityVersion>(versions: readonly T[]): T[] | null {
  const lightFirst = [...versions].sort((a, b) => INTENSITY_RANK[a.intensity] - INTENSITY_RANK[b.intensity]);
  const picks = lightFirst.every(
    (v, i) => v.versionsDifferBy === "AMOUNT" && (i === 0 || v.defaultAmount > lightFirst[i - 1].defaultAmount),
  );
  return picks && lightFirst.length > 1 ? lightFirst : null;
}

/**
 * The version a log is saved as. When the amount picks, it's the heaviest version whose
 * default was reached (Light below them all), whatever version was asked for (EX-ACT-004).
 * Otherwise it's the one the player chose.
 */
export function versionForAmount<T extends ActivityVersion>(chosen: T, versions: readonly T[], amount: number): T {
  const byAmount = versionsByAmount(versions);
  if (!byAmount) return chosen;
  return byAmount.filter((v) => v.defaultAmount <= amount).at(-1) ?? byAmount[0];
}

/**
 * The amount each version starts at, by code, for the log form to show the version as the
 * amount changes: 0 for Light, then each default. Null when the player has to say.
 */
export function versionStarts(versions: readonly ActivityVersion[]): Map<string, number> | null {
  const byAmount = versionsByAmount(versions);
  return byAmount && new Map(byAmount.map((v, i) => [v.code, i === 0 ? 0 : v.defaultAmount]));
}

/** The version after this one when the amount picks, or null. It limits the load (logLoad). */
export function nextVersion<T extends ActivityVersion>(code: string, versions: readonly T[]): T | null {
  const byAmount = versionsByAmount(versions);
  return byAmount?.[byAmount.findIndex((v) => v.code === code) + 1] ?? null;
}

export type DayLog = {
  id: string;
  activityGroup: string;
  /** The catalog row's character_xp */
  characterXp: number;
  /** The catalog row's skill_xp */
  skillXp: number;
  /** What diminishing returns leave of its XP: 1 is all of it (logMultipliers in attributes.ts). */
  multiplier: number;
  /** What active buffs and debuffs multiply it by (effectMultiplier in effects.ts). 1 without any. */
  characterEffect?: number;
  masteryEffect?: number;
};

export type LogReward = {
  rewarded: boolean;
  characterXpAwarded: number;
  skillXpAwarded: number;
};

/**
 * Rewards for logs of one game day, in the order they count (deleted logs left out).
 * `kept` are the day's logs that keep the XP they already have: they use up the daily
 * limits first, and nothing here changes them (docs/ACTIVITY_CATALOG.md, Diminishing returns).
 * - Each log's XP is multiplied for diminishing returns, buffs and debuffs first and rounded
 *   once, so the limits below work on what's left and a buff can't lift a day past them.
 * - Only the first 2 logs of each activity (all its versions together) give XP.
 * - Character XP from logs stops at 15 for the day.
 * - Skill XP goes to the activity's skill, whether or not it's in a slot (hidden mastery,
 *   docs/CHARACTER_AND_MASTERY.md).
 */
export function dayLogRewards(
  logsInOrder: readonly DayLog[],
  kept: readonly (Pick<DayLog, "activityGroup"> & LogReward)[] = [],
): Map<string, LogReward> {
  const rewardedPerGroup = new Map<string, number>();
  let characterXpToday = 0;
  for (const log of kept) {
    if (log.rewarded) rewardedPerGroup.set(log.activityGroup, (rewardedPerGroup.get(log.activityGroup) ?? 0) + 1);
    characterXpToday += log.characterXpAwarded;
  }
  const rewards = new Map<string, LogReward>();

  for (const log of logsInOrder) {
    const used = rewardedPerGroup.get(log.activityGroup) ?? 0;
    const rewarded = used < LOGGING.rewardedLogsPerActivityPerDay;
    if (!rewarded) {
      rewards.set(log.id, { rewarded: false, characterXpAwarded: 0, skillXpAwarded: 0 });
      continue;
    }
    rewardedPerGroup.set(log.activityGroup, used + 1);
    const characterXpAwarded = Math.max(
      0,
      Math.min(
        reducedXp(log.characterXp, log.multiplier * (log.characterEffect ?? 1)),
        LOGGING.dailyCharacterXpCap - characterXpToday,
      ),
    );
    characterXpToday += characterXpAwarded;
    rewards.set(log.id, {
      rewarded: true,
      characterXpAwarded,
      skillXpAwarded: reducedXp(log.skillXp, log.multiplier * (log.masteryEffect ?? 1)),
    });
  }
  return rewards;
}

/**
 * Why a rewarded log gave less than its activity's full XP, for the line that says so. Full is
 * with the buffs and debuffs it was paid with, so a debuff is never mistaken for a full pool.
 * Read from what it was actually paid. Its multiplier may have changed since (a training
 * answer, a filled-in day before it) while its XP stayed, so the multiplier only decides
 * when the daily cap could be the reason too. `dayCharacterXp` is what all the day's logs
 * were paid. With `masteryShown` false (a skill that isn't in a slot), mastery XP is left out,
 * so the line never hints at it.
 */
export function rewardLimits(
  log: DayLog & LogReward & { masteryShown: boolean },
  dayCharacterXp: number,
): { reduced: boolean; capReached: boolean } {
  if (!log.rewarded) return { reduced: false, capReached: false };
  const capUsedUp = dayCharacterXp >= LOGGING.dailyCharacterXpCap;
  const { characterEffect = 1, masteryEffect = 1 } = log;
  const characterXp = reducedXp(log.characterXp, log.multiplier * characterEffect);
  const fullCharacterXp = reducedXp(log.characterXp, characterEffect);
  return {
    reduced:
      // Mastery XP has no daily cap, so only a full load pool lowers it.
      (log.masteryShown && log.skillXpAwarded < reducedXp(log.skillXp, masteryEffect)) ||
      (log.characterXpAwarded < fullCharacterXp && (!capUsedUp || characterXp < fullCharacterXp)),
    /** The day's character XP from logs had already run out. */
    capReached: log.characterXpAwarded === 0 && capUsedUp && characterXp > 0,
  };
}

/** A night's sleep comes from the morning check-in, not the activity log. */
export function isLoggableActivity(activityGroup: string): boolean {
  return !(LOGGING.notLoggableGroups as readonly string[]).includes(activityGroup);
}

export type AmountCheck = { ok: true } | { ok: false; reason: "NOT_POSITIVE" | "ABOVE_MAX" };

export function checkLogAmount(amount: number, maxAmountPerLog: number): AmountCheck {
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, reason: "NOT_POSITIVE" };
  if (amount > maxAmountPerLog) return { ok: false, reason: "ABOVE_MAX" };
  return { ok: true };
}

export type CorrectionBlock = "NOT_TODAY" | "DELETED";

/**
 * Why a log can't be edited or deleted, or null if it can. Only logs from the current
 * game day can be corrected, and those of the day that just ended while its late-night
 * window is open. A log behind a completed quest can be edited too: an edit that leaves the
 * quest short undoes it (settleEditedQuests in quests.ts).
 */
export function correctionBlock(
  log: { gameDate: GameDate; deletedAt: Date | null },
  day: Pick<DayState, "gameDate" | "lateNightDate">,
): CorrectionBlock | null {
  if (log.deletedAt) return "DELETED";
  if (log.gameDate !== day.gameDate && log.gameDate !== day.lateNightDate) return "NOT_TODAY";
  return null;
}
