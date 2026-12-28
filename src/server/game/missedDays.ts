// Missed Day Entry eligibility (docs/LOGOUT_RITUAL.md, Missed Day Entry). Pure rules.
//
// The server lists the days a player can fill in, and the player picks one of them; the
// app never sends a date (EX-BACKFILL-003). A day is eligible when it's one of the
// 3 days before today, it has closed (its late-night window is over), it's on or after
// the character's first game date, it wasn't ended with End the day, it hasn't been
// filled in already, and no time zone change passed it over. From R9.2, yesterday isn't
// listed while it can still be finished (finishYesterday.ts), and a finished day never is.

import { MISSED_DAY_ENTRY } from "./config";
import { dayStateAt, shiftGameDate, type DayClock, type GameDate } from "./gameDay";

export function missedDayEntryDates(params: {
  now: Date;
  clock: DayClock;
  /** The character's first game date. */
  createdOn: GameDate;
  /** Days ended with End the day. */
  endedDates: Iterable<GameDate>;
  /** Days already filled in through Missed Day Entry. */
  filledDates: Iterable<GameDate>;
  /** Dates a time zone change skipped. */
  passedOverDates: Iterable<GameDate>;
  /** Services leave these two out until R9.2. The day that can still be finished (`yesterdayToFinish`). */
  toFinish?: GameDate | null;
  /** Days finished the next day. */
  finishedDates?: Iterable<GameDate>;
}): GameDate[] {
  const { gameDate: today, closedThrough } = dayStateAt(params.now, params.clock);
  const createdOn = shiftGameDate(params.createdOn, 0);
  const excluded = new Set([...params.endedDates, ...params.filledDates, ...params.passedOverDates, ...(params.finishedDates ?? [])]);
  if (params.toFinish) excluded.add(params.toFinish);

  const dates: GameDate[] = [];
  for (let back = 1; back <= MISSED_DAY_ENTRY.daysBefore; back++) {
    const date = shiftGameDate(today, -back);
    if (date > closedThrough || date < createdOn || excluded.has(date)) continue;
    dates.push(date);
  }
  return dates; // newest first
}
