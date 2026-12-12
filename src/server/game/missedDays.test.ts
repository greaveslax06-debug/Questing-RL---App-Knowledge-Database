import { describe, expect, it } from "vitest";
import type { DayClock } from "./gameDay";
import { missedDayEntryDates } from "./missedDays";

const NY: DayClock = { timeZone: "America/New_York", floorDate: "2026-12-01" };
const NOON_DEC_10 = new Date("2026-12-10T17:00:00Z");
const base = { now: NOON_DEC_10, clock: NY, createdOn: "2026-12-01", endedDates: [], filledDates: [], passedOverDates: [] };

describe("Missed Day Entry eligibility", () => {
  it("lists the 3 days before today, newest first", () => {
    expect(missedDayEntryDates(base)).toEqual(["2026-12-09", "2026-12-08", "2026-12-07"]);
  });

  it("never lists a day 4 days back", () => {
    expect(missedDayEntryDates(base)).not.toContain("2026-12-06");
  });

  it("leaves out yesterday while its late-night window is open", () => {
    const halfPastMidnight = new Date("2026-12-10T05:30:00Z");
    expect(missedDayEntryDates({ ...base, now: halfPastMidnight })).toEqual(["2026-12-08", "2026-12-07"]);
    // From 3:00 AM it's closed and listed.
    const three = new Date("2026-12-10T08:00:00Z");
    expect(missedDayEntryDates({ ...base, now: three })).toEqual(["2026-12-09", "2026-12-08", "2026-12-07"]);
  });

  it("starts on the day the character was created", () => {
    expect(missedDayEntryDates({ ...base, createdOn: "2026-12-08" })).toEqual(["2026-12-09", "2026-12-08"]);
    expect(missedDayEntryDates({ ...base, createdOn: "2026-12-10" })).toEqual([]);
  });

  it("EX-BACKFILL-004: leaves out a day ended with End the day or already filled in", () => {
    expect(missedDayEntryDates({ ...base, endedDates: ["2026-12-09"], filledDates: ["2026-12-08"] })).toEqual([
      "2026-12-07",
    ]);
  });

  it("never lists a date a time zone change passed over", () => {
    expect(missedDayEntryDates({ ...base, passedOverDates: ["2026-12-08"] })).toEqual(["2026-12-09", "2026-12-07"]);
  });

  it("lists a day that has logs but wasn't ended: it shares that day's limits", () => {
    // Logs alone don't make a day ineligible; only End the day and a fill-in do.
    expect(missedDayEntryDates(base)).toContain("2026-12-09");
  });

  it("counts back from the player's game date, not the calendar date, after a move west", () => {
    // Held on December 10 after a move west, while Honolulu is still on December 9.
    const held: DayClock = { timeZone: "Pacific/Honolulu", floorDate: "2026-12-10" };
    const evening = new Date("2026-12-10T08:00:00Z"); // 10:00 PM December 9 in Honolulu
    expect(missedDayEntryDates({ ...base, now: evening, clock: held })).toEqual([
      "2026-12-09",
      "2026-12-08",
      "2026-12-07",
    ]);
  });
});
