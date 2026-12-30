import { describe, expect, it } from "vitest";
import {
  createLogInput,
  endDayInput,
  skipYesterdayInput,
} from "./logs";

const LOG = { activityCode: "FIT_WALK_L", amount: 15 };

describe("log input", () => {
  it("takes a yes or no to the late-night question, or neither", () => {
    expect(createLogInput.safeParse(LOG).success).toBe(true);
    expect(createLogInput.safeParse({ ...LOG, lateNight: "YES" }).success).toBe(true);
    expect(createLogInput.safeParse({ ...LOG, lateNight: "NO" }).success).toBe(true);
    expect(createLogInput.safeParse({ ...LOG, lateNight: "2026-12-07" }).success).toBe(false);
  });

  it("EX-STREAK-003: refuses a date, a time or XP from the client", () => {
    expect(createLogInput.safeParse({ ...LOG, gameDate: "2026-12-01" }).success).toBe(false);
    expect(createLogInput.safeParse({ ...LOG, loggedAt: "2026-12-01T12:00:00Z" }).success).toBe(false);
    expect(createLogInput.safeParse({ ...LOG, characterXp: 999 }).success).toBe(false);
  });
});

describe("End the day input", () => {
  it("takes a yes or no to the late-night question, or nothing", () => {
    expect(endDayInput.safeParse({}).success).toBe(true);
    expect(endDayInput.safeParse({ lateNight: "YES" }).success).toBe(true);
    expect(endDayInput.safeParse({ lateNight: "MAYBE" }).success).toBe(false);
  });

  it("EX-BACKFILL-003: refuses a date from the client", () => {
    expect(endDayInput.safeParse({ gameDate: "2026-12-01" }).success).toBe(false);
  });
});

describe("logging for another day", () => {
  const dayId = "0123456789abcdef0123456789abcdef";

  it("TC-DAY-001: names the day by its id, with or without a time", () => {
    expect(createLogInput.safeParse({ ...LOG, dayId }).success).toBe(true);
    expect(createLogInput.safeParse({ ...LOG, dayId, doneAt: "2026-12-07T13:00:00Z" }).success).toBe(true);
  });

  it("EX-BACKFILL-003: never takes a date", () => {
    expect(createLogInput.safeParse({ ...LOG, dayId: "2026-12-07" }).success).toBe(false);
    expect(createLogInput.safeParse({ ...LOG, dayId, gameDate: "2026-12-07" }).success).toBe(false);
    expect(skipYesterdayInput.safeParse({ dayId }).success).toBe(true);
    expect(skipYesterdayInput.safeParse({ gameDate: "2026-12-07" }).success).toBe(false);
  });
});
