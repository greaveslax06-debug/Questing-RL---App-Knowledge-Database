import { describe, expect, it } from "vitest";
import { warningText } from "./editWarning";
import type { EditWarningDetails } from "./types";

const nothing: EditWarningDetails = { quests: [], lowered: [], achievements: [], skills: [], streaks: [] };
const warn = (details: Partial<EditWarningDetails>) => warningText({ ...nothing, ...details });

describe("the warning before an edit takes something back", () => {
  it("TC-DAY-003: names what a streak loses", () => {
    const main = { name: null, unit: "day" as const, from: 12, to: 1, graceFor: null };
    expect(warn({ streaks: [main] })).toBe("This will take your streak from 12 days to 1. Save anyway?");
    const forged = { name: "Forged Weekly!", unit: "week" as const, from: 5, to: 0, graceFor: null };
    expect(warn({ streaks: [forged] })).toBe("This will take Forged Weekly! from 5 weeks to 0. Save anyway?");
    expect(warn({ streaks: [{ ...main, from: 1, to: 0 }] })).toContain("from 1 day to 0.");
  });

  it("TC-DAY-003: names the day a Grace would cover", () => {
    const streak = { name: null, unit: "day" as const, from: 12, to: 11, graceFor: "2026-12-07" };
    expect(warn({ streaks: [streak] })).toBe(
      "This will use one of Ilyra's Grace for Monday. This will take your streak from 12 days to 11. Save anyway?",
    );
  });

  it("names quests, achievements and mastery with their XP, before the streak", () => {
    const text = warn({
      quests: [{ activityName: "Walk", xpTakenBack: 18, outcome: "RETURNS" }],
      achievements: [{ title: "First Steps", xpTakenBack: 50 }],
      skills: [{ skillName: "Walking", from: 1, to: 0 }],
      streaks: [{ name: null, unit: "day", from: 3, to: 0, graceFor: null }],
    });
    expect(text).toBe(
      "This will undo your Walk quest and take back its 18 XP, take back the First Steps achievement and its 50 XP, and take Walking back to not started. " +
        "This will take your streak from 3 days to 0. Your level stays, and you can earn it all again. Save anyway?",
    );
  });

  it("says when a quest won't come back", () => {
    const quest = { activityName: "Gym", xpTakenBack: 90 };
    expect(warn({ quests: [{ ...quest, outcome: "SLOT_TAKEN" }] })).toContain("will close, because its slot holds a new quest. Your level stays, and you can");
    expect(warn({ quests: [{ ...quest, outcome: "TIME_UP" }] })).toBe(
      "This will undo your Gym quest and take back its 90 XP. The Gym quest will close, because its time is up. Your level stays. Save anyway?",
    );
  });
});
