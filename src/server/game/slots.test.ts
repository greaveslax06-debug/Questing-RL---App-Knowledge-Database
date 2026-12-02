import { describe, expect, it } from "vitest";
import { skillSlots, standardQuestSlots } from "./slots";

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
