import { describe, expect, it } from "vitest";
import {
  FINISH_YESTERDAY_MAX_ACTIVITIES,
  MISSED_DAY_MAX_ACTIVITIES,
  createLogInput,
  endDayInput,
  fillMissedDayInput,
  finishYesterdayInput,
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

describe("Missed Day Entry input", () => {
  const dayId = "0123456789abcdef0123456789abcdef";

  it("takes a listed day's id and that day's activities", () => {
    expect(fillMissedDayInput.safeParse({ dayId, activities: [LOG, LOG] }).success).toBe(true);
    expect(fillMissedDayInput.safeParse({ dayId, activities: [] }).success).toBe(false);
    const many = (n: number) => ({ dayId, activities: Array.from({ length: n }, () => LOG) });
    expect(fillMissedDayInput.safeParse(many(MISSED_DAY_MAX_ACTIVITIES)).success).toBe(true);
    expect(fillMissedDayInput.safeParse(many(MISSED_DAY_MAX_ACTIVITIES + 1)).success).toBe(false);
  });

  it("EX-BACKFILL-003: refuses a date from the client, in place of the id or anywhere else", () => {
    expect(fillMissedDayInput.safeParse({ dayId: "2026-12-07", activities: [LOG] }).success).toBe(false);
    expect(fillMissedDayInput.safeParse({ dayId, gameDate: "2026-12-07", activities: [LOG] }).success).toBe(false);
    expect(fillMissedDayInput.safeParse({ dayId, activities: [{ ...LOG, gameDate: "2026-12-07" }] }).success).toBe(false);
  });
});

describe("Finish yesterday input", () => {
  const dayId = "0123456789abcdef0123456789abcdef";
  const ok = (input: unknown) => finishYesterdayInput.safeParse(input).success;

  it("TC-FINISH-006: takes the day's id and up to 30 activities, or none", () => {
    expect(ok({ dayId, activities: [] })).toBe(true);
    expect(ok({ dayId, activities: [LOG, { ...LOG, doneAt: "2026-12-07T13:00:00Z" }] })).toBe(true);
    const many = (n: number) => ({ dayId, activities: Array.from({ length: n }, () => LOG) });
    expect(ok(many(FINISH_YESTERDAY_MAX_ACTIVITIES))).toBe(true);
    expect(ok(many(FINISH_YESTERDAY_MAX_ACTIVITIES + 1))).toBe(false);
  });

  it("EX-BACKFILL-003: refuses a date from the client", () => {
    expect(ok({ dayId: "2026-12-07", activities: [] })).toBe(false);
    expect(ok({ dayId, gameDate: "2026-12-07", activities: [] })).toBe(false);
    expect(ok({ dayId, activities: [{ ...LOG, gameDate: "2026-12-07" }] })).toBe(false);
    expect(skipYesterdayInput.safeParse({ dayId }).success).toBe(true);
    expect(skipYesterdayInput.safeParse({ gameDate: "2026-12-07" }).success).toBe(false);
  });
});
