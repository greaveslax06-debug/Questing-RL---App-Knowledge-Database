import { describe, expect, it } from "vitest";
import { MAX_STARTER_SKILLS } from "@/lib/character";
import { characterSummary, fillSkillSlot, starterSkillSlots } from "./character";
import { SLOTS } from "./config";

const CATALOG = [
  { id: "strength" },
  { id: "endurance" },
  { id: "nutrition" },
  { id: "programming" },
  { id: "reading" },
  { id: "guitar" },
];

describe("starter skills", () => {
  it("allows the form's limit to match the starter skill slots", () => {
    expect(MAX_STARTER_SKILLS).toBe(SLOTS.skillBase);
  });

  it("accepts a single starter skill in slot 0", () => {
    expect(starterSkillSlots(["guitar"], CATALOG)).toEqual({
      ok: true,
      slots: [{ slotIndex: 0, skillId: "guitar" }],
    });
  });

  it("accepts several skills from the same category, in the order chosen", () => {
    expect(starterSkillSlots(["strength", "endurance"], CATALOG)).toEqual({
      ok: true,
      slots: [
        { slotIndex: 0, skillId: "strength" },
        { slotIndex: 1, skillId: "endurance" },
      ],
    });
  });

  it("accepts five skills and refuses a sixth", () => {
    const five = ["strength", "endurance", "nutrition", "programming", "reading"];
    expect(starterSkillSlots(five, CATALOG).ok).toBe(true);
    expect(starterSkillSlots([...five, "guitar"], CATALOG)).toEqual({ ok: false, reason: "TOO_MANY" });
  });

  it("needs at least one skill", () => {
    expect(starterSkillSlots([], CATALOG)).toEqual({ ok: false, reason: "NO_SKILLS" });
  });

  it("refuses the same skill twice", () => {
    expect(starterSkillSlots(["guitar", "guitar"], CATALOG)).toEqual({ ok: false, reason: "DUPLICATE" });
  });

  it("refuses a skill that isn't in the catalog", () => {
    expect(starterSkillSlots(["made-up"], CATALOG)).toEqual({ ok: false, reason: "UNKNOWN_SKILL" });
  });
});

describe("filling an empty skill slot", () => {
  const filled = [
    { slotIndex: 0, skillId: "guitar" },
    { slotIndex: 1, skillId: "reading" },
  ];

  it("fills an empty starter slot at Level 1", () => {
    expect(fillSkillSlot({ level: 1, slotIndex: 2, skillId: "strength", filled })).toEqual({ ok: true, slotIndex: 2 });
  });

  it("refuses a slot that isn't unlocked yet", () => {
    // Level 1 has slots 0-4; the sixth slot (index 5) opens at Level 4.
    expect(fillSkillSlot({ level: 1, slotIndex: 5, skillId: "strength", filled })).toEqual({ ok: false, reason: "SLOT_LOCKED" });
    expect(fillSkillSlot({ level: 4, slotIndex: 5, skillId: "strength", filled })).toEqual({ ok: true, slotIndex: 5 });
    expect(fillSkillSlot({ level: 1, slotIndex: -1, skillId: "strength", filled })).toEqual({ ok: false, reason: "SLOT_LOCKED" });
  });

  it("refuses a slot that's already filled", () => {
    expect(fillSkillSlot({ level: 1, slotIndex: 0, skillId: "strength", filled })).toEqual({ ok: false, reason: "SLOT_FILLED" });
  });

  it("refuses a skill that's already in a slot", () => {
    expect(fillSkillSlot({ level: 1, slotIndex: 2, skillId: "reading", filled })).toEqual({ ok: false, reason: "ALREADY_SLOTTED" });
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
      xpOwed: 0,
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

  it("keeps slots unlocked at a level after a correction takes the XP below it", () => {
    // Level 4 reached at 320 XP; a correction leaves 300. The level and its slots stay.
    expect(characterSummary(300, 4)).toMatchObject({
      progress: { level: 4, xpOwed: 20 },
      standardQuestSlots: 2,
      skillSlots: 6,
    });
  });
});
