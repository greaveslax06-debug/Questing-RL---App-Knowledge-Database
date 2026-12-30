import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseActivities } from "@/server/catalog/catalog";
import { parseCsv } from "@/server/catalog/csv";
import { FORGED_WEEKLY_STREAK, WELL_RESTED_STREAK } from "./config";
import { dayStateAt, logGameDate, shiftGameDate, weekStartOf, type DayClock } from "./gameDay";
import {
  NEW_STREAK,
  activeDates,
  activeDaysByWeek,
  forgedWeeks,
  graceRequirement,
  isPhysical,
  judgeDays,
  judgePeriod,
  judgingRange,
  lastClosedPeriodEnd,
  rejudgeDay,
  streakMessage,
  summarizeJudging,
  type PhysicalLog,
  type StreakState,
} from "./streaks";

const START = "2026-12-01";

/** Game date of day `n`, counting the first day as day 1. */
function day(n: number): string {
  return shiftGameDate(START, n - 1);
}

/** Judges a run of days from day 1: "M" is a day with a log, "-" a day without. */
function run(pattern: string, state: StreakState = NEW_STREAK) {
  const loggedDates = [...pattern].flatMap((c, i) => (c === "M" ? [day(i + 1)] : []));
  return judgeDays({ state, loggedDates, from: day(1), to: day(pattern.length) });
}

describe("Ilyra's Grace requirements", () => {
  it("needs 3, 6, 12, 21, 33 and 48 marks while holding 0 to 5 Grace", () => {
    expect([0, 1, 2, 3, 4, 5].map(graceRequirement)).toEqual([3, 6, 12, 21, 33, 48]);
  });

  it("keeps adding 3 more per step after 48: 66, 87, 111", () => {
    expect([6, 7, 8].map(graceRequirement)).toEqual([66, 87, 111]);
    for (let held = 1; held < 20; held++) {
      const step = graceRequirement(held) - graceRequirement(held - 1);
      expect(step).toBe(3 * held);
    }
  });

  it("refuses a Grace count that can't exist", () => {
    expect(() => graceRequirement(-1)).toThrow();
    expect(() => graceRequirement(1.5)).toThrow();
  });
});

describe("main streak", () => {
  it("TC-STREAK-001: logging on two game days in a row takes the streak from 1 to 2", () => {
    const { days, state } = run("MM");
    expect(days.map((d) => d.state.count)).toEqual([1, 2]);
    expect(days.map((d) => d.result)).toEqual(["MARKED", "MARKED"]);
    expect(state.count).toBe(2);
  });

  it("TC-STREAK-002: logging twice in the same day adds one mark", () => {
    const { days, state } = judgeDays({ state: NEW_STREAK, loggedDates: [day(1), day(1)], from: day(1), to: day(1) });
    expect(days).toHaveLength(1);
    expect(state.count).toBe(1);
    expect(state.graceProgress).toBe(1);
  });

  it("TC-STREAK-003: a missed day with no Grace held resets the streak and keeps the personal best", () => {
    const { days, state } = run("MM-");
    expect(days[2]).toMatchObject({ result: "MISSED", endedAt: 2 });
    expect(state).toEqual({ count: 0, best: 2, graceHeld: 0, graceProgress: 0 });
  });

  it("TC-STREAK-005: after 3 days in a row earn a Grace, a missed day uses it and adds nothing", () => {
    const { days, state } = run("MMM-");
    expect(days[2]).toMatchObject({ result: "MARKED", graceEarned: 1 });
    expect(days[2].state.graceHeld).toBe(1);
    expect(days[3]).toMatchObject({ result: "GRACE", graceEarned: 0, endedAt: null });
    expect(state).toEqual({ count: 3, best: 3, graceHeld: 0, graceProgress: 0 });
  });

  it("TC-STREAK-008: a first Grace after 3 marks, a second on day 9, then the next needs 12", () => {
    const { days, state } = run("MMMMMMMMM");
    const earnedOn = days.filter((d) => d.graceEarned > 0).map((d) => d.gameDate);
    expect(earnedOn).toEqual([day(3), day(9)]);
    expect(state).toMatchObject({ count: 9, graceHeld: 2, graceProgress: 0 });
    expect(graceRequirement(state.graceHeld)).toBe(12);
  });

  it("TC-STREAK-009: holding 2 Grace with 7 of 12, a missed day re-earns the Grace at once", () => {
    const before: StreakState = { count: 16, best: 16, graceHeld: 2, graceProgress: 7 };
    const judged = judgePeriod(before, false);
    expect(judged).toMatchObject({ result: "GRACE", graceEarned: 1, endedAt: null });
    expect(judged.state).toEqual({ count: 16, best: 16, graceHeld: 2, graceProgress: 1 });
    expect(graceRequirement(judged.state.graceHeld)).toBe(12);
  });

  it("follows the worked example in STREAK_SYSTEM (days 1 to 18)", () => {
    const { days } = run("MMMMMMMMMMMMMMMM-M");
    const after = (n: number) => days[n - 1].state;

    expect(after(3)).toMatchObject({ count: 3, graceHeld: 1, graceProgress: 0 });
    expect(graceRequirement(after(3).graceHeld)).toBe(6);

    expect(after(9)).toMatchObject({ count: 9, graceHeld: 2, graceProgress: 0 });
    expect(graceRequirement(after(9).graceHeld)).toBe(12);

    expect(after(16)).toMatchObject({ count: 16, graceHeld: 2, graceProgress: 7 });

    expect(days[16]).toMatchObject({ result: "GRACE", graceEarned: 1 });
    expect(after(17)).toMatchObject({ count: 16, graceHeld: 2, graceProgress: 1 });

    expect(days[17].result).toBe("MARKED");
    expect(after(18)).toMatchObject({ count: 17, best: 17, graceHeld: 2, graceProgress: 2 });
  });

  it("keeps a mark 3, miss 1 routine going, growing by 3 every 4 days", () => {
    const { days, state } = run("MMM-".repeat(10));
    expect(days.some((d) => d.result === "MISSED")).toBe(false);
    expect(days.filter((d) => d.result === "GRACE")).toHaveLength(10);
    for (let block = 1; block <= 10; block++) expect(days[block * 4 - 1].state.count).toBe(block * 3);
    expect(state).toEqual({ count: 30, best: 30, graceHeld: 0, graceProgress: 0 });
  });

  it("pauses progress on a Grace day without resetting it", () => {
    // Holding 1 with 2 of 6: the Grace is used and the bar drops to 3, which 2 doesn't meet yet.
    const judged = judgePeriod({ count: 5, best: 5, graceHeld: 1, graceProgress: 2 }, false);
    expect(judged).toMatchObject({ result: "GRACE", graceEarned: 0 });
    expect(judged.state).toEqual({ count: 5, best: 5, graceHeld: 0, graceProgress: 2 });
  });

  it("carries extra progress over when a Grace is earned", () => {
    // Holding 0 with 4 of 3 can only come from a lowered bar; 1 mark carries over.
    const judged = judgePeriod({ count: 9, best: 9, graceHeld: 1, graceProgress: 4 }, false);
    expect(judged.state).toMatchObject({ graceHeld: 1, graceProgress: 1 });
  });

  it("keeps the personal best through a break and a shorter new streak", () => {
    const { state } = run("MMMMM--MM");
    // Days 1 to 3 earn a Grace, which covers day 6; day 7 breaks the streak at 5.
    expect(state).toMatchObject({ count: 2, best: 5 });
  });

  it("names no ended streak for a missed day with no streak running", () => {
    const { days } = run("--M");
    expect(days.map((d) => d.result)).toEqual(["MISSED", "MISSED", "MARKED"]);
    expect(days.map((d) => d.endedAt)).toEqual([null, null, null]);
  });

  it("judges nothing when the range is empty, as on a second request the same day", () => {
    const state: StreakState = { count: 4, best: 4, graceHeld: 1, graceProgress: 1 };
    const result = judgeDays({ state, loggedDates: [day(5)], from: day(5), to: day(4) });
    expect(result.days).toEqual([]);
    expect(result.state).toBe(state);
  });

  it("gives the same streak whether judged in one walk or day by day", () => {
    const pattern = "MMMM-MM--MMMMMMM-M-MMM";
    const whole = run(pattern).state;
    let state = NEW_STREAK;
    const logged = [...pattern].flatMap((c, i) => (c === "M" ? [day(i + 1)] : []));
    for (let n = 1; n <= pattern.length; n++) {
      state = judgeDays({ state, loggedDates: logged, from: day(n), to: day(n) }).state;
    }
    expect(state).toEqual(whole);
  });

  it("walks across month and year ends", () => {
    const { days } = judgeDays({ state: NEW_STREAK, loggedDates: [], from: "2026-12-30", to: "2027-01-02" });
    expect(days.map((d) => d.gameDate)).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });

  it("refuses a malformed game date", () => {
    expect(() => judgeDays({ state: NEW_STREAK, loggedDates: [], from: "12/01/2026", to: day(2) })).toThrow();
  });
});

describe("game date shifting", () => {
  it("moves across leap days, months and years", () => {
    expect(shiftGameDate("2028-02-28", 1)).toBe("2028-02-29");
    expect(shiftGameDate("2027-02-28", 1)).toBe("2027-03-01");
    expect(shiftGameDate("2027-01-01", -1)).toBe("2026-12-31");
    expect(shiftGameDate("2026-12-05", 0)).toBe("2026-12-05");
  });
});

describe("summing up judged days", () => {
  it("adds up Graces earned and used across several days", () => {
    // Day 18 of the worked example, judged with days 16 and 17 in one request.
    const { days } = run("MMMMMMMMMMMMMMMM-M");
    expect(summarizeJudging(days.slice(15))).toEqual({ graceEarned: 1, graceUsed: 1, endedAt: null });
  });

  it("names the count the streak ended at, once, after several missed days", () => {
    const { days } = run("MM---");
    expect(summarizeJudging(days.slice(2))).toEqual({ graceEarned: 0, graceUsed: 0, endedAt: 2 });
  });

  it("covers missed days with Grace before a break", () => {
    const { days } = run("MMMMM---");
    expect(summarizeJudging(days.slice(5))).toEqual({ graceEarned: 0, graceUsed: 1, endedAt: 5 });
  });

  it("is empty for nothing judged", () => {
    expect(summarizeJudging([])).toEqual({ graceEarned: 0, graceUsed: 0, endedAt: null });
  });
});

describe("streak messages", () => {
  it("fills in the count", () => {
    expect(streakMessage("You've shown up {count} days running.", 7)).toBe("You've shown up 7 days running.");
  });

  it("says 1 day, not 1 days", () => {
    expect(streakMessage("Your streak ended at {count} days. Today is a fresh start.", 1)).toBe(
      "Your streak ended at 1 day. Today is a fresh start.",
    );
    expect(streakMessage("You've shown up {count} days running.", 1)).toBe("You've shown up 1 day running.");
    expect(streakMessage("Your Well Rested streak ended at {count} nights.", 1)).toBe(
      "Your Well Rested streak ended at 1 night.",
    );
    expect(streakMessage("Your streak ended at {count} days.", 2)).toBe("Your streak ended at 2 days.");
  });
});

describe("filled-in days (R4.4)", () => {
  /** Judges a pattern, then fills in day `n` of it. */
  function fill(pattern: string, n: number, best?: number) {
    const { days, state } = run(pattern);
    const through = day(pattern.length);
    const filled = rejudgeDay({ history: days, date: day(n), marked: true, through, best: best ?? state.best });
    return filled;
  }

  it("restores a streak the day broke, 2 days back", () => {
    // 2 marks, a miss that ended the streak, then a mark.
    const { before, state, days, effect } = fill("MM-M", 3);
    expect(before).toMatchObject({ count: 1, best: 2, graceHeld: 0 });
    expect(effect).toBe("RESTORED");
    expect(state).toEqual({ count: 4, best: 4, graceHeld: 1, graceProgress: 1 });
    expect(days.map((d) => [d.gameDate, d.result])).toEqual([
      [day(3), "MARKED"],
      [day(4), "MARKED"],
    ]);
  });

  it("gives back a Grace used on the day", () => {
    const { before, state, effect } = fill("MMM-", 4);
    expect(before).toEqual({ count: 3, best: 3, graceHeld: 0, graceProgress: 0 });
    expect(effect).toBe("GRACE_RETURNED");
    expect(state).toEqual({ count: 4, best: 4, graceHeld: 1, graceProgress: 1 });
  });

  it("lets a returned Grace cover a later day that broke the streak", () => {
    // Day 4 used the only Grace, so day 5 ended the streak.
    const { before, state, days, effect } = fill("MMM--", 4);
    expect(before.count).toBe(0);
    expect(effect).toBe("RESTORED");
    expect(days.map((d) => d.result)).toEqual(["MARKED", "GRACE"]);
    expect(state.count).toBe(4);
  });

  it("doesn't restore a streak a later empty day still ends; filling that one in too does", () => {
    const first = fill("MM--", 3);
    expect(first.effect).toBe("RESTORED"); // The third mark earns the Grace that covers day 4.
    const short = fill("M---", 2);
    expect(short.effect).toBe("COUNTED");
    expect(short.state).toMatchObject({ count: 0, best: 2 });
    const history = [{ gameDate: day(1), result: "MARKED" as const }, ...short.days];
    const second = rejudgeDay({ history, marked: true, date: day(3), through: day(4), best: short.state.best });
    expect(second.effect).toBe("RESTORED");
    expect(second.state).toMatchObject({ count: 3, best: 3, graceHeld: 0 });
  });

  it("counts a missed day with no streak running, and one before the first log", () => {
    expect(fill("M--M", 3)).toMatchObject({ effect: "COUNTED", state: { count: 2, best: 2 } });
    const { days } = run("M");
    const history = days.map((d) => ({ ...d, gameDate: day(3) }));
    const early = rejudgeDay({ history, marked: true, date: day(2), through: day(3), best: 1 });
    expect(early).toMatchObject({ effect: "COUNTED", state: { count: 2, best: 2 } });
    const gap = rejudgeDay({ history, marked: true, date: day(1), through: day(3), best: 1 });
    expect(gap.days.map((d) => d.result)).toEqual(["MARKED", "MISSED", "MARKED"]);
  });

  it("changes nothing for a day that already had a log", () => {
    const { before, state, effect } = fill("MMMM", 2);
    expect(effect).toBe("NONE");
    expect(state).toEqual(before);
  });

  it("never lowers the personal best", () => {
    expect(fill("M-M", 2, 40).state).toMatchObject({ count: 3, best: 40 });
  });

  it("leaves passed-over dates out", () => {
    const history = [
      { gameDate: day(1), result: "MARKED" as const },
      { gameDate: day(3), result: "MISSED" as const },
    ];
    const { days, state } = rejudgeDay({ history, marked: true, date: day(3), through: day(4), best: 1, passedOver: [day(2), day(4)] });
    expect(days.map((d) => d.gameDate)).toEqual([day(3)]);
    expect(state.count).toBe(2);
  });

  it("EX-BACKFILL-009: taking the day's log back again leaves the streak and the best as they were", () => {
    for (let length = 1; length <= 10; length++) {
      for (let bits = 0; bits < 2 ** length; bits++) {
        const pattern = Array.from({ length }, (_, i) => ((bits >> i) & 1 ? "M" : "-")).join("");
        for (let n = Math.max(1, length - 2); n <= length; n++) {
          if (pattern[n - 1] === "M") continue;
          const filled = fill(pattern, n);
          const history = [...run(pattern).days.filter((d) => d.gameDate < day(n)), ...filled.days];
          const back = rejudgeDay({ history, date: day(n), marked: false, through: day(length), best: filled.state.best });
          expect(back.effect, pattern).toBe("UNMARKED");
          expect(back.before, pattern).toEqual(filled.state);
          expect(back.state, pattern).toEqual(filled.before);
        }
      }
    }
  });

  it("keeps a personal best that the day had nothing to do with", () => {
    // An older streak of 4 is still the best once the last day is unmarked.
    const { days, state } = run("MMMM---MM");
    const back = rejudgeDay({ history: days, date: day(9), marked: false, through: day(9), best: state.best });
    expect(back).toMatchObject({ before: { count: 2 }, state: { count: 0, best: 4 } });
    // A best from before this history stays too.
    expect(rejudgeDay({ history: days, date: day(9), marked: false, through: day(9), best: 40 }).state.best).toBe(40);
  });

  it("refuses a day that hasn't been judged", () => {
    expect(() => fill("MM", 3)).toThrow();
  });

  it("EX-BACKFILL-006: filling in one of the last 3 days never leaves a streak worse off, in any history", () => {
    for (let length = 1; length <= 12; length++) {
      for (let bits = 0; bits < 2 ** length; bits++) {
        const pattern = Array.from({ length }, (_, i) => ((bits >> i) & 1 ? "M" : "-")).join("");
        for (let n = Math.max(1, length - 2); n <= length; n++) {
          if (pattern[n - 1] === "M") continue;
          const { before, state } = fill(pattern, n);
          expect(state.count, pattern).toBeGreaterThanOrEqual(before.count);
          expect(state.graceHeld, pattern).toBeGreaterThanOrEqual(before.graceHeld);
          expect(state.best, pattern).toBeGreaterThanOrEqual(before.best);
          // The same streak as if the day had been logged on time.
          const onTime = run(pattern.slice(0, n - 1) + "M" + pattern.slice(n)).state;
          expect({ ...state, best: 0 }, pattern).toEqual({ ...onTime, best: 0 });
        }
      }
    }
  });
});

describe("midnight days (R4.1)", () => {
  it("a passed-over date is neither marked nor missed", () => {
    const judged = judgeDays({
      state: NEW_STREAK,
      loggedDates: [day(1)],
      from: day(1),
      to: day(2),
      passedOver: [day(2)],
    });
    expect(judged.days.map((d) => d.gameDate)).toEqual([day(1)]);
    expect(judged.state).toEqual({ count: 1, best: 1, graceHeld: 0, graceProgress: 1 });
  });

  it("a passed-over date uses no Grace and resets nothing", () => {
    const judged = judgeDays({
      state: NEW_STREAK,
      loggedDates: [day(1), day(2), day(3), day(5)],
      from: day(1),
      to: day(5),
      passedOver: [day(4)],
    });
    expect(judged.days.map((d) => d.result)).toEqual(["MARKED", "MARKED", "MARKED", "MARKED"]);
    expect(judged.state).toEqual({ count: 4, best: 4, graceHeld: 1, graceProgress: 1 });
  });

  it("a day still in its late-night window isn't judged; it is once it closes", () => {
    const ny: DayClock = { timeZone: "America/New_York", floorDate: null };
    const lastJudged = "2026-12-06";
    // 12:30 AM December 8: December 7 is still open.
    const late = dayStateAt(new Date("2026-12-08T05:30:00Z"), ny);
    expect(judgingRange({ lastJudged, firstLogged: null, closedThrough: late.closedThrough })).toBeNull();
    // A yes at 12:30 AM logs for December 7, then at 3:00 AM December 7 is judged as marked.
    const lateLog = logGameDate(new Date("2026-12-08T05:30:00Z"), ny, "YES");
    expect(lateLog).toMatchObject({ ok: true, gameDate: "2026-12-07" });
    const closed = dayStateAt(new Date("2026-12-08T08:00:00Z"), ny);
    const range = judgingRange({ lastJudged, firstLogged: null, closedThrough: closed.closedThrough });
    expect(range).toEqual({ from: "2026-12-07", to: "2026-12-07" });
    const judged = judgeDays({ state: NEW_STREAK, loggedDates: ["2026-12-07"], ...range! });
    expect(judged.days).toMatchObject([{ gameDate: "2026-12-07", result: "MARKED" }]);
  });

  it("a streak with no record is judged from its first logged date", () => {
    expect(judgingRange({ lastJudged: null, firstLogged: "2026-12-03", closedThrough: "2026-12-07" })).toEqual({
      from: "2026-12-03",
      to: "2026-12-07",
    });
    expect(judgingRange({ lastJudged: null, firstLogged: null, closedThrough: "2026-12-07" })).toBeNull();
    expect(judgingRange({ lastJudged: "2026-12-07", firstLogged: "2026-12-03", closedThrough: "2026-12-07" })).toBeNull();
  });
});

describe("Well Rested! (R6.5)", () => {
  it("TC-STREAK-011: Decent, Good, Rough, then no check-in", () => {
    const { days } = judgeDays({ state: NEW_STREAK, loggedDates: [day(1), day(2)], from: day(1), to: day(4) });
    expect(days.map((d) => d.state.count)).toEqual([1, 2, 0, 0]);
    expect(days.map((d) => d.result)).toEqual(["MARKED", "MARKED", "MISSED", "MISSED"]);
    expect(streakMessage(WELL_RESTED_STREAK.brokenMessage, days[2].endedAt!)).toBe(
      "Your Well Rested streak ended at 2 nights. Tonight is a fresh start.",
    );
  });
});

describe("Forged Weekly! (R6.5, active days from R12.1)", () => {
  // 2026-12-07 is a Monday.
  const [W1, W2, W3, W4] = ["2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"];
  const catalog = parseActivities(parseCsv(readFileSync(join(process.cwd(), "prisma", "data", "activities.csv"), "utf8")));
  /** A physical log, as the service passes it: with the smallest version's amount if it isn't timed. */
  const did = (gameDate: string, activityGroup: string, amount: number): PhysicalLog => {
    const versions = catalog.filter((a) => a.activityGroup === activityGroup);
    if (!isPhysical(versions[0])) throw new Error(`${activityGroup} isn't physical`);
    const timed = versions[0].unit === "MINUTES";
    return { gameDate, activityGroup, amount, smallest: timed ? null : Math.min(...versions.map((v) => v.defaultAmount)) };
  };

  it("starts a week on Monday, across a year end too", () => {
    expect(["2026-12-07", "2026-12-10", "2026-12-13"].map(weekStartOf)).toEqual([W1, W1, W1]);
    expect(weekStartOf("2026-12-14")).toBe(W2);
    expect(weekStartOf("2027-01-03")).toBe(W4);
  });

  it("counts a day once its physical logs add up to 5 minutes, whatever they were", () => {
    const logs = [did(W1, "FIT_STRETCH", 3), did(W1, "HOB_GARDEN", 2), did("2026-12-08", "FIT_WALK", 4), did("2026-12-09", "FIT_RUN", 30)];
    const dates = activeDates([...logs, did("2026-12-09", "FIT_GYM", 60)]);
    expect(dates).toEqual([W1, "2026-12-09"]);
    expect(activeDaysByWeek(dates).get(W1)).toBe(2);
  });

  it("counts an activity without minutes from its smallest version", () => {
    for (const [group, smallest] of [["FIT_PUSHUPS", 10], ["FIT_PULLUPS", 5], ["FIT_SQUATS", 15], ["HOB_CAMP", 1]] as const) {
      expect(did(W1, group, 1).smallest, group).toBe(smallest);
      expect(activeDates([did(W1, group, smallest)]), group).toEqual([W1]);
    }
    expect(activeDates([did(W1, "FIT_PUSHUPS", 9)])).toEqual([]);
    expect(activeDates([did(W1, "FIT_PUSHUPS", 5), did(W1, "FIT_PUSHUPS", 5)])).toEqual([W1]);
    // Different activities, and minutes, don't add up with it.
    expect(activeDates([did(W1, "FIT_PUSHUPS", 9), did(W1, "FIT_SQUATS", 14), did(W1, "FIT_WALK", 4)])).toEqual([]);
  });

  it("takes all of Fitness and Sports, camping, gardening and paddling as physical, and nothing else", () => {
    const groups = (list: typeof catalog) => [...new Set(list.map((a) => a.activityGroup))].sort();
    const hobbies = ["HOB_BASKET", "HOB_CAMP", "HOB_CLIMB", "HOB_GARDEN", "HOB_GOLF", "HOB_PADDLE", "HOB_PICKLE", "HOB_TENNIS"];
    const physical = catalog.filter(isPhysical);
    expect(groups(physical.filter((a) => a.category !== "FITNESS"))).toEqual(hobbies);
    expect(groups(physical.filter((a) => a.category === "FITNESS"))).toEqual(groups(catalog.filter((a) => a.category === "FITNESS")));
    // Each is timed in minutes, or has one unit with a smallest version.
    expect([...new Set(physical.map((a) => a.unit))].sort()).toEqual(["COUNT", "MINUTES", "REPS"]);
  });

  it("closes a week when its Sunday closes", () => {
    expect(lastClosedPeriodEnd("2026-12-12", 7)).toBe("2026-12-06");
    expect(lastClosedPeriodEnd("2026-12-13", 7)).toBe("2026-12-13");
    expect(lastClosedPeriodEnd("2026-12-14", 7)).toBe("2026-12-13");
    expect(lastClosedPeriodEnd("2026-12-12", 1)).toBe("2026-12-12");
    // Monday at 2:59 and 3:00 AM.
    const clock: DayClock = { timeZone: "America/New_York", floorDate: "2026-12-01" };
    const end = (iso: string) => lastClosedPeriodEnd(dayStateAt(new Date(iso), clock).closedThrough, 7);
    expect(end("2026-12-14T07:59:00Z")).toBe("2026-12-06");
    expect(end("2026-12-14T08:00:00Z")).toBe("2026-12-13");
  });

  it("TC-STREAK-014: yoga, tennis and push-ups mark a week; the next has 2 active days, so the streak ends", () => {
    const logs = [
      did(W1, "FIT_YOGA", 10),
      did("2026-12-09", "HOB_TENNIS", 60),
      did("2026-12-13", "FIT_PUSHUPS", 10),
      did(W2, "FIT_YOGA", 15),
      did("2026-12-16", "FIT_YOGA", 15),
      did("2026-12-17", "FIT_WALK", 4),
    ];
    expect(isPhysical(catalog.find((a) => a.activityGroup === "HOB_GUITAR")!)).toBe(false);
    const weeks = forgedWeeks(activeDates(logs));
    expect(weeks).toEqual([W1]);
    const { days } = judgeDays({ state: NEW_STREAK, loggedDates: weeks, from: W1, to: "2026-12-20", periodDays: 7 });
    expect(days.map((d) => [d.gameDate, d.result, d.state.count])).toEqual([
      [W1, "MARKED", 1],
      [W2, "MISSED", 0],
    ]);
    expect(streakMessage(FORGED_WEEKLY_STREAK.activeMessage, 1)).toBe("Forged Weekly! 1 week of 3 active days.");
  });

  it("earns the first Grace after 3 weeks, which covers the next missed one", () => {
    const { days, state } = judgeDays({ state: NEW_STREAK, loggedDates: [W1, W2, W3], from: W1, to: "2027-01-03", periodDays: 7 });
    expect(days.map((d) => d.result)).toEqual(["MARKED", "MARKED", "MARKED", "GRACE"]);
    expect(state).toMatchObject({ count: 3, graceHeld: 0 });
  });

  it("restores a streak when a filled-in day completes its week", () => {
    const history = [
      { gameDate: W1, result: "MARKED" },
      { gameDate: W2, result: "MISSED" },
    ] as const;
    const again = rejudgeDay({ history, marked: true, date: W2, through: "2026-12-20", best: 1, periodDays: 7 });
    expect(again).toMatchObject({ effect: "RESTORED", state: { count: 2, best: 2 } });
    // A week before the first one that counted starts the streak earlier.
    const earlier = rejudgeDay({ history: [history[0]], marked: true, date: "2026-11-30", through: "2026-12-13", best: 1, periodDays: 7 });
    expect(earlier.state.count).toBe(2);
  });
});
