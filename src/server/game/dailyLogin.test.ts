import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STREAK_FIRE } from "./config";
import { isLoginDue, streakFire } from "./dailyLogin";

describe("when the login screen shows", () => {
  const morning = {
    today: "2026-12-28",
    shownOn: "2026-12-27",
    firstGameDate: "2026-12-01",
    morning: true,
    askingAboutYesterday: false,
  };

  it("TC-STREAK-013: once per game day, after the question about yesterday", () => {
    expect(isLoginDue({ ...morning, askingAboutYesterday: true })).toBe(false);
    expect(isLoginDue(morning)).toBe(true);
    expect(isLoginDue({ ...morning, shownOn: "2026-12-28" })).toBe(false);
    expect(isLoginDue({ ...morning, shownOn: null })).toBe(true);
  });

  it("waits for 3:00 AM, and for a character's second day", () => {
    expect(isLoginDue({ ...morning, morning: false })).toBe(false);
    expect(isLoginDue({ ...morning, shownOn: null, firstGameDate: "2026-12-28" })).toBe(false);
  });

  it("EX-STREAK-007: a date before the one it last showed never brings it back", () => {
    expect(isLoginDue({ ...morning, shownOn: "2026-12-29" })).toBe(false);
  });
});

describe("the streak fire", () => {
  const fire = (count: number, loggedSinceJudged = false) => streakFire({ count, loggedSinceJudged });

  it("TC-STREAK-013: grows at 3, 7, 30 and 100 days", () => {
    expect([1, 2, 3, 6, 7, 29, 30, 99, 100, 250].map((days) => fire(days).stage)).toEqual([1, 1, 3, 3, 7, 7, 30, 30, 100, 100]);
  });

  it("counts the days until it grows, and stops at its brightest", () => {
    expect([1, 2, 3, 23, 30, 99].map((days) => fire(days).daysToGrow)).toEqual([2, 1, 4, 7, 70, 1]);
    expect(fire(100).daysToGrow).toBeNull();
  });

  it("TC-STREAK-013: is unlit with no streak, and a log lights the small flame", () => {
    expect(fire(0)).toEqual({ stage: null, daysToGrow: null });
    expect(fire(0, true)).toEqual({ stage: 1, daysToGrow: null });
  });

  it("is drawn with the art pack's flames, brazier and guild hall", () => {
    const read = (path: string) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
    const flames = STREAK_FIRE.stages.map((stage) => `flames/flame-day-${String(stage).padStart(3, "0")}.svg`);
    for (const file of [...flames, "scenes/brazier.svg", "scenes/brazier-logs.svg", "scenes/guild-hall-night.svg"]) {
      expect(read(`public/${file}`), file).toBe(read(`round-11-art/${file}`));
    }
  });
});
