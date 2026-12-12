// Streaks and Ilyra's Grace (docs/STREAK_SYSTEM.md). Pure rules: no database, no clock.
//
// A day is judged once it has ended. A day with at least one log is MARKED: the count
// and the progress toward the next Grace go up by 1. A day without one uses a Grace if
// one is held (GRACE: the streak is paused, nothing counts and nothing resets) or ends
// the streak (MISSED: the count and progress go back to 0, the personal best stays).
// Using a Grace lowers the requirement for the next one, so progress already made can
// earn one straight away, and progress beyond a requirement carries over.
//
// The same walk rebuilds a streak from the start of its history, for R2.4's first
// judging and for Missed Day Entry (`rejudgeFilledDay`).
//
// A day is judged only once it closes, at the end of its late-night window (`judgingRange`
// with `DayState.closedThrough`), and a date skipped by a time zone change is passed over:
// neither marked nor missed.

import { ILYRAS_GRACE } from "./config";
import { shiftGameDate, type GameDate } from "./gameDay";

export type StreakState = {
  /** Marked days in the current streak. Grace days don't add to it. */
  count: number;
  /** The longest count reached. Never goes down. */
  best: number;
  graceHeld: number;
  /** Marks toward the next Grace. */
  graceProgress: number;
};

export const NEW_STREAK: StreakState = { count: 0, best: 0, graceHeld: 0, graceProgress: 0 };

export type DayResult = "MARKED" | "GRACE" | "MISSED";

export type JudgedDay = {
  gameDate: GameDate;
  result: DayResult;
  /** Graces earned while judging this day (a used Grace can be re-earned at once). */
  graceEarned: number;
  /** The count a streak ended at, when a MISSED day broke one; otherwise null. */
  endedAt: number | null;
  /** The streak after this day. */
  state: StreakState;
};

/**
 * Marks needed for the next Grace while holding `graceHeld`: 3, 6, 12, 21, 33, 48,
 * then 3 more per step than the step before (66, 87, 111…).
 */
export function graceRequirement(graceHeld: number): number {
  if (!Number.isInteger(graceHeld) || graceHeld < 0) throw new Error(`Invalid Grace held: ${graceHeld}`);
  const { firstRequirement, stepIncrease } = ILYRAS_GRACE;
  // Step h adds stepIncrease × h, so the total added after h steps is stepIncrease × h(h+1)/2.
  return firstRequirement + (stepIncrease * graceHeld * (graceHeld + 1)) / 2;
}

/** Earns every Grace the progress already pays for, carrying the rest over. */
function earnGrace(state: StreakState): { state: StreakState; earned: number } {
  let { graceHeld, graceProgress } = state;
  let earned = 0;
  while (graceProgress >= graceRequirement(graceHeld)) {
    graceProgress -= graceRequirement(graceHeld);
    graceHeld += 1;
    earned += 1;
  }
  return { state: { ...state, graceHeld, graceProgress }, earned };
}

/** Judges one ended period: `met` is whether it earned a mark. */
export function judgePeriod(
  state: StreakState,
  met: boolean,
): { result: DayResult; graceEarned: number; endedAt: number | null; state: StreakState } {
  if (met) {
    const count = state.count + 1;
    const marked = { ...state, count, best: Math.max(state.best, count), graceProgress: state.graceProgress + 1 };
    const { state: next, earned } = earnGrace(marked);
    return { result: "MARKED", graceEarned: earned, endedAt: null, state: next };
  }
  if (state.graceHeld > 0) {
    const { state: next, earned } = earnGrace({ ...state, graceHeld: state.graceHeld - 1 });
    return { result: "GRACE", graceEarned: earned, endedAt: null, state: next };
  }
  return {
    result: "MISSED",
    graceEarned: 0,
    endedAt: state.count > 0 ? state.count : null,
    state: { count: 0, best: state.best, graceHeld: 0, graceProgress: 0 },
  };
}

/**
 * Judges every game date from `from` to `to` (both included, in order) for the main
 * streak: a date is marked when it's in `loggedDates`. Pass NEW_STREAK and the first
 * logged date as `from` to rebuild a streak from the start. Nothing is judged when
 * `from` is after `to`. Dates in `passedOver` are skipped: they leave the streak as it
 * was and aren't in `days`.
 */
export function judgeDays(params: {
  state: StreakState;
  loggedDates: Iterable<GameDate>;
  from: GameDate;
  to: GameDate;
  passedOver?: Iterable<GameDate>;
}): { days: JudgedDay[]; state: StreakState } {
  const logged = new Set(params.loggedDates);
  const passedOver = new Set(params.passedOver ?? []);
  const days: JudgedDay[] = [];
  let state = params.state;
  // shiftGameDate validates both dates; "YYYY-MM-DD" strings compare in date order.
  for (let date = shiftGameDate(params.from, 0); date <= shiftGameDate(params.to, 0); date = shiftGameDate(date, 1)) {
    if (passedOver.has(date)) continue;
    const judged = judgePeriod(state, logged.has(date));
    state = judged.state;
    days.push({ gameDate: date, ...judged });
  }
  return { days, state };
}

/**
 * What filling in a day did to the streak:
 * - RESTORED: it undid the break, and the streak runs on.
 * - GRACE_RETURNED: a Grace spent on that day is held again.
 * - COUNTED: the day is now marked, with neither of those.
 * - ALREADY_MARKED: the day already had a log, so nothing changed.
 */
export type FilledDayEffect = "RESTORED" | "GRACE_RETURNED" | "COUNTED" | "ALREADY_MARKED";

/**
 * Judges a streak again after one of its judged days is filled in (STREAK_SYSTEM,
 * Filled-In Days). `history` is every judged day so far, oldest first; `through` is the
 * last date judged. The walk replays the days before `filled` to find the streak as it
 * stood then, marks `filled`, and judges the days after it again: a Grace spent on it is
 * given back (and can cover a later day), and a break it caused is undone. The filled day
 * can come before the first judged one. The personal best never goes below `best`.
 * `days` holds the results from `filled` on.
 */
export function rejudgeFilledDay(params: {
  history: readonly { gameDate: GameDate; result: DayResult }[];
  filled: GameDate;
  through: GameDate;
  best: number;
  passedOver?: Iterable<GameDate>;
}): { days: JudgedDay[]; state: StreakState; effect: FilledDayEffect } {
  const { history, filled, through } = params;
  if (filled > through) throw new Error(`${filled} isn't judged yet`);
  const passedOver = [...(params.passedOver ?? [])];
  const marked = history.filter((d) => d.result === "MARKED").map((d) => d.gameDate);
  const first = history[0]?.gameDate ?? filled;

  const walk = (from: GameDate, loggedDates: GameDate[]) => {
    const { days, state } = judgeDays({ state: NEW_STREAK, loggedDates, from, to: through, passedOver });
    const fromFilled = days.filter((d) => d.gameDate >= filled);
    return { days: fromFilled, state, summary: summarizeJudging(fromFilled) };
  };
  const before = walk(first, marked);
  const after = walk(filled < first ? filled : first, [...marked, filled]);

  let effect: FilledDayEffect = "COUNTED";
  if (marked.includes(filled)) effect = "ALREADY_MARKED";
  else if (before.summary.endedAt !== null && after.summary.endedAt === null) effect = "RESTORED";
  else if (after.summary.graceUsed < before.summary.graceUsed) effect = "GRACE_RETURNED";
  return { days: after.days, state: { ...after.state, best: Math.max(params.best, after.state.best) }, effect };
}

/**
 * The days ready to judge: from the day after the last one judged (or from the first
 * logged date, for a streak with no record) up to the latest closed date. Null when
 * there's nothing to judge, so a day still in its late-night window waits.
 */
export function judgingRange(params: {
  lastJudged: GameDate | null;
  firstLogged: GameDate | null;
  closedThrough: GameDate;
}): { from: GameDate; to: GameDate } | null {
  const from = params.lastJudged !== null ? shiftGameDate(params.lastJudged, 1) : params.firstLogged;
  const to = shiftGameDate(params.closedThrough, 0);
  if (from === null || shiftGameDate(from, 0) > to) return null;
  return { from, to };
}

/** What a run of judged days adds up to, for one moment that sums them up (R2.4). */
export type JudgingSummary = {
  graceEarned: number;
  graceUsed: number;
  /** The count the streak ended at, when one of the days broke it; otherwise null. */
  endedAt: number | null;
};

export function summarizeJudging(days: readonly JudgedDay[]): JudgingSummary {
  return {
    graceEarned: days.reduce((sum, d) => sum + d.graceEarned, 0),
    graceUsed: days.filter((d) => d.result === "GRACE").length,
    // Once broken, later missed days have no streak to end, so the first break is the one.
    endedAt: days.find((d) => d.endedAt !== null)?.endedAt ?? null,
  };
}

/**
 * Fills "{count}" in a streak message. A count of 1 takes the singular of the word after
 * it ("1 day", "1 night"), so "ended at {count} days" never reads "1 days".
 */
export function streakMessage(template: string, count: number): string {
  return template
    .replace(/\{count\} (\p{L}+)s\b/gu, (_match, word: string) => (count === 1 ? `1 ${word}` : `${count} ${word}s`))
    .replaceAll("{count}", String(count));
}
