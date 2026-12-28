import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseActivities } from "../catalog/catalog";
import { parseCsv } from "../catalog/csv";
import { eliteEndsOn, eliteObjective, eliteObjectiveProgress, isEliteTimeUp, nextEliteCardsOn } from "./elite";
import { addedTimeProblem, endOfYesterday, yesterdayToAskAbout, yesterdayToFinish } from "./finishYesterday";
import { calendarDateIn, changeTimeZone, dayStateAt, shiftGameDate, type DayClock } from "./gameDay";
import { missedDayEntryDates } from "./missedDays";
import { logsSincePick, type ProgressLog } from "./quests";
import { NEW_STREAK, judgeDays, judgeThrough, judgingRange, lastClosedPeriodEnd, summarizeJudging } from "./streaks";

// December 7, 2026 is a Monday. New York is UTC-5, so 05:00Z is midnight and 08:00Z is 3:00 AM.
const NY: DayClock = { timeZone: "America/New_York", floorDate: "2026-12-01" };
const at = (utc: string) => new Date(utc);
const TUESDAY_NOON = at("2026-12-08T17:00:00Z");
const WEDNESDAY_MIDNIGHT = at("2026-12-09T05:00:00Z");

const base = {
  now: TUESDAY_NOON,
  clock: NY,
  createdOn: "2026-12-01",
  endedDates: [] as string[],
  finishedDates: [] as string[],
  filledDates: [] as string[],
  passedOverDates: [] as string[],
};
const dayAt = (now: string, overrides: Partial<typeof base> = {}) =>
  yesterdayToFinish({ ...base, now: at(now), ...overrides })?.gameDate ?? null;

// 11:30 PM Monday in Pago Pago is 12:30 AM Wednesday on Kiritimati, so Tuesday is skipped.
const FAR_EAST_MOVE = at("2026-12-08T10:30:00Z");
const farEast = changeTimeZone(FAR_EAST_MOVE, { timeZone: "Pacific/Pago_Pago", floorDate: null }, "Pacific/Kiritimati");

describe("which day can be finished, and until when", () => {
  it("TC-FINISH-001, 002: is yesterday from 3:00 AM until midnight", () => {
    expect(dayAt("2026-12-08T07:59:00Z")).toBeNull(); // 2:59 AM: Monday is still open
    expect(dayAt("2026-12-08T08:00:00Z")).toBe("2026-12-07");
    expect(dayAt("2026-12-09T04:59:00Z")).toBe("2026-12-07"); // 11:59 PM
    expect(dayAt("2026-12-09T05:00:00Z")).toBeNull();
    expect(yesterdayToFinish(base)).toEqual({ gameDate: "2026-12-07", until: WEDNESDAY_MIDNIGHT });
  });

  it("EX-BACKFILL-002: only ever the day right before", () => {
    // Neither Monday nor Tuesday was ended: on Wednesday, only Tuesday can be finished.
    expect(dayAt("2026-12-09T17:00:00Z")).toBe("2026-12-08");
  });

  it("isn't a day the player ended, filled in or already finished", () => {
    expect(yesterdayToFinish({ ...base, endedDates: ["2026-12-07"] })).toBeNull();
    expect(yesterdayToFinish({ ...base, filledDates: ["2026-12-07"] })).toBeNull();
    expect(yesterdayToFinish({ ...base, finishedDates: ["2026-12-07"] })).toBeNull(); // EX-BACKFILL-001
    // Other days' records don't matter.
    expect(yesterdayToFinish({ ...base, endedDates: ["2026-12-06", "2026-12-08"] })?.gameDate).toBe("2026-12-07");
  });

  it("isn't there for a character created today, and is the first day for one created yesterday", () => {
    expect(yesterdayToFinish({ ...base, createdOn: "2026-12-08" })).toBeNull();
    expect(yesterdayToFinish({ ...base, createdOn: "2026-12-07" })?.gameDate).toBe("2026-12-07");
  });

  it("is the last date the player had when a time zone change skips one", () => {
    expect(farEast.passedOver).toEqual(["2026-12-08"]);
    const moved = { ...base, clock: farEast.clock, passedOverDates: farEast.passedOver };
    expect(yesterdayToFinish({ ...moved, now: FAR_EAST_MOVE })).toEqual({
      gameDate: "2026-12-07",
      until: at("2026-12-09T10:00:00Z"), // midnight at the end of Wednesday on Kiritimati
    });
    // Created on Monday, it's still theirs. Created after the move, there's nothing before it.
    expect(yesterdayToFinish({ ...moved, now: FAR_EAST_MOVE, createdOn: "2026-12-07" })?.gameDate).toBe("2026-12-07");
    expect(yesterdayToFinish({ ...moved, now: FAR_EAST_MOVE, createdOn: "2026-12-09" })).toBeNull();
    // On Thursday it's Wednesday.
    expect(yesterdayToFinish({ ...moved, now: at("2026-12-10T00:00:00Z") })?.gameDate).toBe("2026-12-09");
  });

  it("stays the same day while a move west holds the player on their date", () => {
    // Noon on Tuesday in New York is 7:00 AM in Honolulu, where midnight comes 5 hours later.
    const { clock } = changeTimeZone(TUESDAY_NOON, NY, "Pacific/Honolulu");
    expect(yesterdayToFinish({ ...base, clock })).toEqual({ gameDate: "2026-12-07", until: at("2026-12-09T10:00:00Z") });
    // Moved at 12:30 AM on Tuesday, to where it's still Monday evening: Tuesday goes on for a day and more.
    const early = at("2026-12-08T05:30:00Z");
    const held = changeTimeZone(early, NY, "Pacific/Honolulu").clock;
    expect(dayAt("2026-12-08T05:30:00Z", { clock: held })).toBe("2026-12-07");
    expect(dayAt("2026-12-09T09:59:00Z", { clock: held })).toBe("2026-12-07");
    expect(dayAt("2026-12-09T10:00:00Z", { clock: held })).toBeNull();
  });

  it("is over early when a move east starts the next day", () => {
    // 9:30 PM Tuesday in New York is 2:30 AM Wednesday in London.
    const now = at("2026-12-09T02:30:00Z");
    expect(yesterdayToFinish({ ...base, now })?.gameDate).toBe("2026-12-07");
    const { clock } = changeTimeZone(now, NY, "Europe/London");
    expect(yesterdayToFinish({ ...base, now, clock })).toBeNull();
    expect(dayAt("2026-12-09T03:00:00Z", { clock })).toBe("2026-12-08");
  });

  it("ends at midnight by the clock on the day daylight saving time starts", () => {
    // Clocks go forward on Sunday, March 14, 2027, so midnight at its end is 04:00Z.
    expect(yesterdayToFinish({ ...base, now: at("2027-03-14T16:00:00Z") })).toEqual({
      gameDate: "2027-03-13",
      until: at("2027-03-15T04:00:00Z"),
    });
  });
});

describe("the question about yesterday", () => {
  it("TC-FINISH-002: is put away by Skip, which leaves the day open to finish", () => {
    const toFinish = yesterdayToFinish(base);
    expect(yesterdayToAskAbout(toFinish, [])).toBe("2026-12-07");
    expect(yesterdayToAskAbout(toFinish, ["2026-12-07"])).toBeNull();
    expect(toFinish).not.toBeNull();
    // Skipping one day's question doesn't skip the next one's.
    expect(yesterdayToAskAbout(toFinish, ["2026-12-06"])).toBe("2026-12-07");
  });

  it("isn't asked when there's nothing to finish", () => {
    expect(yesterdayToAskAbout(null, [])).toBeNull();
  });
});

describe("the time an added activity starts at", () => {
  const start = (picks: { pickedAt: Date; pickedOn: string }[], overrides = {}) =>
    endOfYesterday({ yesterday: "2026-12-07", now: TUESDAY_NOON, clock: NY, picks, ...overrides });

  it("is the last moment of yesterday, on yesterday's date", () => {
    expect(start([])).toEqual(at("2026-12-08T04:59:59.999Z"));
    expect(calendarDateIn(start([]), NY.timeZone)).toBe("2026-12-07");
  });

  it("TC-FINISH-004, EX-BACKFILL-008: is after every quest picked yesterday, and before any picked today", () => {
    const monday = { pickedAt: at("2026-12-08T02:00:00Z"), pickedOn: "2026-12-07" }; // 9:00 PM
    const tuesday = { pickedAt: at("2026-12-08T13:00:00Z"), pickedOn: "2026-12-08" }; // 8:00 AM
    const doneAt = start([monday, tuesday]);
    expect(doneAt).toEqual(start([]));
    const counts = (quest: typeof monday, time: Date) =>
      logsSincePick([{ id: "added", doneAt: time, gameDate: "2026-12-07", missedDayEntry: false } as ProgressLog], quest).length === 1;
    expect(counts(monday, doneAt)).toBe(true);
    expect(counts(tuesday, doneAt)).toBe(false);
    expect(counts(monday, at("2026-12-07T13:00:00Z"))).toBe(false); // set to 8:00 AM
  });

  it("still follows yesterday's picks after a move east", () => {
    // Picked at 6:00 PM Monday in New York. Monday had already ended in Tokyo by then.
    const pick = { pickedAt: at("2026-12-07T23:00:00Z"), pickedOn: "2026-12-07" };
    const { clock } = changeTimeZone(at("2026-12-08T01:00:00Z"), NY, "Asia/Tokyo");
    const now = at("2026-12-08T03:00:00Z");
    expect(yesterdayToFinish({ ...base, now, clock })?.gameDate).toBe("2026-12-07");
    expect(start([pick], { now, clock })).toEqual(new Date(pick.pickedAt.getTime() + 1));
  });

  it("is never later than now after a move west", () => {
    // 12:30 AM on Tuesday in New York: Monday goes on for hours yet in Honolulu.
    const now = at("2026-12-08T05:30:00Z");
    const { clock } = changeTimeZone(now, NY, "Pacific/Honolulu");
    expect(start([], { now, clock })).toEqual(now);
  });
});

describe("the Elite quest that waits", () => {
  const MONDAY = "2026-12-07";
  const THREE = at("2026-12-08T08:00:00Z");
  const toFinish = (now: Date, overrides: Partial<typeof base> = {}) => yesterdayToFinish({ ...base, now, ...overrides })?.gameDate ?? null;

  it("TC-FINISH-005: waits from 3:00 AM until midnight when its last day wasn't ended", () => {
    for (const now of [THREE, TUESDAY_NOON, at("2026-12-09T04:59:00Z")]) {
      expect(isEliteTimeUp(MONDAY, now, NY, toFinish(now))).toBe(false);
    }
    expect(isEliteTimeUp(MONDAY, WEDNESDAY_MIDNIGHT, NY, toFinish(WEDNESDAY_MIDNIGHT))).toBe(true);
  });

  it("TC-FINISH-005: ends at 3:00 AM when the player ended that day", () => {
    const ended = { endedDates: [MONDAY] };
    const before = at("2026-12-08T07:59:00Z");
    expect(isEliteTimeUp(MONDAY, before, NY, toFinish(before, ended))).toBe(false);
    expect(isEliteTimeUp(MONDAY, THREE, NY, toFinish(THREE, ended))).toBe(true);
  });

  it("EX-BACKFILL-007: ends once yesterday is finished, and Skip changes nothing", () => {
    expect(isEliteTimeUp(MONDAY, TUESDAY_NOON, NY, toFinish(TUESDAY_NOON, { finishedDates: [MONDAY] }))).toBe(true);
    const day = yesterdayToFinish(base);
    expect(yesterdayToAskAbout(day, [MONDAY])).toBeNull();
    expect(isEliteTimeUp(MONDAY, TUESDAY_NOON, NY, day!.gameDate)).toBe(false);
  });

  it("never holds an older quest open, or ends one that's still running", () => {
    expect(isEliteTimeUp("2026-12-06", TUESDAY_NOON, NY, MONDAY)).toBe(true);
    expect(isEliteTimeUp("2026-12-08", TUESDAY_NOON, NY, MONDAY)).toBe(false);
  });

  it("ends at 3:00 AM as before while the rule is off", () => {
    expect(isEliteTimeUp(MONDAY, at("2026-12-08T07:59:00Z"), NY)).toBe(false);
    expect(isEliteTimeUp(MONDAY, THREE, NY)).toBe(true);
  });

  it("waits when its last date was the one a time zone change skipped", () => {
    const day = yesterdayToFinish({ ...base, now: FAR_EAST_MOVE, clock: farEast.clock, passedOverDates: farEast.passedOver });
    expect(day?.gameDate).toBe(MONDAY);
    for (const endsOn of [MONDAY, "2026-12-08"]) {
      expect(isEliteTimeUp(endsOn, FAR_EAST_MOVE, farEast.clock)).toBe(true);
      expect(isEliteTimeUp(endsOn, FAR_EAST_MOVE, farEast.clock, day!.gameDate)).toBe(false);
    }
    expect(isEliteTimeUp("2026-12-06", FAR_EAST_MOVE, farEast.clock, day!.gameDate)).toBe(true);
  });

  it("TC-FINISH-005: only yesterday's activities can complete it, and the slot waits from yesterday", () => {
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
    // One session short, then one for today, then the one added to yesterday.
    const earlier = Array.from({ length: needed - 1 }, (_, i) => {
      const date = shiftGameDate("2026-12-01", i);
      return log(date, at(`${date}T17:00:00Z`));
    });
    const today = log("2026-12-08", at("2026-12-08T14:00:00Z"));
    expect(progress([...earlier, today])).toMatchObject({ progress: needed - 1, complete: false });
    const doneAt = endOfYesterday({ yesterday: MONDAY, now: TUESDAY_NOON, clock: NY, picks: [] });
    expect(progress([...earlier, today, log(MONDAY, doneAt)])).toMatchObject({ progress: needed, complete: true });
    expect(nextEliteCardsOn({ outcome: "COMPLETED", endedOn: MONDAY })).toBe("2026-12-10"); // Thursday
  });
});

describe("the streak news that waits", () => {
  // Logged on Friday and Saturday, then on neither Sunday nor Monday. No Grace held.
  const logged = ["2026-12-04", "2026-12-05"];
  const judge = (asking: string | null, loggedDates = logged, lastJudged = "2026-12-05") => {
    const range = judgingRange({
      lastJudged,
      firstLogged: null,
      closedThrough: judgeThrough(dayStateAt(TUESDAY_NOON, NY).closedThrough, asking),
    });
    return range && { range, ...summarizeJudging(judgeDays({ state: { ...NEW_STREAK, count: 2, best: 2 }, loggedDates, ...range }).days) };
  };

  it("doesn't judge yesterday until the question is answered", () => {
    // Sunday is already judged, with the streak at 2. Monday had no log.
    expect(judge("2026-12-07", logged, "2026-12-06")).toBeNull();
    // Skipped: Monday broke the streak.
    expect(judge(null, logged, "2026-12-06")).toMatchObject({ endedAt: 2 });
    // Finished with an activity: Monday counts, and there's no bad news.
    expect(judge(null, [...logged, "2026-12-07"], "2026-12-06")).toMatchObject({ endedAt: null, graceUsed: 0 });
  });

  it("still judges the days before yesterday", () => {
    expect(judge("2026-12-07")).toMatchObject({ range: { from: "2026-12-06", to: "2026-12-06" }, endedAt: 2 });
    expect(judge(null)).toMatchObject({ range: { from: "2026-12-06", to: "2026-12-07" } });
  });

  it("holds a week back while its Sunday can still be finished", () => {
    // Monday noon: Sunday the 6th has closed, but the question about it is waiting.
    const { closedThrough } = dayStateAt(at("2026-12-07T17:00:00Z"), NY);
    expect(lastClosedPeriodEnd(judgeThrough(closedThrough, "2026-12-06"), 7)).toBe("2026-11-29");
    expect(lastClosedPeriodEnd(judgeThrough(closedThrough, null), 7)).toBe("2026-12-06");
  });

  it("waits for the last date the player had when one was skipped", () => {
    const { closedThrough } = dayStateAt(FAR_EAST_MOVE, farEast.clock);
    expect(closedThrough).toBe("2026-12-08");
    expect(judgeThrough(closedThrough, "2026-12-07")).toBe("2026-12-06");
  });
});

describe("Missed Day Entry and yesterday", () => {
  const listed = (now: Date, overrides: Partial<typeof base> = {}) => {
    const params = { ...base, now, ...overrides };
    return missedDayEntryDates({ ...params, toFinish: yesterdayToFinish(params)?.gameDate ?? null });
  };

  it("TC-FINISH-002, EX-BACKFILL-004: lists yesterday only once it can't be finished", () => {
    expect(listed(at("2026-12-09T04:59:00Z"))).toEqual(["2026-12-06", "2026-12-05"]);
    // After midnight Monday is listed. Tuesday isn't: it's open until 3:00 AM, then it can be finished.
    expect(listed(WEDNESDAY_MIDNIGHT)).toEqual(["2026-12-07", "2026-12-06"]);
    expect(listed(at("2026-12-09T08:00:00Z"))).toEqual(["2026-12-07", "2026-12-06"]);
  });

  it("EX-BACKFILL-004: never lists a finished day", () => {
    const finished = { finishedDates: ["2026-12-07"] };
    expect(listed(TUESDAY_NOON, finished)).toEqual(["2026-12-06", "2026-12-05"]);
    expect(listed(WEDNESDAY_MIDNIGHT, finished)).toEqual(["2026-12-06"]);
  });

  it("leaves out the last date the player had when one was skipped", () => {
    expect(listed(FAR_EAST_MOVE, { clock: farEast.clock, passedOverDates: farEast.passedOver })).toEqual(["2026-12-06"]);
  });

  it("lists yesterday as before while the rule is off", () => {
    expect(missedDayEntryDates(base)).toEqual(["2026-12-07", "2026-12-06", "2026-12-05"]);
  });
});

describe("a time the player picks for an added activity", () => {
  const problem = (doneAt: string, now = TUESDAY_NOON) =>
    addedTimeProblem({ doneAt: at(doneAt), yesterday: "2026-12-07", now, clock: NY });

  it("TC-FINISH-004: can be any time yesterday", () => {
    expect(problem("2026-12-07T05:00:00Z")).toBeNull(); // midnight as Monday starts
    expect(problem("2026-12-07T13:00:00Z")).toBeNull(); // 8:00 AM
    expect(problem("2026-12-08T04:59:59Z")).toBeNull(); // 11:59 PM
  });

  it("EX-BACKFILL-003: can't be on any other day", () => {
    expect(problem("2026-12-07T04:59:59Z")).toBe("OTHER_DAY"); // Sunday
    expect(problem("2026-12-08T05:00:00Z")).toBe("OTHER_DAY"); // today, even in what was the late-night window
    expect(problem("2026-12-08T18:00:00Z")).toBe("OTHER_DAY"); // later today
  });

  it("can't be in the future, after a move west puts yesterday's end ahead", () => {
    const now = at("2026-12-08T09:00:00Z"); // 11:00 PM Monday in Honolulu
    const clock = changeTimeZone(now, NY, "Pacific/Honolulu").clock;
    const check = (doneAt: string) => addedTimeProblem({ doneAt: at(doneAt), yesterday: "2026-12-07", now, clock });
    expect(check("2026-12-08T08:59:00Z")).toBeNull();
    expect(check("2026-12-08T09:30:00Z")).toBe("IN_FUTURE");
  });
});
