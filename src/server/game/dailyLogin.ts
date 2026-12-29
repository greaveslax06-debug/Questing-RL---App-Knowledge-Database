// The daily login and its streak fire (docs/STREAK_SYSTEM.md, Display). Pure rules. It earns
// nothing and never marks a day: only a log does.

import { STREAK_FIRE, type FireStage } from "./config";
import type { GameDate } from "./gameDay";

/**
 * Whether the login screen comes up now: once per game day, from 3:00 AM on, after the question
 * about yesterday. It starts on a character's second day.
 */
export function isLoginDue(params: {
  today: GameDate;
  /** The last game date it was shown on. */
  shownOn: GameDate | null;
  firstGameDate: GameDate;
  /** Whether it's 3:00 AM or later on the player's date (`isCheckInOpen`). */
  morning: boolean;
  askingAboutYesterday: boolean;
}): boolean {
  const { today, shownOn, firstGameDate, morning, askingAboutYesterday } = params;
  return morning && !askingAboutYesterday && today > firstGameDate && (shownOn === null || shownOn < today);
}

export type StreakFire = {
  /** How big it is: the streak length it grew at. Null while it's unlit. */
  stage: FireStage | null;
  /** Days until it grows. Null when it can't grow, and before the streak's first day is counted. */
  daysToGrow: number | null;
};

/**
 * The fire of the main streak. The first log after a streak ended lights the small flame straight
 * away, though the streak counts that day only once it's judged.
 */
export function streakFire(params: { count: number; loggedSinceJudged: boolean }): StreakFire {
  const { count, loggedSinceJudged } = params;
  if (count === 0) return { stage: loggedSinceJudged ? STREAK_FIRE.stages[0] : null, daysToGrow: null };
  const next = STREAK_FIRE.stages.find((stage) => stage > count);
  return {
    stage: STREAK_FIRE.stages.findLast((stage) => stage <= count) ?? STREAK_FIRE.stages[0],
    daysToGrow: next === undefined ? null : next - count,
  };
}
