import { describe, expect, it } from "vitest";
import { longestStreak, minutesLogged, recapDue, topSkills } from "./recaps";
import type { DayResult } from "./streaks";

describe("when a recap is saved", () => {
  it("TC-RECAP-001: once at Level 10 and once at Level 20", () => {
    expect(recapDue(9, [])).toBeNull();
    expect(recapDue(10, [])).toBe(10);
    expect(recapDue(15, [])).toBe(10);
    expect(recapDue(19, [10])).toBeNull();
    expect(recapDue(20, [10])).toBe(20);
    expect(recapDue(30, [10, 20])).toBeNull();
  });

  it("TC-RECAP-001: someone already past Level 20 gets one", () => {
    expect(recapDue(24, [])).toBe(20);
    expect(recapDue(24, [20])).toBeNull();
  });
});

describe("a recap's numbers", () => {
  it("adds up minutes and hours, and leaves out reps, pages and cups", () => {
    const logs = [
      { amount: 45, unit: "MINUTES" },
      { amount: 1.5, unit: "HOURS" },
      { amount: 20, unit: "PAGES" },
      { amount: 6, unit: "CUPS" },
    ];
    expect(minutesLogged(logs)).toBe(135);
  });

  it("finds the longest streak, which a Grace pauses and a miss ends", () => {
    expect(longestStreak(days("MMGMXMM"), null)).toBe(3);
    expect(longestStreak([], null)).toBe(0);
  });

  it("counts a streak already running at the start in full, and nothing that ended before", () => {
    // Four days, a miss, then two days before the stretch begins on the 8th.
    expect(longestStreak(days("MMMMXMMM"), "2027-01-08")).toBe(3);
    expect(longestStreak(days("MMMMXMMX"), "2027-01-08")).toBe(2);
    expect(longestStreak(days("MMMMX"), "2027-01-08")).toBe(0);
  });

  it("names the 3 skills that earned the most mastery XP", () => {
    const skills = [
      { name: "Guitar", earned: 40 },
      { name: "Reading", earned: 0 },
      { name: "Yoga", earned: 10 },
      { name: "Cooking", earned: 10 },
      { name: "Endurance", earned: 90 },
    ];
    expect(topSkills(skills).map((s) => s.name)).toEqual(["Endurance", "Guitar", "Cooking"]);
  });
});

/** Judged days from January 1st: M marked, G covered by Grace, X missed. */
function days(results: string): { gameDate: string; result: DayResult }[] {
  const kinds: Record<string, DayResult> = { M: "MARKED", G: "GRACE", X: "MISSED" };
  return [...results].map((r, i) => ({ gameDate: `2027-01-${String(i + 1).padStart(2, "0")}`, result: kinds[r] }));
}
