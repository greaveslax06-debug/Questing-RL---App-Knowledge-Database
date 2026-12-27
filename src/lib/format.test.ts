import { describe, expect, it } from "vitest";
import { activityBaseName, amountDone, formatAmount, formatDuration, formatFraction, formatGameDate, formatProgress, formatQuestTarget, formatTimeLeft, formatTimeOfDay, nameBesideAmount, questKindName, reducedXpLine, unitName, withRelated } from "./format";

describe("display formatting", () => {
  it("names amounts in their unit", () => {
    expect(formatAmount(30, "MINUTES")).toBe("30 minutes");
    expect(formatAmount(1, "SESSIONS")).toBe("1 session");
    expect(formatAmount(1.5, "CUPS")).toBe("1.5 cups");
    expect(formatAmount(1, "CUPS")).toBe("1 cup");
    expect(formatAmount(0.1 + 0.2, "CUPS")).toBe("0.3 cups");
  });

  it("says what each kind of quest asks for", () => {
    const target = (kind: "STANDARD" | "ELITE", targetAmount: number, unit: string, sessions: number | null) =>
      formatQuestTarget({ kind, targetAmount, unit, sessions });
    expect(target("STANDARD", 30, "MINUTES", null)).toBe("30 minutes");
    expect(target("ELITE", 30, "MINUTES", 3)).toBe("3 sessions of 30 minutes");
    expect(target("ELITE", 240, "MINUTES", 1)).toBe("240 minutes in one day");
    expect(target("ELITE", 120, "MINUTES", null)).toBe("120 minutes in all");
    expect(target("ELITE", 1, "COUNT", 5)).toBe("5 sessions, one a day");
    expect(target("ELITE", 1, "COUNT", 1)).toBe("1 session");
  });

  it("names a quest by its kind and rarity, and what an upgrade added", () => {
    expect(questKindName({ kind: "STANDARD", rarity: "COMMON" })).toBe("Quest");
    expect(questKindName({ kind: "ELITE", rarity: "COMMON" })).toBe("Elite quest");
    expect(questKindName({ kind: "STANDARD", rarity: "UNCOMMON" })).toBe("Uncommon quest");
    expect(questKindName({ kind: "ELITE", rarity: "EPIC" })).toBe("Epic Elite quest");
    expect(withRelated(["Stretching - Quick stretch", "Yoga - Short flow"])).toBe("with Stretching and Yoga");
    expect(withRelated([])).toBeNull();
  });

  it("shows an activity without its version", () => {
    expect(activityBaseName("Gym - Light session")).toBe("Gym");
    expect(activityBaseName("Restorative sleep")).toBe("Restorative sleep");
  });

  it("drops a version that only names an amount in the activity's unit, beside the real amount", () => {
    expect(nameBesideAmount("Water - 2 cups", "CUPS")).toBe("Water");
    expect(nameBesideAmount("Push-ups - 30 reps", "REPS")).toBe("Push-ups");
    // Anything else says more than the amount does.
    expect(nameBesideAmount("Gym - Light session", "MINUTES")).toBe("Gym - Light session");
    expect(nameBesideAmount("Vegetables - 2 servings", "COUNT")).toBe("Vegetables - 2 servings");
    expect(nameBesideAmount("Caffeine cutoff - None after 3 PM", "COUNT")).toBe("Caffeine cutoff - None after 3 PM");
  });

  it("says what was done without naming two different amounts", () => {
    expect(amountDone("Gym - Full session", 50, "MINUTES")).toEqual({ name: "Gym - Full session", amount: "50 minutes" });
    expect(amountDone("Vegetables - 2 servings", 3, "COUNT")).toEqual({ name: "Vegetables", amount: "3 servings" });
    expect(amountDone("Vegetables - 2 servings", 1, "COUNT")).toEqual({ name: "Vegetables", amount: "1 serving" });
    expect(amountDone("Water - 2 cups", 4.2, "CUPS")).toEqual({ name: "Water", amount: "4.2 cups" });
    expect(amountDone("Caffeine cutoff - None after 3 PM", 1, "COUNT")).toEqual({
      name: "Caffeine cutoff - None after 3 PM",
      amount: "1 time",
    });
  });

  it("names what's tired when XP is reduced", () => {
    expect(reducedXpLine("PHYSICAL", "log")).toMatch(/^Your body .* this log gave less XP/);
    expect(reducedXpLine("MENTAL", "quest")).toMatch(/^Your mind .* this quest gave less XP/);
  });

  it("shows progress toward a target, with the unit once", () => {
    expect(formatProgress(20, 30, "MINUTES")).toBe("20 of 30 minutes");
    expect(formatProgress(0.5, 1, "CUPS")).toBe("0.5 of 1 cup");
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

describe("formatTimeLeft", () => {
  it("shows whole hours and minutes, and never 0", () => {
    const left = (minutes: number) => formatTimeLeft(minutes * 60_000);
    expect([200.5, 60, 45, 0.2].map(left)).toEqual(["3 h 20 min left", "1 h left", "45 min left", "1 min left"]);
  });
});
