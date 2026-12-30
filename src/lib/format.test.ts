import { describe, expect, it } from "vitest";
import { activityBaseName, formatAmount, formatCounter, formatDuration, formatFraction, formatGameDate, formatProgress, formatTimeLeft, formatTimeOfDay, formatWeekday, howOften, questKindName, reducedXp, shownActivity, unitName, whatToDo, withRelated } from "./format";

describe("display formatting", () => {
  it("names amounts in their unit", () => {
    expect(formatAmount(30, "MINUTES")).toBe("30 minutes");
    expect(formatAmount(1, "SESSIONS")).toBe("1 session");
    expect(formatAmount(1.5, "CUPS")).toBe("1.5 cups");
    expect(formatAmount(1, "CUPS")).toBe("1 cup");
    expect(formatAmount(0.1 + 0.2, "CUPS")).toBe("0.3 cups");
  });

  it("says what to do and how much", () => {
    const does = (activityName: string, targetAmount: number, unit: string) => whatToDo({ activityName, targetAmount, unit });
    expect(does("Run", 30, "MINUTES")).toBe("Run for 30 minutes");
    expect(does("Phone-free", 1, "HOURS")).toBe("Phone-free for 1 hour");
    expect(does("Water", 6, "CUPS")).toBe("Water: 6 cups");
    expect(does("Golf - Driving range", 45, "MINUTES")).toBe("Golf - Driving range for 45 minutes");
    expect(does("Networking - Send a message", 1, "COUNT")).toBe("Networking - Send a message");
    expect(does("Networking - Send a message", 2, "COUNT")).toBe("Networking - Send a message: 2 times");
    expect(does("Priorities - Finish three top priorities", 3, "COUNT")).toBe("Priorities - Finish three top priorities");
  });

  it("counts a quest's progress for its row in the quest log", () => {
    expect(formatCounter(20, 30, "MINUTES")).toBe("20 / 30 min");
    expect(formatCounter(0.5, 1, "HOURS")).toBe("0.5 / 1 h");
    expect(formatCounter(2, 6, "CUPS")).toBe("2 / 6 cups");
    expect(formatCounter(2, 3, "SESSIONS")).toBe("2 / 3");
    expect(formatCounter(0, 1, "COUNT")).toBe("0 / 1");
  });

  it("says how often an Elite quest asks for it", () => {
    expect(howOften({ kind: "STANDARD", sessions: null })).toBeNull();
    expect(howOften({ kind: "ELITE", sessions: 3 })).toBe("3 sessions, one a day");
    expect(howOften({ kind: "ELITE", sessions: 1 })).toBe("In one day");
    expect(howOften({ kind: "ELITE", sessions: null })).toBe("Adds up across days");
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

  it("shows an activity's action only when its versions are different ones, and counts in its own word", () => {
    const shown = (name: string, unit: string, versionsDifferBy: "AMOUNT" | "KIND" = "AMOUNT") => {
      const { activityName, unit: counted } = shownActivity({ name, unit, versionsDifferBy });
      return [activityName, formatAmount(2, counted), formatAmount(1, counted)];
    };
    expect(shown("Gym - Light session", "MINUTES")).toEqual(["Gym", "2 minutes", "1 minute"]);
    expect(shown("Water - 2 cups", "CUPS")).toEqual(["Water", "2 cups", "1 cup"]);
    expect(shown("Home cooking - 1 meal", "COUNT")).toEqual(["Home cooking", "2 meals", "1 meal"]);
    expect(shown("Vegetables - 2 servings", "COUNT")).toEqual(["Vegetables", "2 servings", "1 serving"]);
    expect(shown("Golf - Driving range", "MINUTES", "KIND")).toEqual(["Golf - Driving range", "2 minutes", "1 minute"]);
    expect(shown("Caffeine cutoff - None after 3 PM", "COUNT", "KIND")[0]).toBe("Caffeine cutoff - None after 3 PM");
  });

  it("names what's tired when XP is reduced", () => {
    expect(reducedXp("PHYSICAL", "logs").line).toBe("Less XP: your body needs rest");
    expect(reducedXp("PHYSICAL", "logs").why).toMatch(/^Your body .* some of these logs gave less XP/);
    expect(reducedXp("MENTAL", "quest").line).toBe("Less XP: your mind needs rest");
    expect(reducedXp("MENTAL", "quest").why).toMatch(/^Your mind .* this quest gave less XP/);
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
    expect(formatWeekday("2026-12-02")).toBe("Wednesday");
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
