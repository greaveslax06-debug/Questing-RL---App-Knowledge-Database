import { describe, expect, it } from "vitest";
import { formatAmount, formatDuration, formatFraction, formatGameDate, formatProgress, formatTimeOfDay, reducedXpLine, unitName } from "./format";

describe("display formatting", () => {
  it("names amounts in their unit", () => {
    expect(formatAmount(30, "MINUTES")).toBe("30 minutes");
    expect(formatAmount(1, "SESSIONS")).toBe("1 session");
    expect(formatAmount(1.5, "LITERS")).toBe("1.5 liters");
    expect(formatAmount(0.25, "LITERS")).toBe("0.25 liters");
    expect(formatAmount(0.1 + 0.2, "LITERS")).toBe("0.3 liters");
  });

  it("names what's tired when XP is reduced", () => {
    expect(reducedXpLine("PHYSICAL", "log")).toMatch(/^Your body .* this log gave less XP/);
    expect(reducedXpLine("MENTAL", "quest")).toMatch(/^Your mind .* this quest gave less XP/);
  });

  it("shows progress toward a target, with the unit once", () => {
    expect(formatProgress(20, 30, "MINUTES")).toBe("20 of 30 minutes");
    expect(formatProgress(0.5, 1, "LITERS")).toBe("0.5 of 1 liter");
  });

  it("shows a quest's progress as a fraction", () => {
    expect(formatFraction(0, 30)).toBe("0 / 30");
    expect(formatFraction(0.5, 1)).toBe("0.5 / 1");
  });

  it("names units for labels", () => {
    expect(unitName("PAGES")).toBe("pages");
    expect(unitName("COUNT")).toBe("times");
  });

  it("shows a game date as the calendar date, whatever the browser's zone", () => {
    expect(formatGameDate("2026-12-02")).toBe("Wednesday, December 2");
  });

  it("shows times on a 12-hour clock, with noon and midnight told apart", () => {
    expect(formatTimeOfDay("00:00")).toBe("12:00 AM");
    expect(formatTimeOfDay("12:00")).toBe("12:00 PM");
    expect(formatTimeOfDay("23:30")).toBe("11:30 PM");
    expect(formatTimeOfDay("07:05")).toBe("7:05 AM");
  });
});

describe("formatDuration", () => {
  it("shows minutes under an hour, then hours", () => {
    expect([1, 45, 60, 61, 210].map(formatDuration)).toEqual(["1 minute", "45 minutes", "1 hour", "1 hour", "3.5 hours"]);
  });
});
