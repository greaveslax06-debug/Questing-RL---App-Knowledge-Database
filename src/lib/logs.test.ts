import { describe, expect, it } from "vitest";
import { createLogInput, endDayInput } from "./logs";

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
