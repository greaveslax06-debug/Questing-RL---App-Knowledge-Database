import { describe, expect, it } from "vitest";
import { daySummary, dayToEnd } from "./endDay";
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
  it("adds up logs, corrections, quests and achievements, and lists the quests", () => {
    expect(
      daySummary([
        { sourceType: "ACTIVITY_LOG", sourceId: "log1", amount: 5 },
        { sourceType: "QUEST", sourceId: "quest1", amount: 18 },
        { sourceType: "ACHIEVEMENT", sourceId: "unlock1", amount: 50 },
        { sourceType: "ACTIVITY_LOG", sourceId: "log2", amount: 5 },
        { sourceType: "LOG_CORRECTION", sourceId: "fix1", amount: -5 },
        { sourceType: "QUEST", sourceId: "quest2", amount: 10 },
      ]),
    ).toEqual({ xpEarned: 83, questIds: ["quest1", "quest2"] });
  });

  it("is empty for a day with nothing logged", () => {
    expect(daySummary([])).toEqual({ xpEarned: 0, questIds: [] });
  });
});
