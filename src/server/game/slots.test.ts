import { describe, expect, it } from "vitest";
import { nextSlotUnlock, skillSlots, slotsUnlocked, standardQuestSlots } from "./slots";

describe("slots", () => {
  it("matches the LEVEL_UNLOCKS slot table", () => {
    // [level, skill slots, Standard quest slots]
    const table: [number, number, number][] = [
      [1, 5, 1], [2, 5, 1], [3, 5, 2], [4, 6, 2], [5, 6, 2], [6, 6, 3], [7, 6, 3],
      [8, 7, 3], [9, 7, 4], [12, 8, 5], [15, 8, 6], [16, 9, 6], [18, 9, 7],
      [20, 10, 7], [21, 10, 8], [24, 11, 9], [27, 11, 10], [28, 12, 10], [30, 12, 11],
    ];
    for (const [level, skill, standard] of table) {
      expect(skillSlots(level), `skill slots at ${level}`).toBe(skill);
      expect(standardQuestSlots(level), `quest slots at ${level}`).toBe(standard);
    }
  });

  it("caps skill slots at 12", () => {
    expect(skillSlots(30)).toBe(12);
  });
});

describe("slot unlocks", () => {
  it("counts the slots a level-up opens", () => {
    expect(slotsUnlocked(1, 2)).toEqual({ questSlots: 0, skillSlots: 0 });
    expect(slotsUnlocked(2, 3)).toEqual({ questSlots: 1, skillSlots: 0 });
    expect(slotsUnlocked(3, 4)).toEqual({ questSlots: 0, skillSlots: 1 });
    expect(slotsUnlocked(11, 12)).toEqual({ questSlots: 1, skillSlots: 1 });
    expect(slotsUnlocked(1, 9)).toEqual({ questSlots: 3, skillSlots: 2 });
  });

  it("names the next level that opens a slot", () => {
    expect(nextSlotUnlock(1, 30)).toEqual({ level: 3, questSlots: 1, skillSlots: 0 });
    expect(nextSlotUnlock(3, 30)).toEqual({ level: 4, questSlots: 0, skillSlots: 1 });
    expect(nextSlotUnlock(11, 30)).toEqual({ level: 12, questSlots: 1, skillSlots: 1 });
    // Skill slots stop at 12 (Level 28); the last quest slot comes at Level 30.
    expect(nextSlotUnlock(28, 30)).toEqual({ level: 30, questSlots: 1, skillSlots: 0 });
    expect(nextSlotUnlock(30, 30)).toBeNull();
  });
});
