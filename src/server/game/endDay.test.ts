import { describe, expect, it } from "vitest";
import { achievementsEarnedOn, daySummary, dayToEnd, questsMovedForward, standingRewards } from "./endDay";
import { missedDayEntryDates } from "./missedDays";

// New York is UTC-5 in December, so 05:00Z is midnight and 08:00Z is 3:00 AM.
const NY = { timeZone: "America/New_York", floorDate: "2026-12-01" };
const at = (utc: string) => new Date(`2026-12-${utc}Z`);

describe("the day End the day ends", () => {
  it("is today for the rest of the day, with nothing to answer", () => {
    expect(dayToEnd(at("08T08:00:00"), NY, null)).toEqual({ ok: true, gameDate: "2026-12-08" }); // 3:00 AM
    expect(dayToEnd(at("09T04:59:00"), NY, null)).toEqual({ ok: true, gameDate: "2026-12-08" }); // 11:59 PM
    expect(dayToEnd(at("08T17:00:00"), NY, "NO")).toEqual({ ok: true, gameDate: "2026-12-08" });
  });

  it("asks between 12:00 and 3:00 AM, naming the day that just ended", () => {
    const asks = { ok: false, reason: "LATE_NIGHT_ANSWER_NEEDED", askAbout: "2026-12-07" };
    expect(dayToEnd(at("08T05:00:00"), NY, null)).toEqual(asks);
    expect(dayToEnd(at("08T07:59:00"), NY, null)).toEqual(asks);
  });

  it("is the day that just ended for yes, and today for no", () => {
    expect(dayToEnd(at("08T05:30:00"), NY, "YES")).toEqual({ ok: true, gameDate: "2026-12-07" });
    expect(dayToEnd(at("08T05:30:00"), NY, "NO")).toEqual({ ok: true, gameDate: "2026-12-08" });
  });

  it("EX-STREAK-003: refuses a yes outside the window, so it never ends another day", () => {
    expect(dayToEnd(at("08T08:00:00"), NY, "YES")).toEqual({ ok: false, reason: "DAY_CLOSED" });
    expect(dayToEnd(at("08T17:00:00"), NY, "YES")).toEqual({ ok: false, reason: "DAY_CLOSED" });
  });

  it("doesn't name a day before the character's first", () => {
    expect(dayToEnd(at("01T05:30:00"), NY, null)).toEqual({ ok: true, gameDate: "2026-12-01" });
  });

  it("EX-BACKFILL-004: the day it ends can't be filled in with Missed Day Entry", () => {
    const ended = dayToEnd(at("08T05:30:00"), NY, "YES");
    if (!ended.ok) throw new Error("expected a day");
    expect(
      missedDayEntryDates({
        now: at("09T17:00:00"),
        clock: NY,
        createdOn: "2026-12-01",
        endedDates: [ended.gameDate],
        filledDates: [],
        passedOverDates: [],
      }),
    ).toEqual(["2026-12-08", "2026-12-06"]);
  });
});

describe("the day's summary", () => {
  const entry = (sourceType: string, sourceId: string, amount: number, payout = 1) => ({ sourceType, sourceId, amount, payout });

  it("adds up logs, corrections, quests and achievements, and lists the quests", () => {
    expect(
      daySummary([
        entry("ACTIVITY_LOG", "log1", 5),
        entry("QUEST", "quest1", 18),
        entry("ACHIEVEMENT", "unlock1", 50),
        entry("ACTIVITY_LOG", "log2", 5),
        entry("LOG_CORRECTION", "fix1", -5),
        entry("QUEST", "quest2", 10),
      ]),
    ).toEqual({ xpEarned: 83, questIds: ["quest1", "quest2"], unlockIds: ["unlock1"] });
  });

  it("EX-XP-015, EX-ACH-001: leaves out what a log edit took back, and counts a quest finished again once", () => {
    const undone = [
      entry("QUEST", "quest1", 18),
      entry("ACHIEVEMENT", "unlock1", 50),
      entry("LOG_CORRECTION", "fix1", -1),
      entry("QUEST_UNDONE", "quest1", -18),
      entry("ACHIEVEMENT_TAKEN_BACK", "unlock1", -50),
    ];
    expect(daySummary(undone)).toEqual({ xpEarned: -1, questIds: [], unlockIds: [] });
    const again = [...undone, entry("QUEST", "quest1", 9, 2), entry("ACHIEVEMENT", "unlock2", 50)];
    expect(daySummary(again)).toEqual({ xpEarned: 58, questIds: ["quest1"], unlockIds: ["unlock2"] });
    expect(standingRewards(again, "QUEST").map((e) => e.amount)).toEqual([9]);
  });

  it("is empty for a day with nothing logged", () => {
    expect(daySummary([])).toEqual({ xpEarned: 0, questIds: [], unlockIds: [] });
  });
});

describe("the day recap: quests that moved forward", () => {
  const on = (gameDate: string, amountCounted: number) => ({ gameDate, amountCounted });

  it("adds up the day's logs, and the progress with earlier days", () => {
    const quests = [
      { id: "walk", contributions: [on("2026-12-06", 10), on("2026-12-08", 5), on("2026-12-08", 5)] },
      { id: "read", contributions: [on("2026-12-07", 20)] },
      { id: "new", contributions: [] },
    ];
    expect(questsMovedForward(quests, { gameDate: "2026-12-08", completedIds: [] })).toEqual([
      { id: "walk", movedBy: 10, progress: 20 },
    ]);
  });

  it("leaves out a quest completed that day", () => {
    const quests = [{ id: "walk", contributions: [on("2026-12-08", 30)] }];
    expect(questsMovedForward(quests, { gameDate: "2026-12-08", completedIds: ["walk"] })).toEqual([]);
  });

  it("after midnight, shows the day that just ended as that day left it", () => {
    // Ten minutes before midnight, then the last twenty in a log for the new day.
    const quests = [{ id: "walk", contributions: [on("2026-12-07", 10), on("2026-12-08", 20)] }];
    expect(questsMovedForward(quests, { gameDate: "2026-12-07", completedIds: [] })).toEqual([
      { id: "walk", movedBy: 10, progress: 10 },
    ]);
  });
});

describe("the day recap: achievements earned", () => {
  const paid = { id: "paid", unlockedAt: at("08T17:00:00"), xpReward: 50 };
  const levelWithPaid = { id: "levelWithPaid", unlockedAt: at("08T17:00:00"), xpReward: 0 };
  const levelFromLog = { id: "levelFromLog", unlockedAt: at("08T18:00:00"), xpReward: 0 };
  const unlocks = [paid, levelWithPaid, levelFromLog];

  it("lists those that paid XP that day and the level achievements earned with them", () => {
    expect(achievementsEarnedOn(unlocks, { paidIds: ["paid"], eventTimes: [] })).toEqual([paid, levelWithPaid]);
  });

  it("finds a level achievement by the log or quest that earned it", () => {
    expect(achievementsEarnedOn(unlocks, { paidIds: [], eventTimes: [at("08T18:00:00")] })).toEqual([levelFromLog]);
  });

  it("leaves one that paid XP for another day with that day", () => {
    expect(achievementsEarnedOn(unlocks, { paidIds: [], eventTimes: [at("08T17:00:00")] })).toEqual([levelWithPaid]);
  });
});
