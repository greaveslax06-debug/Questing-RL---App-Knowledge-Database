import { describe, expect, it } from "vitest";
import { clockTime, pickedInstant, timeOnDay } from "./doneAt";

// Times on the device's own clock, whatever its time zone is.
const local = (day: number, hours: number, minutes = 0) => new Date(2026, 11, day, hours, minutes);
const TODAY = local(8, 0).toISOString();
const YESTERDAY = local(7, 0).toISOString();

describe("the log form's time", () => {
  it("turns a clock time into an instant on the day, and back", () => {
    expect(timeOnDay(TODAY, "21:05")).toEqual(local(8, 21, 5));
    expect(clockTime(local(8, 9, 5))).toBe("09:05");
    expect(timeOnDay(TODAY, "")).toBeNull();
  });

  it("TC-LOG-005: at 1:00 AM, 11:00 PM is the day that just ended and 12:20 AM is today", () => {
    const now = local(8, 1);
    const days = { startsAt: TODAY, lateNightStartsAt: YESTERDAY };
    expect(pickedInstant("23:00", days, now)).toEqual(local(7, 23));
    expect(pickedInstant("00:20", days, now)).toEqual(local(8, 0, 20));
  });

  it("leaves a time that hasn't come yet on today once the day before has closed", () => {
    expect(pickedInstant("17:00", { startsAt: TODAY, lateNightStartsAt: null }, local(8, 15))).toEqual(local(8, 17));
  });
});
