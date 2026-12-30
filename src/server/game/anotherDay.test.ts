import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseActivities } from "../catalog/catalog";
import { parseCsv } from "../catalog/csv";
import {
  addedToOlderDay,
  changeableUntil,
  closedYesterday,
  endOfPastDay,
  otherDays,
  pastTimeProblem,
  yesterdayToAskAbout,
} from "./anotherDay";
import { eliteEndsOn, eliteObjective, eliteObjectiveProgress, isEliteTimeUp, nextEliteCardsOn } from "./elite";
import { calendarDateIn, changeTimeZone, dayStateAt, nextGameDate, shiftGameDate, type DayClock } from "./gameDay";
import { logsSincePick, type ProgressLog } from "./quests";
import { NEW_STREAK, judgeDays, judgeThrough, judgingRange, lastClosedPeriodEnd, summarizeJudging } from "./streaks";

// December 7, 2026 is a Monday. New York is UTC-5, so 05:00Z is midnight and 08:00Z is 3:00 AM.
const NY: DayClock = { timeZone: "America/New_York", floorDate: "2026-12-01" };
const at = (utc: string) => new Date(utc);
const [SATURDAY, SUNDAY, MONDAY, TUESDAY] = ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08"];
const TUESDAY_NOON = at("2026-12-08T17:00:00Z");
const WEDNESDAY_MIDNIGHT = at("2026-12-09T05:00:00Z");

const base = { now: TUESDAY_NOON, clock: NY, createdOn: "2026-12-01", passedOverDates: [] as string[] };

// 11:30 PM Monday in Pago Pago is 12:30 AM Wednesday on Kiritimati, so Tuesday is skipped.
const FAR_EAST_MOVE = at("2026-12-08T10:30:00Z");
const farEast = changeTimeZone(FAR_EAST_MOVE, { timeZone: "Pacific/Pago_Pago", floorDate: null }, "Pacific/Kiritimati");
const movedEast = { ...base, now: FAR_EAST_MOVE, clock: farEast.clock, passedOverDates: farEast.passedOver };

describe("the days that can be logged to", () => {
  it("TC-DAY-001, 005: are the 3 days before today, newest first", () => {
    expect(otherDays(base)).toEqual([MONDAY, SUNDAY, SATURDAY]);
    expect(otherDays(base)).not.toContain("2026-12-04"); // 4 days ago
  });

  it("TC-DAY-003: change at midnight, and hold the day that just ended until then too", () => {
    expect(otherDays({ ...base, now: at("2026-12-09T04:59:00Z") })).toEqual([MONDAY, SUNDAY, SATURDAY]);
    expect(otherDays({ ...base, now: WEDNESDAY_MIDNIGHT })).toEqual([TUESDAY, MONDAY, SUNDAY]);
  });

  it("TC-DAY-005: never start before the character was created", () => {
    expect(otherDays({ ...base, createdOn: SUNDAY })).toEqual([MONDAY, SUNDAY]);
    expect(otherDays({ ...base, createdOn: TUESDAY })).toEqual([]);
  });

  it("leave out a date a time zone change skipped", () => {
    expect(farEast.passedOver).toEqual([TUESDAY]);
    expect(otherDays(movedEast)).toEqual([MONDAY, SUNDAY]);
  });
});

describe("yesterday, once it has closed", () => {
  const yesterdayAt = (now: string, overrides: Partial<typeof base> = {}) => closedYesterday({ ...base, now: at(now), ...overrides });

  it("is there from 3:00 AM until midnight", () => {
    expect(yesterdayAt("2026-12-08T07:59:00Z")).toBeNull(); // 2:59 AM: Monday is still open
    expect(yesterdayAt("2026-12-08T08:00:00Z")).toBe(MONDAY);
    expect(yesterdayAt("2026-12-09T04:59:00Z")).toBe(MONDAY); // 11:59 PM
    expect(yesterdayAt("2026-12-09T05:00:00Z")).toBeNull();
  });

  it("isn't there for a character created today, and is the first day for one created yesterday", () => {
    expect(closedYesterday({ ...base, createdOn: TUESDAY })).toBeNull();
    expect(closedYesterday({ ...base, createdOn: MONDAY })).toBe(MONDAY);
  });

  it("is the last date the player had when a time zone change skips one", () => {
    expect(closedYesterday(movedEast)).toBe(MONDAY);
    expect(closedYesterday({ ...movedEast, createdOn: "2026-12-09" })).toBeNull();
    // On Thursday it's Wednesday.
    expect(closedYesterday({ ...movedEast, now: at("2026-12-10T00:00:00Z") })).toBe("2026-12-09");
  });

  it("stays the same day while a move west holds the player on their date", () => {
    // Moved at 12:30 AM on Tuesday, to where it's still Monday evening: Tuesday goes on for a day and more.
    const held = changeTimeZone(at("2026-12-08T05:30:00Z"), NY, "Pacific/Honolulu").clock;
    expect(yesterdayAt("2026-12-08T05:30:00Z", { clock: held })).toBe(MONDAY);
    expect(yesterdayAt("2026-12-09T09:59:00Z", { clock: held })).toBe(MONDAY);
    expect(yesterdayAt("2026-12-09T10:00:00Z", { clock: held })).toBeNull();
  });

  it("is over early when a move east starts the next day", () => {
    // 9:30 PM Tuesday in New York is 2:30 AM Wednesday in London.
    const { clock } = changeTimeZone(at("2026-12-09T02:30:00Z"), NY, "Europe/London");
    expect(yesterdayAt("2026-12-09T02:30:00Z", { clock })).toBeNull();
    expect(yesterdayAt("2026-12-09T03:00:00Z", { clock })).toBe(TUESDAY);
  });
});

describe("the question about yesterday", () => {
  const nothing = { hasLogs: false, ended: false, answered: false };

  it("TC-DAY-004: is asked only when nothing was logged, and once", () => {
    expect(yesterdayToAskAbout(MONDAY, nothing)).toBe(MONDAY);
    expect(yesterdayToAskAbout(MONDAY, { ...nothing, hasLogs: true })).toBeNull();
    expect(yesterdayToAskAbout(MONDAY, { ...nothing, answered: true })).toBeNull();
  });

  it("isn't asked about a day the player ended themself, or while there's no yesterday", () => {
    expect(yesterdayToAskAbout(MONDAY, { ...nothing, ended: true })).toBeNull();
    expect(yesterdayToAskAbout(null, nothing)).toBeNull();
  });
});

describe("the time a log for an earlier day starts at", () => {
  const start = (picks: { pickedAt: Date; pickedOn: string }[], overrides = {}) =>
    endOfPastDay({ gameDate: MONDAY, now: TUESDAY_NOON, clock: NY, picks, ...overrides });

  it("is the last moment of that day, on its own date", () => {
    expect(start([])).toEqual(at("2026-12-08T04:59:59.999Z"));
    expect(calendarDateIn(start([]), NY.timeZone)).toBe(MONDAY);
    expect(start([], { gameDate: SATURDAY })).toEqual(at("2026-12-06T04:59:59.999Z"));
  });

  it("TC-DAY-002, EX-BACKFILL-010: is after every quest picked that day, and before any picked later", () => {
    const monday = { pickedAt: at("2026-12-07T23:00:00Z"), pickedOn: MONDAY }; // 6:00 PM
    const tuesday = { pickedAt: at("2026-12-08T13:00:00Z"), pickedOn: TUESDAY }; // 8:00 AM
    const doneAt = start([monday, tuesday]);
    expect(doneAt).toEqual(start([]));
    const counts = (quest: typeof monday, time: Date, gameDate = MONDAY) =>
      logsSincePick([{ id: "added", doneAt: time, gameDate, missedDayEntry: false } as ProgressLog], quest).length === 1;
    expect(counts(monday, doneAt)).toBe(true);
    expect(counts(tuesday, doneAt)).toBe(false);
    expect(counts(monday, at("2026-12-07T13:00:00Z"))).toBe(false); // set to 8:00 AM
    // The day before the pick never counts.
    expect(counts(monday, start([monday], { gameDate: SUNDAY }), SUNDAY)).toBe(false);
  });

  it("still follows that day's picks after a move east", () => {
    // Picked at 6:00 PM Monday in New York. Monday had already ended in Tokyo by then.
    const pick = { pickedAt: at("2026-12-07T23:00:00Z"), pickedOn: MONDAY };
    const { clock } = changeTimeZone(at("2026-12-08T01:00:00Z"), NY, "Asia/Tokyo");
    expect(start([pick], { now: at("2026-12-08T03:00:00Z"), clock })).toEqual(new Date(pick.pickedAt.getTime() + 1));
  });

  it("is never later than now after a move west", () => {
    // 12:30 AM on Tuesday in New York: Monday goes on for hours yet in Honolulu.
    const now = at("2026-12-08T05:30:00Z");
    const { clock } = changeTimeZone(now, NY, "Pacific/Honolulu");
    expect(start([], { now, clock })).toEqual(now);
  });
});

describe("a time the player picks on an earlier day", () => {
  const problem = (doneAt: string, now = TUESDAY_NOON) =>
    pastTimeProblem({ doneAt: at(doneAt), gameDate: MONDAY, now, clock: NY });

  it("TC-DAY-002: can be any time that day", () => {
    expect(problem("2026-12-07T05:00:00Z")).toBeNull(); // midnight as Monday starts
    expect(problem("2026-12-07T13:00:00Z")).toBeNull(); // 8:00 AM
    expect(problem("2026-12-08T04:59:59Z")).toBeNull(); // 11:59 PM
  });

  it("TC-DAY-005, EX-BACKFILL-003: can't be on any other day", () => {
    expect(problem("2026-12-07T04:59:59Z")).toBe("OTHER_DAY"); // Sunday
    expect(problem("2026-12-08T05:00:00Z")).toBe("OTHER_DAY"); // today, even in what was the late-night window
    expect(problem("2026-12-08T18:00:00Z")).toBe("OTHER_DAY"); // later today
  });

  it("TC-DAY-005: can't be in the future, after a move west puts that day's end ahead", () => {
    const now = at("2026-12-08T09:00:00Z"); // 11:00 PM Monday in Honolulu
    const clock = changeTimeZone(now, NY, "Pacific/Honolulu").clock;
    const check = (doneAt: string) => pastTimeProblem({ doneAt: at(doneAt), gameDate: MONDAY, now, clock });
    expect(check("2026-12-08T08:59:00Z")).toBeNull();
    expect(check("2026-12-08T09:30:00Z")).toBe("IN_FUTURE");
  });
});

describe("which late logs buffs and debuffs work for", () => {
  const older = (gameDate: string, loggedAt: string, passedOver: string[] = []) =>
    addedToOlderDay({ gameDate, loggedAt: at(loggedAt) }, NY.timeZone, passedOver);

  it("is yesterday's, but not an older day's", () => {
    expect(older(TUESDAY, "2026-12-08T17:00:00Z")).toBe(false);
    expect(older(MONDAY, "2026-12-08T17:00:00Z")).toBe(false);
    expect(older(MONDAY, "2026-12-08T05:30:00Z")).toBe(false); // in the late-night window
    expect(older(SUNDAY, "2026-12-08T17:00:00Z")).toBe(true);
    expect(older(SATURDAY, "2026-12-08T17:00:00Z")).toBe(true);
  });

  it("takes the last date the player had as yesterday", () => {
    expect(older(SUNDAY, "2026-12-08T17:00:00Z", [MONDAY])).toBe(false);
    expect(older(SATURDAY, "2026-12-08T17:00:00Z", [MONDAY])).toBe(true);
  });

  it("finds the day after, which a buff or debuff can reach", () => {
    expect(nextGameDate(SUNDAY, [])).toBe(MONDAY);
    expect(nextGameDate(SUNDAY, [MONDAY])).toBe(TUESDAY);
  });
});

describe("the Elite quest that waits", () => {
  const THREE = at("2026-12-08T08:00:00Z");
  const timeUp = (endsOn: string, now: Date) => isEliteTimeUp(endsOn, now, NY, closedYesterday({ ...base, now }));

  it("EX-BACKFILL-007: waits until midnight after its last day, whatever the player does", () => {
    for (const now of [at("2026-12-08T07:59:00Z"), THREE, TUESDAY_NOON, at("2026-12-09T04:59:00Z")]) {
      expect(timeUp(MONDAY, now)).toBe(false);
    }
    expect(timeUp(MONDAY, WEDNESDAY_MIDNIGHT)).toBe(true);
  });

  it("TC-DAY-002: never holds an older quest open, or ends one that's still running", () => {
    expect(timeUp(SUNDAY, TUESDAY_NOON)).toBe(true);
    expect(timeUp(TUESDAY, TUESDAY_NOON)).toBe(false);
  });

  it("waits when its last date was the one a time zone change skipped", () => {
    const yesterday = closedYesterday(movedEast);
    for (const endsOn of [MONDAY, TUESDAY]) {
      expect(isEliteTimeUp(endsOn, FAR_EAST_MOVE, farEast.clock)).toBe(true);
      expect(isEliteTimeUp(endsOn, FAR_EAST_MOVE, farEast.clock, yesterday)).toBe(false);
    }
    expect(isEliteTimeUp(SUNDAY, FAR_EAST_MOVE, farEast.clock, yesterday)).toBe(true);
  });

  it("any of the 3 days can complete it, but not today, and the slot waits from the activity's day", () => {
    const csv = readFileSync(join(process.cwd(), "prisma", "data", "activities.csv"), "utf8");
    const row = parseActivities(parseCsv(csv)).find((a) => a.code === "FIT_GYM_L")!;
    const gym = { ...row, skillId: row.skillName };
    const pickedOn = "2026-11-30";
    const endsOn = eliteEndsOn(pickedOn);
    expect(endsOn).toBe(MONDAY);
    const log = (gameDate: string, doneAt: Date): ProgressLog => ({ id: gameDate, doneAt, gameDate, missedDayEntry: false, amount: 30, activity: gym });
    const progress = (logs: ProgressLog[]) =>
      eliteObjectiveProgress({ objective: eliteObjective(gym), pickedAt: at("2026-11-30T15:00:00Z"), pickedOn, endsOn, logs });
    const { needed } = progress([]);
    // One session short, then one for today, then one added to an earlier day.
    const earlier = Array.from({ length: needed - 1 }, (_, i) => {
      const date = shiftGameDate("2026-12-01", i);
      return log(date, at(`${date}T17:00:00Z`));
    });
    const today = log(TUESDAY, at("2026-12-08T14:00:00Z"));
    expect(progress([...earlier, today])).toMatchObject({ progress: needed - 1, complete: false });
    for (const gameDate of [MONDAY, SUNDAY, SATURDAY]) {
      const added = log(gameDate, endOfPastDay({ gameDate, now: TUESDAY_NOON, clock: NY, picks: [] }));
      expect(progress([...earlier, today, added])).toMatchObject({ progress: needed, complete: true });
    }
    expect(nextEliteCardsOn({ outcome: "COMPLETED", endedOn: MONDAY })).toBe("2026-12-10"); // Thursday
  });
});

describe("the streak news that waits", () => {
  // Logged on Friday and Saturday, then on neither Sunday nor Monday. No Grace held.
  const logged = ["2026-12-04", SATURDAY];
  const judge = (asking: string | null, loggedDates = logged, lastJudged = SATURDAY) => {
    const range = judgingRange({
      lastJudged,
      firstLogged: null,
      closedThrough: judgeThrough(dayStateAt(TUESDAY_NOON, NY).closedThrough, asking),
    });
    return range && { range, ...summarizeJudging(judgeDays({ state: { ...NEW_STREAK, count: 2, best: 2 }, loggedDates, ...range }).days) };
  };

  it("TC-DAY-004: doesn't judge yesterday until the question is answered", () => {
    // Sunday is already judged, with the streak at 2. Monday had no log.
    expect(judge(MONDAY, logged, SUNDAY)).toBeNull();
    // Not now: Monday broke the streak.
    expect(judge(null, logged, SUNDAY)).toMatchObject({ endedAt: 2 });
    // Something was added: Monday counts, and there's no bad news.
    expect(judge(null, [...logged, MONDAY], SUNDAY)).toMatchObject({ endedAt: null, graceUsed: 0 });
  });

  it("still judges the days before yesterday", () => {
    expect(judge(MONDAY)).toMatchObject({ range: { from: SUNDAY, to: SUNDAY }, endedAt: 2 });
    expect(judge(null)).toMatchObject({ range: { from: SUNDAY, to: MONDAY } });
  });

  it("holds a week back while its Sunday is being asked about", () => {
    // Monday noon: Sunday the 6th has closed, but the question about it is waiting.
    const { closedThrough } = dayStateAt(at("2026-12-07T17:00:00Z"), NY);
    expect(lastClosedPeriodEnd(judgeThrough(closedThrough, SUNDAY), 7)).toBe("2026-11-29");
    expect(lastClosedPeriodEnd(judgeThrough(closedThrough, null), 7)).toBe(SUNDAY);
  });

  it("waits for the last date the player had when one was skipped", () => {
    const { closedThrough } = dayStateAt(FAR_EAST_MOVE, farEast.clock);
    expect(closedThrough).toBe(TUESDAY);
    expect(judgeThrough(closedThrough, MONDAY)).toBe(SUNDAY);
  });
});

describe("how long a late log can be changed", () => {
  it("TC-DAY-003: 2 hours from when it was saved, past midnight too", () => {
    expect(changeableUntil(at("2026-12-09T04:30:00Z"))).toEqual(at("2026-12-09T06:30:00Z"));
  });
});
