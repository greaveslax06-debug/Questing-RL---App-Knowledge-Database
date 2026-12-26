// Midnight days (docs/DAYS_AND_TIME_ZONES.md v0.4).
import { describe, expect, it } from "vitest";
import {
  changeTimeZone,
  dateClosesAt,
  dateEndsAt,
  dayTimes,
  doneAtGameDate,
  previousGameDate,
  dayStateAt,
  daysBetween,
  isDateClosed,
  isValidTimeZone,
  logGameDate,
  shiftGameDate,
  type DayClock,
  type GameDate,
} from "./gameDay";

const at = (iso: string) => new Date(iso);
const NY: DayClock = { timeZone: "America/New_York", floorDate: null };
const HOUR = 60 * 60 * 1000;

// In December, New York is UTC-5. Monday, December 7, 2026.
describe("the game date is the calendar date", () => {
  it("11:59 PM is still that day, with no question", () => {
    expect(dayStateAt(at("2026-12-08T04:59:00Z"), NY)).toEqual({
      gameDate: "2026-12-07",
      lateNightDate: null,
      closedThrough: "2026-12-06",
    });
    expect(logGameDate(at("2026-12-08T04:59:00Z"), NY, null)).toEqual({
      ok: true,
      gameDate: "2026-12-07",
      lateNight: false,
    });
  });

  it("uses the player's time zone, not the server's", () => {
    const tokyo: DayClock = { timeZone: "Asia/Tokyo", floorDate: null };
    // 2026-12-07 23:59 and 2026-12-08 00:00 in Tokyo (UTC+9)
    expect(dayStateAt(at("2026-12-07T14:59:00Z"), tokyo).gameDate).toBe("2026-12-07");
    expect(dayStateAt(at("2026-12-07T15:00:00Z"), tokyo).gameDate).toBe("2026-12-08");
  });

  it("ignores the sleep schedule: it isn't part of the clock", () => {
    // 12:00 AM is a new date whatever the player's bedtime.
    expect(dayStateAt(at("2026-12-08T05:00:00Z"), NY).gameDate).toBe("2026-12-08");
  });
});

describe("the late-night window", () => {
  const halfPastMidnight = at("2026-12-08T05:30:00Z"); // 12:30 AM, December 8

  it("is open at 12:30 AM and names the day that just ended", () => {
    expect(dayStateAt(halfPastMidnight, NY)).toEqual({
      gameDate: "2026-12-08",
      lateNightDate: "2026-12-07",
      closedThrough: "2026-12-06",
    });
  });

  it("TC-STREAK-010: at 12:30 AM a yes counts for Monday, December 7", () => {
    expect(logGameDate(halfPastMidnight, NY, "YES")).toEqual({ ok: true, gameDate: "2026-12-07", lateNight: true });
  });

  it("TC-STREAK-010: at 12:30 AM a no counts for today", () => {
    expect(logGameDate(halfPastMidnight, NY, "NO")).toEqual({ ok: true, gameDate: "2026-12-08", lateNight: false });
  });

  it("asks when no answer was sent in the window", () => {
    expect(logGameDate(halfPastMidnight, NY, null)).toEqual({
      ok: false,
      reason: "LATE_NIGHT_ANSWER_NEEDED",
      askAbout: "2026-12-07",
    });
  });

  it("is still open at 2:59 AM", () => {
    expect(dayStateAt(at("2026-12-08T07:59:59Z"), NY).lateNightDate).toBe("2026-12-07");
  });

  it("TC-STREAK-010: closes at 3:00 AM exactly; after that nothing is asked and a yes is ignored", () => {
    const three = at("2026-12-08T08:00:00Z");
    expect(dateClosesAt("2026-12-07", "America/New_York")).toEqual(three);
    expect(dayStateAt(three, NY)).toEqual({ gameDate: "2026-12-08", lateNightDate: null, closedThrough: "2026-12-07" });
    expect(logGameDate(three, NY, null)).toEqual({ ok: true, gameDate: "2026-12-08", lateNight: false });
    expect(logGameDate(three, NY, "YES")).toEqual({ ok: true, gameDate: "2026-12-08", lateNight: false });
  });

  it("EX-STREAK-003: a yes in the evening can't reach yesterday", () => {
    expect(logGameDate(at("2026-12-08T01:00:00Z"), NY, "YES")).toEqual({
      ok: true,
      gameDate: "2026-12-07",
      lateNight: false,
    });
  });

  it("a date closes only when its window ends", () => {
    expect(isDateClosed("2026-12-07", at("2026-12-08T04:59:00Z"), NY)).toBe(false); // 11:59 PM
    expect(isDateClosed("2026-12-07", halfPastMidnight, NY)).toBe(false);
    expect(isDateClosed("2026-12-07", at("2026-12-08T07:59:59Z"), NY)).toBe(false);
    expect(isDateClosed("2026-12-07", at("2026-12-08T08:00:00Z"), NY)).toBe(true);
    expect(isDateClosed("2026-12-06", halfPastMidnight, NY)).toBe(true);
    expect(isDateClosed("2026-12-08", at("2026-12-08T08:00:00Z"), NY)).toBe(false);
  });

  it("never names a date before the character's first game date", () => {
    // Created at 12:30 AM on December 8: the floor is its first game date.
    const created: DayClock = { ...NY, floorDate: "2026-12-08" };
    expect(dayStateAt(halfPastMidnight, created).lateNightDate).toBeNull();
    expect(logGameDate(halfPastMidnight, created, "YES")).toEqual({
      ok: true,
      gameDate: "2026-12-08",
      lateNight: false,
    });
    // The next night's window names December 8 as usual.
    expect(dayStateAt(at("2026-12-09T05:30:00Z"), created).lateNightDate).toBe("2026-12-08");
  });
});

describe("when it was done", () => {
  const TODAY = { ok: true, gameDate: "2026-12-07", lateNight: false };
  const THAT_DAY = { ok: true, gameDate: "2026-12-07", lateNight: true };
  const NOT_OPEN = { ok: false, reason: "DAY_NOT_OPEN" };
  const IN_FUTURE = { ok: false, reason: "IN_FUTURE" };

  it("TC-LOG-005: at 3:00 PM, takes any time today up to now and nothing else", () => {
    const now = at("2026-12-07T20:00:00Z");
    expect(doneAtGameDate(at("2026-12-07T13:00:00Z"), now, NY)).toEqual(TODAY);
    expect(doneAtGameDate(at("2026-12-07T05:00:00Z"), now, NY)).toEqual(TODAY); // Midnight.
    expect(doneAtGameDate(now, now, NY)).toEqual(TODAY);
    expect(doneAtGameDate(at("2026-12-07T22:00:00Z"), now, NY)).toEqual(IN_FUTURE); // 5:00 PM.
    expect(doneAtGameDate(at("2026-12-06T20:00:00Z"), now, NY)).toEqual(NOT_OPEN); // 3:00 PM yesterday.
    expect(doneAtGameDate(at("2026-12-07T04:59:00Z"), now, NY)).toEqual(NOT_OPEN);
  });

  it("TC-LOG-005: at 1:00 AM, a time before midnight answers the late-night question", () => {
    const now = at("2026-12-08T06:00:00Z");
    expect(doneAtGameDate(at("2026-12-08T04:00:00Z"), now, NY)).toEqual(THAT_DAY); // 11:00 PM.
    expect(doneAtGameDate(at("2026-12-08T05:20:00Z"), now, NY)).toEqual({ ...TODAY, gameDate: "2026-12-08" });
    expect(doneAtGameDate(at("2026-12-07T04:00:00Z"), now, NY)).toEqual(NOT_OPEN); // The day before that.
  });

  it("closes the day that just ended at 3:00 AM", () => {
    const elevenPm = at("2026-12-08T04:00:00Z");
    expect(doneAtGameDate(elevenPm, at("2026-12-08T07:59:00Z"), NY)).toEqual(THAT_DAY);
    expect(doneAtGameDate(elevenPm, at("2026-12-08T08:00:00Z"), NY)).toEqual(NOT_OPEN);
  });

  it("never reaches a day before the character's first, or one a time zone change closed", () => {
    const firstNight: DayClock = { ...NY, floorDate: "2026-12-08" };
    expect(doneAtGameDate(at("2026-12-08T04:00:00Z"), at("2026-12-08T06:00:00Z"), firstNight)).toEqual(NOT_OPEN);
  });

  it("gives a player who moved west the date they're staying on", () => {
    // 12:30 AM on December 8 in New York, then a move to Los Angeles: 9:30 PM on December 7 there.
    const now = at("2026-12-08T05:30:00Z");
    const { clock } = changeTimeZone(now, NY, "America/Los_Angeles");
    expect(doneAtGameDate(at("2026-12-08T05:10:00Z"), now, clock)).toEqual({ ...TODAY, gameDate: "2026-12-08" });
    expect(dayTimes("2026-12-08", now, clock).startsAt).toEqual(at("2026-12-07T08:00:00Z"));
  });

  it("puts This morning at 9:00 AM and This afternoon at 3:00 PM on each open day", () => {
    const now = at("2026-12-08T06:00:00Z");
    expect(dayTimes("2026-12-08", now, NY)).toEqual({
      startsAt: at("2026-12-08T05:00:00Z"),
      morningAt: at("2026-12-08T14:00:00Z"),
      afternoonAt: at("2026-12-08T20:00:00Z"),
    });
    expect(dayTimes("2026-12-07", now, NY).morningAt).toEqual(at("2026-12-07T14:00:00Z"));
  });
});

describe("daylight saving", () => {
  it("spring forward (March 8, 2026): 1:59 AM EST is in the window, the next minute is 3:00 AM EDT and closed", () => {
    expect(dayStateAt(at("2026-03-08T06:59:00Z"), NY).lateNightDate).toBe("2026-03-07");
    expect(dateClosesAt("2026-03-07", "America/New_York")).toEqual(at("2026-03-08T07:00:00Z"));
    expect(dayStateAt(at("2026-03-08T07:00:00Z"), NY)).toEqual({
      gameDate: "2026-03-08",
      lateNightDate: null,
      closedThrough: "2026-03-07",
    });
  });

  it("fall back (November 1, 2026): both 1:30 AMs are in the window, which closes at 3:00 AM EST", () => {
    expect(dayStateAt(at("2026-11-01T05:30:00Z"), NY).lateNightDate).toBe("2026-10-31"); // 1:30 AM EDT
    expect(dayStateAt(at("2026-11-01T06:30:00Z"), NY).lateNightDate).toBe("2026-10-31"); // 1:30 AM EST
    expect(dayStateAt(at("2026-11-01T07:59:00Z"), NY).lateNightDate).toBe("2026-10-31"); // 2:59 AM EST
    expect(dateClosesAt("2026-10-31", "America/New_York")).toEqual(at("2026-11-01T08:00:00Z"));
    expect(dayStateAt(at("2026-11-01T08:00:00Z"), NY).lateNightDate).toBeNull();
  });

  it("midnight is still the day change on a daylight saving day", () => {
    expect(dayStateAt(at("2026-03-08T04:59:00Z"), NY).gameDate).toBe("2026-03-07"); // 11:59 PM EST
    expect(dayStateAt(at("2026-03-08T05:00:00Z"), NY).gameDate).toBe("2026-03-08");
    expect(dayStateAt(at("2026-11-02T04:59:00Z"), NY).gameDate).toBe("2026-11-01"); // 11:59 PM EST
    expect(dayStateAt(at("2026-11-02T05:00:00Z"), NY).gameDate).toBe("2026-11-02");
  });
});

describe("time zone changes", () => {
  it("a move west: the date doesn't go back, and the player stays on it until it comes round", () => {
    // 12:30 AM December 8 in New York is 7:30 PM December 7 in Honolulu (UTC-10).
    const now = at("2026-12-08T05:30:00Z");
    const moved = changeTimeZone(now, NY, "Pacific/Honolulu");
    expect(moved).toEqual({
      clock: { timeZone: "Pacific/Honolulu", floorDate: "2026-12-08" },
      gameDate: "2026-12-08",
      passedOver: [],
    });
    // The day that just ended closed with the move, so it never reopens.
    expect(dayStateAt(now, moved.clock)).toEqual({
      gameDate: "2026-12-08",
      lateNightDate: null,
      closedThrough: "2026-12-07",
    });
    // 11:00 PM and 12:30 AM in Honolulu: still December 8, with no question about December 7.
    expect(dayStateAt(at("2026-12-08T09:00:00Z"), moved.clock).gameDate).toBe("2026-12-08");
    expect(dayStateAt(at("2026-12-08T10:30:00Z"), moved.clock)).toEqual({
      gameDate: "2026-12-08",
      lateNightDate: null,
      closedThrough: "2026-12-07",
    });
    // The next midnight in Honolulu starts December 9, and its window names December 8.
    expect(dayStateAt(at("2026-12-09T10:30:00Z"), moved.clock)).toEqual({
      gameDate: "2026-12-09",
      lateNightDate: "2026-12-08",
      closedThrough: "2026-12-07",
    });
  });

  it("a move west on the same date closes the day before, even if the new zone is before 3:00 AM", () => {
    // 3:30 AM in New York (December 7 closed) is 12:30 AM in Los Angeles.
    const moved = changeTimeZone(at("2026-12-08T08:30:00Z"), NY, "America/Los_Angeles");
    expect(moved.gameDate).toBe("2026-12-08");
    expect(dayStateAt(at("2026-12-08T08:30:00Z"), moved.clock)).toEqual({
      gameDate: "2026-12-08",
      lateNightDate: null,
      closedThrough: "2026-12-07",
    });
  });

  it("a move east past midnight ends the day early, and the window can still name it", () => {
    // 9:30 PM December 7 in New York is 2:30 AM December 8 in London.
    const now = at("2026-12-08T02:30:00Z");
    const moved = changeTimeZone(now, NY, "Europe/London");
    expect(moved).toEqual({
      clock: { timeZone: "Europe/London", floorDate: "2026-12-07" },
      gameDate: "2026-12-08",
      passedOver: [],
    });
    expect(dayStateAt(now, moved.clock).lateNightDate).toBe("2026-12-07");
    expect(logGameDate(now, moved.clock, "YES")).toEqual({ ok: true, gameDate: "2026-12-07", lateNight: true });
    // From 3:00 AM in London, December 7 is closed.
    expect(isDateClosed("2026-12-07", at("2026-12-08T03:00:00Z"), moved.clock)).toBe(true);
  });

  it("a move far east passes over the skipped date", () => {
    // 11:30 PM December 7 in Pago Pago (UTC-11) is 12:30 AM December 9 on Kiritimati (UTC+14).
    const pagoPago: DayClock = { timeZone: "Pacific/Pago_Pago", floorDate: null };
    const now = at("2026-12-08T10:30:00Z");
    const moved = changeTimeZone(now, pagoPago, "Pacific/Kiritimati");
    expect(moved).toEqual({
      clock: { timeZone: "Pacific/Kiritimati", floorDate: "2026-12-09" },
      gameDate: "2026-12-09",
      passedOver: ["2026-12-08"],
    });
    // The window would name the skipped date, so it stays shut, and December 7 closes.
    expect(dayStateAt(now, moved.clock)).toEqual({
      gameDate: "2026-12-09",
      lateNightDate: null,
      closedThrough: "2026-12-08",
    });
    expect(logGameDate(now, moved.clock, "YES")).toEqual({ ok: true, gameDate: "2026-12-09", lateNight: false });
    // The next night's window names December 9 as usual.
    expect(dayStateAt(at("2026-12-09T10:30:00Z"), moved.clock).lateNightDate).toBe("2026-12-09");
  });

  it("changes nothing when the zone is the same", () => {
    const now = at("2026-12-08T05:30:00Z");
    expect(changeTimeZone(now, NY, "America/New_York")).toEqual({ clock: NY, gameDate: "2026-12-08", passedOver: [] });
  });

  it("refuses a zone that doesn't exist", () => {
    expect(() => changeTimeZone(at("2026-12-08T05:30:00Z"), NY, "Not/AZone")).toThrow();
  });

  it("EX-STREAK-002: hopping zones never moves the date or the closed days backward", () => {
    const zones = [
      "America/New_York",
      "Pacific/Honolulu",
      "Pacific/Kiritimati",
      "Pacific/Pago_Pago",
      "Asia/Tokyo",
      "Europe/London",
      "America/Los_Angeles",
      "Australia/Sydney",
    ];
    let seed = 7;
    const next = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    let clock: DayClock = { timeZone: zones[0], floorDate: "2026-12-01" };
    let now = at("2026-12-01T12:00:00Z").getTime();
    let last = dayStateAt(new Date(now), clock);
    const closedSoFar = new Set<GameDate>();
    for (let step = 0; step < 2000; step++) {
      now += Math.floor(next() * 6 * HOUR);
      if (next() < 0.3) clock = changeTimeZone(new Date(now), clock, zones[Math.floor(next() * zones.length)]).clock;
      const state = dayStateAt(new Date(now), clock);
      expect(state.gameDate >= last.gameDate).toBe(true);
      expect(state.closedThrough >= last.closedThrough).toBe(true);
      // A closed date never comes back as the late-night date.
      if (state.lateNightDate !== null) expect(closedSoFar.has(state.lateNightDate)).toBe(false);
      for (let d = "2026-12-01"; d <= state.closedThrough; d = shiftGameDate(d, 1)) closedSoFar.add(d);
      last = state;
    }
    // Two thousand steps of up to 6 hours: the dates kept moving.
    expect(daysBetween("2026-12-01", last.gameDate)).toBeGreaterThan(100);
  });
});

describe("daysBetween", () => {
  it("counts calendar days across months and years", () => {
    expect(daysBetween("2026-12-07", "2026-12-09")).toBe(2);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysBetween("2026-12-09", "2026-12-07")).toBe(-2);
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
  });
});

describe("isValidTimeZone", () => {
  it("accepts IANA names and rejects anything else", () => {
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("Not/AZone")).toBe(false);
  });
});

describe("buffs and debuffs", () => {
  it("ends a date at local midnight, across a clock change too", () => {
    expect(dateEndsAt("2026-12-07", "America/New_York")).toEqual(new Date("2026-12-08T05:00:00Z"));
    expect(dateEndsAt("2026-11-01", "America/New_York")).toEqual(new Date("2026-11-02T05:00:00Z"));
  });

  it("finds the player's previous date, skipping passed-over ones", () => {
    expect(previousGameDate("2026-12-01", [])).toBe("2026-11-30");
    expect(previousGameDate("2026-12-05", ["2026-12-04", "2026-12-03"])).toBe("2026-12-02");
  });
});
