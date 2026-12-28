import { describe, expect, it } from "vitest";
import { CODEX_ENTRIES } from "./config";
import { canModifyQuests, cardsPerOffer, eliteQuestSlots, levelUnlocks, nextLevelUnlock, openCodexEntries, skillSlots, standardQuestSlots } from "./slots";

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

  it("opens Elite slots at Levels 5 and 20", () => {
    expect([1, 4, 5, 19, 20, 30].map(eliteQuestSlots)).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it("TC-QUEST-011: deals 4 cards for each offer from Level 11", () => {
    expect([1, 10, 11, 30].map(cardsPerOffer)).toEqual([3, 3, 4, 4]);
  });

  it("caps skill slots at 12", () => {
    expect(skillSlots(30)).toBe(12);
  });
});

describe("level unlocks", () => {
  const slots = (questSlots: number, skillSlots: number) => ({
    questSlots,
    eliteSlots: 0,
    skillSlots,
    offerCards: null as number | null,
    modifyQuests: false,
    statusEffects: false,
    questUpgrades: null as "NEW" | "BETTER" | null,
    title: null as "FIRST" | "HIGHER" | "FINAL" | null,
    avatarLook: false,
    recap: false,
    dailyFocus: false,
    skillUpkeep: false,
    codex: null,
  });

  const entry = (level: number) => CODEX_ENTRIES.filter((e) => e.level === level);

  it("counts what a level-up opens", () => {
    expect(levelUnlocks(1, 2)).toEqual({ questSlots: 0, eliteSlots: 0, skillSlots: 0, offerCards: null, modifyQuests: true, statusEffects: true, questUpgrades: null, title: null, avatarLook: false, recap: false, dailyFocus: false, skillUpkeep: false, codex: null });
    expect(levelUnlocks(2, 3)).toEqual(slots(1, 0));
    expect(levelUnlocks(3, 4)).toEqual(slots(0, 1));
    expect(levelUnlocks(11, 12)).toEqual({ ...slots(1, 1), codex: entry(12) });
    expect(levelUnlocks(1, 9)).toMatchObject({ dailyFocus: true, questSlots: 3, eliteSlots: 1, skillSlots: 2, offerCards: null, modifyQuests: true, statusEffects: true, questUpgrades: null, title: null, recap: false });
  });

  it("opens modifying quests at Level 2 and keeps it", () => {
    expect([1, 2, 30].map(canModifyQuests)).toEqual([false, true, true]);
  });

  it("opens an Elite slot at Level 5 and a second at Level 20", () => {
    expect(nextLevelUnlock(4, 30)).toEqual({ level: 5, ...slots(0, 0), eliteSlots: 1, codex: entry(5) });
    expect(nextLevelUnlock(19, 30)).toMatchObject({ level: 20, eliteSlots: 1, skillSlots: 1 });
    expect(levelUnlocks(4, 20).eliteSlots).toBe(2);
    expect(levelUnlocks(5, 19).eliteSlots).toBe(0);
  });

  it("names the 4th card at Level 11", () => {
    expect(nextLevelUnlock(10, 30)).toEqual({ level: 11, ...slots(0, 0), offerCards: 4, codex: entry(11) });
    expect(levelUnlocks(9, 12).offerCards).toBe(4);
    expect(levelUnlocks(11, 30).offerCards).toBeNull();
  });

  it("names quest upgrades at Level 10, and their better odds at Levels 20 and 30", () => {
    expect(nextLevelUnlock(9, 30)).toEqual({ level: 10, ...slots(0, 0), questUpgrades: "NEW", title: "FIRST", avatarLook: true, recap: true, codex: entry(10) });
    expect([19, 20, 29].map((level) => levelUnlocks(level, level + 1).questUpgrades)).toEqual(["BETTER", null, "BETTER"]);
    expect(levelUnlocks(9, 21).questUpgrades).toBe("NEW");
  });

  it("names the next level that unlocks something", () => {
    expect(nextLevelUnlock(1, 30)).toEqual({ level: 2, questSlots: 0, eliteSlots: 0, skillSlots: 0, offerCards: null, modifyQuests: true, statusEffects: true, questUpgrades: null, title: null, avatarLook: false, recap: false, dailyFocus: false, skillUpkeep: false, codex: null });
    expect(nextLevelUnlock(2, 30)).toEqual({ level: 3, ...slots(1, 0) });
    expect(nextLevelUnlock(3, 30)).toEqual({ level: 4, ...slots(0, 1) });
    expect(nextLevelUnlock(11, 30)).toEqual({ level: 12, ...slots(1, 1), codex: entry(12) });
    // Skill slots stop at 12 (Level 28); the last quest slot comes at Level 30.
    expect(nextLevelUnlock(28, 30)).toEqual({ level: 30, ...slots(1, 0), questUpgrades: "BETTER", title: "FINAL", avatarLook: true });
    expect(nextLevelUnlock(30, 30)).toBeNull();
  });

  it("brings a title at Levels 10, 20 and 30, and a recap at 10 and 20", () => {
    const brings = (from: number, to: number) => [levelUnlocks(from, to).title, levelUnlocks(from, to).recap];
    expect(brings(9, 10)).toEqual(["FIRST", true]);
    expect(brings(10, 19)).toEqual([null, false]);
    expect(brings(19, 20)).toEqual(["HIGHER", true]);
    expect(brings(29, 30)).toEqual(["FINAL", false]);
  });

  it("brings the daily focus at Level 7", () => {
    expect(nextLevelUnlock(6, 30)).toEqual({ level: 7, ...slots(0, 0), dailyFocus: true, codex: entry(7) });
    expect([levelUnlocks(5, 6), levelUnlocks(7, 8)].map((u) => u.dailyFocus)).toEqual([false, false]);
  });

  it("brings skill upkeep at Level 13", () => {
    expect(nextLevelUnlock(12, 30)).toEqual({ level: 13, ...slots(0, 0), skillUpkeep: true });
  });

  it("TC-CODEX-001: opens one Codex entry at each level from 5 to 12, and keeps them", () => {
    expect([4, 5, 6, 9, 12, 30].map((level) => openCodexEntries(level).length)).toEqual([0, 1, 2, 5, 8, 8]);
    expect(CODEX_ENTRIES.map((e) => e.level)).toEqual([5, 6, 7, 8, 9, 10, 11, 12]);
    expect(levelUnlocks(5, 6).codex).toEqual(entry(6));
    expect(levelUnlocks(4, 7).codex).toEqual([...entry(5), ...entry(6), ...entry(7)]);
    expect(levelUnlocks(12, 30).codex).toBeNull();
  });
});
