// Rewards from activity logs and the rules for correcting them
// (docs/ACTIVITY_CATALOG.md: What a Logged Activity Gives, Log corrections, Sleep).

import { LOGGING } from "./config";
import type { DayState, GameDate } from "./gameDay";

export type DayLog = {
  id: string;
  activityGroup: string;
  /** The catalog row's character_xp */
  characterXp: number;
  /** The catalog row's skill_xp */
  skillXp: number;
  /** Whether the activity's skill was in one of the player's skill slots when logged. */
  skillSlotted: boolean;
};

export type LogReward = {
  rewarded: boolean;
  characterXpAwarded: number;
  skillXpAwarded: number;
};

/**
 * Rewards for one game day's logs, in the order they were made (deleted logs left out).
 * - Only the first 2 logs of each activity (all its versions together) give XP.
 * - Character XP from logs stops at 15 for the day.
 * - Skill XP only goes to skills in a slot.
 * Recalculating the whole day after a correction gives every log its new reward.
 */
export function dayLogRewards(logsInOrder: DayLog[]): Map<string, LogReward> {
  const rewardedPerGroup = new Map<string, number>();
  let characterXpToday = 0;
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
      Math.min(log.characterXp, LOGGING.dailyCharacterXpCap - characterXpToday),
    );
    characterXpToday += characterXpAwarded;
    rewards.set(log.id, {
      rewarded: true,
      characterXpAwarded,
      skillXpAwarded: log.skillSlotted ? log.skillXp : 0,
    });
  }
  return rewards;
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

export type CorrectionBlock = "NOT_TODAY" | "LOCKED" | "DELETED";

/**
 * Why a log can't be edited or deleted, or null if it can. Only logs from the current
 * game day can be corrected, and those of the day that just ended while its late-night
 * window is open. Logs behind a completed quest are locked.
 */
export function correctionBlock(
  log: { gameDate: GameDate; lockedAt: Date | null; deletedAt: Date | null },
  day: Pick<DayState, "gameDate" | "lateNightDate">,
): CorrectionBlock | null {
  if (log.deletedAt) return "DELETED";
  if (log.gameDate !== day.gameDate && log.gameDate !== day.lateNightDate) return "NOT_TODAY";
  if (log.lockedAt) return "LOCKED";
  return null;
}
