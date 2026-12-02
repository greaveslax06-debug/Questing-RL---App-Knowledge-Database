import { describe, expect, it } from "vitest";
import { characterSummary, starterSkillSlots, type StarterSkillChoice } from "./character";

const CATALOG = [
  { id: "strength", category: "FITNESS" },
  { id: "endurance", category: "FITNESS" },
  { id: "nutrition", category: "HEALTH" },
  { id: "programming", category: "CAREER" },
  { id: "reading", category: "EDUCATION" },
  { id: "guitar", category: "HOBBIES" },
];

const CHOICE: StarterSkillChoice = {
  FITNESS: "endurance",
  HEALTH: "nutrition",
  CAREER: "programming",
  EDUCATION: "reading",
  HOBBIES: "guitar",
};

describe("starter skills", () => {
  it("puts one skill per category in slots 0 to 4, Fitness first", () => {
    const result = starterSkillSlots(CHOICE, CATALOG);
    expect(result).toEqual({
      ok: true,
      slots: [
        { slotIndex: 0, skillId: "endurance", category: "FITNESS" },
        { slotIndex: 1, skillId: "nutrition", category: "HEALTH" },
        { slotIndex: 2, skillId: "programming", category: "CAREER" },
        { slotIndex: 3, skillId: "reading", category: "EDUCATION" },
        { slotIndex: 4, skillId: "guitar", category: "HOBBIES" },
      ],
    });
  });

  it("refuses a skill that isn't in the catalog", () => {
    expect(starterSkillSlots({ ...CHOICE, CAREER: "made-up" }, CATALOG)).toEqual({
      ok: false,
      reason: "UNKNOWN_SKILL",
      category: "CAREER",
    });
  });

  it("refuses a skill picked for the wrong category", () => {
    // Two Fitness skills: Strength sent as the Hobbies pick.
    expect(starterSkillSlots({ ...CHOICE, HOBBIES: "strength" }, CATALOG)).toEqual({
      ok: false,
      reason: "WRONG_CATEGORY",
      category: "HOBBIES",
    });
  });
});

describe("character summary", () => {
  it("TC-ACCOUNT-001: a new character is Level 1 with 0 XP, 1 quest slot and 5 skill slots", () => {
    const summary = characterSummary(0);
    expect(summary.progress).toEqual({
      level: 1,
      totalXp: 0,
      xpIntoLevel: 0,
      xpForNextLevel: 50,
      isMaxLevel: false,
    });
    expect(summary.standardQuestSlots).toBe(1);
    expect(summary.skillSlots).toBe(5);
  });

  it("TC-CHAR-003: progress shows XP into the level against the XP the next level costs", () => {
    // XP_TABLES: Level 3 at 170 total, Level 4 costs 150 more.
    expect(characterSummary(200).progress).toMatchObject({
      level: 3,
      xpIntoLevel: 30,
      xpForNextLevel: 150,
    });
    // Exactly at a threshold: the new level with nothing into it yet.
    expect(characterSummary(50).progress).toMatchObject({
      level: 2,
      xpIntoLevel: 0,
      xpForNextLevel: 120,
    });
  });

  it("adds quest and skill slots as the level rises", () => {
    // Level 3 at 170 XP: a second quest slot. Level 4 at 320 XP: a sixth skill slot.
    expect(characterSummary(170)).toMatchObject({ standardQuestSlots: 2, skillSlots: 5 });
    expect(characterSummary(320)).toMatchObject({ standardQuestSlots: 2, skillSlots: 6 });
  });
});
