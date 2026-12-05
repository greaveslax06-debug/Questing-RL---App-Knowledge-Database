import { describe, expect, it } from "vitest";
import {
  characterLevelChange,
  characterProgress,
  characterTotalXpForLevel,
  characterXpForLevel,
  skillProgress,
  skillTotalXpForLevel,
  skillXpForLevel,
} from "./levels";

// docs/XP_TABLES.md, Character Levels: [level, XP required, total XP]
const CHARACTER_TABLE: [number, number, number][] = [
  [1, 0, 0], [2, 50, 50], [3, 120, 170], [4, 150, 320], [5, 195, 515],
  [6, 240, 755], [7, 300, 1055], [8, 360, 1415], [9, 430, 1845], [10, 505, 2350],
  [11, 580, 2930], [12, 665, 3595], [13, 750, 4345], [14, 840, 5185], [15, 935, 6120],
  [16, 1035, 7155], [17, 1135, 8290], [18, 1240, 9530], [19, 1350, 10880], [20, 1460, 12340],
  [21, 1575, 13915], [22, 1695, 15610], [23, 1815, 17425], [24, 1940, 19365], [25, 2065, 21430],
  [26, 2195, 23625], [27, 2325, 25950], [28, 2460, 28410], [29, 2600, 31010], [30, 2740, 33750],
];

describe("character levels", () => {
  it("matches every row of the XP_TABLES character table", () => {
    for (const [level, required, total] of CHARACTER_TABLE) {
      expect(characterXpForLevel(level), `level ${level} required`).toBe(required);
      expect(characterTotalXpForLevel(level), `level ${level} total`).toBe(total);
    }
  });

  it("reaches each level exactly at its total XP", () => {
    for (const [level, , total] of CHARACTER_TABLE) {
      expect(characterProgress(total).level).toBe(level);
      if (level > 1) expect(characterProgress(total - 1).level).toBe(level - 1);
    }
  });

  it("TC-XP-005: 45 XP plus a 25 XP quest reaches Level 2 with 20 XP carried over", () => {
    expect(characterProgress(45).level).toBe(1);
    const after = characterProgress(45 + 25);
    expect(after.level).toBe(2);
    expect(after.xpIntoLevel).toBe(20);
    expect(after.xpForNextLevel).toBe(120);
  });

  it("TC-XP-006: a big gain crosses two levels without losing XP", () => {
    const change = characterLevelChange(40, 40 + 200);
    expect(change).toEqual({ from: 1, to: 3, change: 2 });
    expect(characterProgress(240).xpIntoLevel).toBe(70);
  });

  it("stops at Level 30 and keeps the extra XP", () => {
    const capped = characterProgress(40000);
    expect(capped).toMatchObject({ level: 30, isMaxLevel: true, xpForNextLevel: null, totalXp: 40000 });
  });

  it("never reports a level lost when a correction lowers total XP", () => {
    expect(characterLevelChange(52, 48)).toEqual({ from: 2, to: 2, change: 0 });
  });

  it("treats negative XP as zero", () => {
    expect(characterProgress(-5)).toMatchObject({ level: 1, totalXp: 0 });
  });
});

describe("skill levels", () => {
  it("matches the XP_TABLES key levels (XP for the level, total)", () => {
    const keyLevels: [number, number, number][] = [
      [2, 15, 15], [3, 17, 32], [5, 20, 70], [10, 32, 204],
      [20, 83, 768], [30, 216, 2231], [40, 561, 6024], [50, 1455, 15860],
    ];
    for (const [level, required, total] of keyLevels) {
      expect(skillXpForLevel(level), `level ${level} required`).toBe(required);
      expect(skillTotalXpForLevel(level), `level ${level} total`).toBe(total);
    }
  });

  it("is Level 0 before the first log in a slot", () => {
    expect(skillProgress(0, false).level).toBe(0);
  });

  it("TC-SKILL-007: the first Light log takes a skill to Level 1 with 5 of 15 XP", () => {
    expect(skillProgress(5, true)).toMatchObject({ level: 1, xpIntoLevel: 5, xpForNextLevel: 15 });
  });

  it("TC-SKILL-008: Level 2 at 15 total skill XP and Level 3 at 32", () => {
    expect(skillProgress(14, true).level).toBe(1);
    expect(skillProgress(15, true).level).toBe(2);
    expect(skillProgress(31, true).level).toBe(2);
    expect(skillProgress(32, true).level).toBe(3);
  });

  it("TC-SKILL-005: passing a threshold levels up and carries the overflow", () => {
    expect(skillProgress(20, true)).toMatchObject({ level: 2, xpIntoLevel: 5, xpForNextLevel: 17 });
  });

  it("TC-SKILL-006: stays at the Level 50 cap", () => {
    expect(skillProgress(15860 + 500, true)).toMatchObject({ level: 50, isMaxLevel: true, xpForNextLevel: null });
  });
});

// docs/CHARACTER_AND_MASTERY.md, Character Level: the level never goes down, and XP a
// correction takes back becomes XP owed.
describe("character level floor and XP owed", () => {
  it("keeps the level reached when total XP drops below it, and shows the XP owed", () => {
    // Level 3 at 170 XP; a correction takes 20 XP back.
    expect(characterProgress(150, 3)).toEqual({
      level: 3,
      totalXp: 150,
      xpIntoLevel: 0,
      xpForNextLevel: 150,
      isMaxLevel: false,
      xpOwed: 20,
    });
  });

  it("repays the XP owed before the bar moves toward the next level", () => {
    expect(characterProgress(165, 3)).toMatchObject({ level: 3, xpIntoLevel: 0, xpOwed: 5 });
    expect(characterProgress(170, 3)).toMatchObject({ level: 3, xpIntoLevel: 0, xpOwed: 0 });
    expect(characterProgress(182, 3)).toMatchObject({ level: 3, xpIntoLevel: 12, xpOwed: 0 });
  });

  it("owes nothing when the XP still covers the level reached", () => {
    expect(characterProgress(200, 3)).toMatchObject({ level: 3, xpIntoLevel: 30, xpOwed: 0 });
    expect(characterProgress(200, 1)).toMatchObject({ level: 3, xpOwed: 0 });
  });

  it("levels up again once the XP passes the next level, whatever was owed before", () => {
    expect(characterProgress(320, 3)).toMatchObject({ level: 4, xpIntoLevel: 0, xpOwed: 0 });
  });

  it("can owe more than one level's worth without dropping a level", () => {
    // Level 4 needs 320; everything taken back.
    expect(characterProgress(0, 4)).toMatchObject({ level: 4, xpOwed: 320, xpForNextLevel: 195 });
  });

  it("holds the level at the cap", () => {
    expect(characterProgress(30000, 30)).toMatchObject({ level: 30, isMaxLevel: true, xpForNextLevel: null, xpOwed: 3750 });
  });
});
