import { describe, expect, it } from "vitest";
import {
  dayChangeMinutes,
  gameDateAt,
  gameDayAt,
  isValidTimeZone,
  cancelSettingsChange,
  pendingState,
  planSettingsChange,
  type DaySchedule,
  type DaySettings,
} from "./gameDay";

const NY: DaySettings = { timeZone: "America/New_York", bedtime: "23:00", wakeTime: "07:00" };
const fixed = (settings: DaySettings): DaySchedule => ({ current: settings, pending: null });
const at = (iso: string) => new Date(iso);
const HOUR = 60 * 60 * 1000;

describe("dayChangeMinutes", () => {
  it("is halfway through the sleep schedule", () => {
    expect(dayChangeMinutes(NY)).toBe(3 * 60);
    expect(dayChangeMinutes({ ...NY, wakeTime: "08:00" })).toBe(3 * 60 + 30);
  });

  it("works for shift workers who sleep during the day", () => {
    expect(dayChangeMinutes({ ...NY, bedtime: "08:00", wakeTime: "16:00" })).toBe(12 * 60);
  });

  it("is 4:00 AM with no sleep schedule", () => {
    expect(dayChangeMinutes({ ...NY, bedtime: null, wakeTime: null })).toBe(4 * 60);
  });

  it("rejects malformed or zero-length schedules", () => {
    expect(() => dayChangeMinutes({ ...NY, bedtime: "25:00" })).toThrow();
    expect(() => dayChangeMinutes({ ...NY, wakeTime: "23:00" })).toThrow();
  });
});

describe("gameDayAt with fixed settings", () => {
  it("TC-STREAK-007: 2:58 AM and 3:02 AM are different game days with an 11 PM to 7 AM schedule", () => {
    // 2026-12-01 in New York is UTC-5.
    expect(gameDateAt(at("2026-12-01T07:58:00Z"), fixed(NY))).toBe("2026-11-30");
    expect(gameDateAt(at("2026-12-01T08:02:00Z"), fixed(NY))).toBe("2026-12-01");
  });

  it("uses the player's time zone, not the server's", () => {
    const tokyo = { ...NY, timeZone: "Asia/Tokyo" };
    // 2026-12-01 02:58 and 03:02 in Tokyo (UTC+9)
    expect(gameDateAt(at("2026-11-30T17:58:00Z"), fixed(tokyo))).toBe("2026-11-30");
    expect(gameDateAt(at("2026-11-30T18:02:00Z"), fixed(tokyo))).toBe("2026-12-01");
  });

  it("changes at 4:00 AM with no sleep schedule", () => {
    const none = { ...NY, bedtime: null, wakeTime: null };
    expect(gameDateAt(at("2026-12-01T08:59:59Z"), fixed(none))).toBe("2026-11-30");
    expect(gameDateAt(at("2026-12-01T09:00:00Z"), fixed(none))).toBe("2026-12-01");
  });

  it("counts a 12:30 AM log toward the evening before", () => {
    expect(gameDateAt(at("2026-12-02T05:30:00Z"), fixed(NY))).toBe("2026-12-01");
  });

  it("returns the day's start and end", () => {
    const day = gameDayAt(at("2026-12-01T15:00:00Z"), fixed(NY));
    expect(day.startsAt.toISOString()).toBe("2026-12-01T08:00:00.000Z");
    expect(day.endsAt.toISOString()).toBe("2026-12-02T08:00:00.000Z");
  });

  it("handles daylight saving days of 23 and 25 hours", () => {
    // Clocks jump forward at 2 AM on 2026-03-08, inside the game day that started at 3 AM on Mar 7.
    const spring = gameDayAt(at("2026-03-08T06:00:00Z"), fixed(NY));
    expect(spring.gameDate).toBe("2026-03-07");
    expect((spring.endsAt.getTime() - spring.startsAt.getTime()) / HOUR).toBe(23);
    expect(gameDateAt(spring.endsAt, fixed(NY))).toBe("2026-03-08");

    // Clocks fall back at 2 AM on 2026-11-01, inside the game day that started on Oct 31.
    const fall = gameDayAt(at("2026-11-01T06:00:00Z"), fixed(NY));
    expect(fall.gameDate).toBe("2026-10-31");
    expect((fall.endsAt.getTime() - fall.startsAt.getTime()) / HOUR).toBe(25);
    expect(gameDateAt(fall.endsAt, fixed(NY))).toBe("2026-11-01");
  });

  it("keeps game dates moving forward when the day change falls in a repeated hour", () => {
    // Day change at 1:30 AM; on 2026-11-01 New York repeats 1:00 to 2:00.
    const late = { ...NY, bedtime: "22:00", wakeTime: "05:00" };
    const dates = [];
    for (let t = at("2026-11-01T04:00:00Z").getTime(); t < at("2026-11-01T09:00:00Z").getTime(); t += 5 * 60 * 1000) {
      dates.push(gameDateAt(new Date(t), fixed(late)));
    }
    expect([...dates].sort()).toEqual(dates);
  });
});

describe("gameDayAt with a pending change", () => {
  // Changed at 10 AM on Dec 1 (New York); takes effect at the next day change, 3 AM Dec 2.
  const effectiveAt = at("2026-12-02T08:00:00Z");

  it("TC-STREAK-010: logs before the next day change still use the old time zone", () => {
    const schedule: DaySchedule = {
      current: NY,
      pending: { settings: { ...NY, timeZone: "America/Los_Angeles" }, effectiveAt },
    };
    // 11 AM New York on Dec 1 = 8 AM Los Angeles; still Dec 1 under the old zone.
    expect(gameDateAt(at("2026-12-01T16:00:00Z"), schedule)).toBe("2026-12-01");
    expect(gameDateAt(at("2026-12-02T07:59:00Z"), schedule)).toBe("2026-12-01");
  });

  const LA = { ...NY, timeZone: "America/Los_Angeles" };
  const CHI = { ...NY, timeZone: "America/Chicago" };
  const waitingLA: DaySchedule = { current: NY, pending: { settings: LA, effectiveAt } };
  // The first day under LA settings starts at 3 AM New York on Dec 2 and runs to 3 AM
  // Los Angeles on Dec 3 (11:00 UTC).
  const firstLADay = at("2026-12-02T20:00:00Z");
  const afterFirstLADay = at("2026-12-03T12:00:00Z");

  it("schedules a change for the next day change", () => {
    expect(planSettingsChange(at("2026-12-01T15:00:00Z"), fixed(NY), LA)).toEqual({
      action: "SCHEDULE",
      effectiveAt,
      replaces: false,
    });
  });

  it("knows whether a change is waiting, took effect today, or is settled", () => {
    expect(pendingState(at("2026-12-01T18:00:00Z"), waitingLA)).toBe("WAITING");
    expect(pendingState(firstLADay, waitingLA)).toBe("TOOK_EFFECT_TODAY");
    expect(pendingState(afterFirstLADay, waitingLA)).toBe("NONE");
    expect(pendingState(firstLADay, fixed(NY))).toBe("NONE");
  });

  it("replaces a waiting change at no cost, keeping its day change", () => {
    expect(planSettingsChange(at("2026-12-01T18:00:00Z"), waitingLA, CHI)).toEqual({
      action: "SCHEDULE",
      effectiveAt,
      replaces: true,
    });
  });

  it("cancels a waiting change when the current settings are chosen again", () => {
    expect(planSettingsChange(at("2026-12-01T18:00:00Z"), waitingLA, NY)).toEqual({ action: "CANCEL" });
    expect(cancelSettingsChange(at("2026-12-01T18:00:00Z"), waitingLA)).toEqual({ ok: true });
  });

  it("says nothing changed when the settings that would apply anyway are saved", () => {
    expect(planSettingsChange(at("2026-12-01T15:00:00Z"), fixed(NY), { ...NY })).toEqual({ action: "NOTHING_CHANGED" });
    expect(planSettingsChange(at("2026-12-01T18:00:00Z"), waitingLA, { ...LA })).toEqual({ action: "NOTHING_CHANGED" });
    expect(planSettingsChange(firstLADay, waitingLA, { ...LA })).toEqual({ action: "NOTHING_CHANGED" });
  });

  it("TC-STREAK-010: a second change on the day a change takes effect is refused", () => {
    expect(planSettingsChange(firstLADay, waitingLA, CHI)).toEqual({ action: "REFUSE", reason: "CHANGED_TODAY" });
    expect(planSettingsChange(firstLADay, waitingLA, NY)).toEqual({ action: "REFUSE", reason: "CHANGED_TODAY" });
    expect(cancelSettingsChange(firstLADay, waitingLA)).toEqual({ ok: false, reason: "ALREADY_TOOK_EFFECT" });
  });

  it("allows a new change once the first day under the last one is over", () => {
    const settled = planSettingsChange(afterFirstLADay, waitingLA, CHI);
    expect(settled).toMatchObject({ action: "SCHEDULE", replaces: false });
    // The next day change under LA settings: 3 AM Los Angeles on Dec 4.
    expect(settled.action === "SCHEDULE" && settled.effectiveAt.toISOString()).toBe("2026-12-04T11:00:00.000Z");
  });

  it("counts only changes that take effect: replacing and cancelling leave a change free", () => {
    // Saved, replaced twice and cancelled on Dec 1: nothing took effect, so Dec 2 is free.
    const dec2 = at("2026-12-02T15:00:00Z");
    expect(planSettingsChange(dec2, fixed(NY), CHI)).toMatchObject({ action: "SCHEDULE", replaces: false });
  });

  it("has nothing to cancel when no change is waiting", () => {
    expect(cancelSettingsChange(at("2026-12-01T15:00:00Z"), fixed(NY))).toEqual({ ok: false, reason: "NO_WAITING_CHANGE" });
  });

  it("refuses an unknown time zone or schedule", () => {
    const now = at("2026-12-01T15:00:00Z");
    expect(planSettingsChange(now, fixed(NY), { ...NY, timeZone: "Mars/Olympus" })).toEqual({
      action: "REFUSE",
      reason: "INVALID_SETTINGS",
    });
    expect(planSettingsChange(now, fixed(NY), { ...NY, wakeTime: "23:00" }).action).toBe("REFUSE");
  });

  it("stretches the first new day to at least 20 hours when the day change moves earlier", () => {
    // New schedule: bed 16:00, up 00:00, so the day changes at 8 PM.
    const evening = { ...NY, bedtime: "16:00", wakeTime: "00:00" };
    const schedule: DaySchedule = { current: NY, pending: { settings: evening, effectiveAt } };

    const first = gameDayAt(at("2026-12-02T12:00:00Z"), schedule);
    expect(first.gameDate).toBe("2026-12-02");
    expect(first.startsAt).toEqual(effectiveAt);
    // 8 PM Dec 2 is only 17 hours away, so the day runs to 8 PM Dec 3 (41 hours).
    expect(first.endsAt.toISOString()).toBe("2026-12-04T01:00:00.000Z");
    expect(first.pendingSettled).toBe(false);

    const next = gameDayAt(at("2026-12-04T01:00:00Z"), schedule);
    expect(next.gameDate).toBe("2026-12-03");
    expect(next.pendingSettled).toBe(true);
  });

  it("lets the first new day run longer when the day change moves later", () => {
    const later = { ...NY, bedtime: "01:00", wakeTime: "09:00" }; // day changes at 5 AM
    const schedule: DaySchedule = { current: NY, pending: { settings: later, effectiveAt } };
    const first = gameDayAt(at("2026-12-02T12:00:00Z"), schedule);
    expect(first.gameDate).toBe("2026-12-02");
    expect((first.endsAt.getTime() - first.startsAt.getTime()) / HOUR).toBe(26);
  });

  it("never repeats a game date when moving west across the date line side", () => {
    const honolulu = { ...NY, timeZone: "Pacific/Honolulu" };
    const schedule: DaySchedule = { current: NY, pending: { settings: honolulu, effectiveAt } };
    expect(gameDateAt(new Date(effectiveAt.getTime() - 1), schedule)).toBe("2026-12-01");
    const first = gameDayAt(effectiveAt, schedule);
    expect(first.gameDate).toBe("2026-12-02");
    expect((first.endsAt.getTime() - first.startsAt.getTime()) / HOUR).toBeGreaterThanOrEqual(20);
    expect(gameDateAt(first.endsAt, schedule)).toBe("2026-12-03");
  });

  it("keeps every day at least 20 hours when moving east", () => {
    const tokyo = { ...NY, timeZone: "Asia/Tokyo" };
    const schedule: DaySchedule = { current: NY, pending: { settings: tokyo, effectiveAt } };
    const first = gameDayAt(effectiveAt, schedule);
    expect((first.endsAt.getTime() - first.startsAt.getTime()) / HOUR).toBeGreaterThanOrEqual(20);
    expect(gameDateAt(first.endsAt, schedule) > first.gameDate).toBe(true);
  });
});

describe("isValidTimeZone", () => {
  it("accepts IANA names and rejects anything else", () => {
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("Not/AZone")).toBe(false);
  });
});
