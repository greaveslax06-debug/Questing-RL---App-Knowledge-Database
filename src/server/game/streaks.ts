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
// judging and for a log added to an earlier day (`rejudgeDay`).
//
// A day is judged only once it closes, at the end of its late-night window (`judgingRange`
// with `DayState.closedThrough`), and a date skipped by a time zone change is passed over:
// neither marked nor missed.
//
// A weekly streak is judged the same way, one week at a time. Its weeks are named by their
// Monday, and a week closes with its Sunday (`lastClosedPeriodEnd`).

import { settle } from "./attributes";
import { ACTIVE_DAY, FORGED_WEEKLY_STREAK, ILYRAS_GRACE } from "./config";
import { shiftGameDate, weekStartOf, type DayState, type GameDate } from "./gameDay";

/** How long one period of a streak is, in days. */
export type PeriodDays = 1 | 7;

export type StreakState = {
  /** Marked days in the current streak. Grace days don't add to it. */
  count: number;
  /** The longest count reached. Only taking back a log added to an earlier day lowers it. */
  best: number;
  graceHeld: number;
  /** Marks toward the next Grace. */
  graceProgress: number;
};

export const NEW_STREAK: StreakState = { count: 0, best: 0, graceHeld: 0, graceProgress: 0 };

export type DayResult = "MARKED" | "GRACE" | "MISSED";

/** One judged period: a day, or a week named by its Monday. */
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
 * was and aren't in `days`. For a weekly streak, pass Mondays and `periodDays` 7; a date passed
 * over in the middle of a week doesn't change which week it is, so leave `passedOver` out.
 */
export function judgeDays(params: {
  state: StreakState;
  loggedDates: Iterable<GameDate>;
  from: GameDate;
  to: GameDate;
  passedOver?: Iterable<GameDate>;
  periodDays?: PeriodDays;
}): { days: JudgedDay[]; state: StreakState } {
  const { periodDays = 1 } = params;
  const logged = new Set(params.loggedDates);
  const passedOver = new Set(params.passedOver ?? []);
  const days: JudgedDay[] = [];
  let state = params.state;
  // shiftGameDate validates both dates; "YYYY-MM-DD" strings compare in date order.
  for (let date = shiftGameDate(params.from, 0); date <= shiftGameDate(params.to, 0); date = shiftGameDate(date, periodDays)) {
    if (passedOver.has(date)) continue;
    const judged = judgePeriod(state, logged.has(date));
    state = judged.state;
    days.push({ gameDate: date, ...judged });
  }
  return { days, state };
}

/**
 * What a change to a judged day did to the streak. When the day got its first log:
 * - RESTORED: it undid the break, and the streak runs on.
 * - GRACE_RETURNED: a Grace spent on that day is held again.
 * - COUNTED: the day is now marked, with neither of those.
 * When its last log was taken away again, UNMARKED. NONE when its mark didn't change.
 */
export type RejudgeEffect = "RESTORED" | "GRACE_RETURNED" | "COUNTED" | "UNMARKED" | "NONE";

/**
 * Judges a streak again after a log was added to one of its judged days, or changed or deleted
 * there (STREAK_SYSTEM, Filled-In Days). `history` is every judged day so far, oldest first;
 * `through` is the last date judged; `marked` is whether `date` earns its mark now. The walk
 * replays the days before `date` to find the streak as it stood then, and judges `date` and the
 * days after it again: a Grace spent on it is given back (and can cover a later day), and a
 * break it caused is undone, or the other way round. `date` can come before the first judged day.
 *
 * Marking a day never lowers the personal best below `best`. Taking a mark away takes back what it
 * added to the best (EX-BACKFILL-009). `days` holds the results from `date` on, and `before` the
 * streak as it was.
 */
export function rejudgeDay(params: {
  history: readonly { gameDate: GameDate; result: DayResult }[];
  date: GameDate;
  marked: boolean;
  through: GameDate;
  best: number;
  passedOver?: Iterable<GameDate>;
  periodDays?: PeriodDays;
}): { days: JudgedDay[]; before: StreakState; state: StreakState; effect: RejudgeEffect } {
  const { history, date, through, best } = params;
  if (date > through) throw new Error(`${date} isn't judged yet`);
  const passedOver = [...(params.passedOver ?? [])];
  const marks = history.filter((d) => d.result === "MARKED").map((d) => d.gameDate);
  const wasMarked = marks.includes(date);
  const first = history[0]?.gameDate ?? date;

  const walk = (from: GameDate, loggedDates: GameDate[]) => {
    const { days, state } = judgeDays({ state: NEW_STREAK, loggedDates, from, to: through, passedOver, periodDays: params.periodDays });
    const fromDate = days.filter((d) => d.gameDate >= date);
    return { days: fromDate, state, summary: summarizeJudging(fromDate) };
  };
  const before = walk(first, marks);
  const others = marks.filter((d) => d !== date);
  const after = walk(date < first ? date : first, params.marked ? [...others, date] : others);

  let effect: RejudgeEffect = "NONE";
  if (params.marked && !wasMarked) {
    if (before.summary.endedAt !== null && after.summary.endedAt === null) effect = "RESTORED";
    else if (after.summary.graceUsed < before.summary.graceUsed) effect = "GRACE_RETURNED";
    else effect = "COUNTED";
  } else if (wasMarked && !params.marked) {
    effect = "UNMARKED";
  }
  // A best that this history can't account for isn't this day's to take back.
  const bestAfter =
    effect === "UNMARKED" && before.state.best >= best ? after.state.best : Math.max(best, after.state.best);
  return { days: after.days, before: { ...before.state, best }, state: { ...after.state, best: bestAfter }, effect };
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

/**
 * The last date streaks are judged through while the app asks about `askingAbout`
 * (`yesterdayToAskAbout`). That day waits for the answer, so there's no news yet that it broke a
 * streak or used a Grace; the days before it don't wait. With nothing to ask, it's every closed
 * date.
 */
export function judgeThrough(closedThrough: GameDate, askingAbout: GameDate | null): GameDate {
  if (askingAbout === null || askingAbout > closedThrough) return closedThrough;
  return shiftGameDate(askingAbout, -1);
}

/** The day while its question about yesterday waits: yesterday isn't settled yet. */
export const waitingFor = (day: DayState, askAbout: GameDate | null): DayState => ({
  ...day,
  closedThrough: judgeThrough(day.closedThrough, askAbout),
});

/**
 * The last date of the latest period that has fully closed: the latest closed date for a daily
 * streak, the latest closed Sunday for a weekly one.
 */
export function lastClosedPeriodEnd(closedThrough: GameDate, periodDays: PeriodDays): GameDate {
  if (periodDays === 1) return closedThrough;
  const nextDay = shiftGameDate(closedThrough, 1);
  return shiftGameDate(weekStartOf(nextDay), -1);
}

const isIn = (list: readonly string[], value: string) => list.includes(value);

/**
 * Whether an activity is physical: all of Fitness and Sports, camping, gardening and paddling. A
 * player's own activity follows the one it copies, or its skill when it has standard amounts.
 */
export function isPhysical(activity: {
  category: string;
  specialization: string;
  activityGroup: string;
  skillName: string;
  ownActivityId?: string | null;
  likeGroup?: string | null;
}): boolean {
  const { ownActivityId = null, likeGroup = null } = activity;
  return (
    isIn(ACTIVE_DAY.categories, activity.category) ||
    isIn(ACTIVE_DAY.specializations, activity.specialization) ||
    isIn(ACTIVE_DAY.activityGroups, likeGroup ?? activity.activityGroup) ||
    (ownActivityId !== null && likeGroup === null && isIn(ACTIVE_DAY.ownSkills, activity.skillName))
  );
}

export type PhysicalLog = {
  gameDate: GameDate;
  amount: number;
  activityGroup: string;
  /** For an activity that isn't counted in minutes: its smallest version's amount. */
  smallest: number | null;
};

/**
 * The active days: physical logs that add up to at least 5 minutes, or one activity without minutes
 * that adds up to its smallest version, however they're split. Pass only physical logs, with timed
 * amounts in minutes. Minutes and other counts never add up together.
 */
export function activeDates(logs: readonly PhysicalLog[]): GameDate[] {
  const totals = new Map<string, { gameDate: GameDate; total: number; needed: number }>();
  for (const { gameDate, amount, activityGroup, smallest } of logs) {
    const key = `${gameDate} ${smallest === null ? "" : activityGroup}`;
    const total = totals.get(key)?.total ?? 0;
    totals.set(key, { gameDate, total: total + amount, needed: smallest ?? ACTIVE_DAY.minutes });
  }
  return [...new Set([...totals.values()].filter((t) => settle(t.total) >= t.needed).map((t) => t.gameDate))];
}

/** Active days in each week, by its Monday. */
export function activeDaysByWeek(dates: readonly GameDate[]): Map<GameDate, number> {
  const weeks = new Map<GameDate, number>();
  for (const date of new Set(dates)) {
    const week = weekStartOf(date);
    weeks.set(week, (weeks.get(week) ?? 0) + 1);
  }
  return weeks;
}

/** The weeks with enough active days for a mark, by their Monday, oldest first. */
export function forgedWeeks(dates: readonly GameDate[]): GameDate[] {
  return [...activeDaysByWeek(dates)]
    .filter(([, days]) => days >= FORGED_WEEKLY_STREAK.target)
    .map(([week]) => week)
    .sort();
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
