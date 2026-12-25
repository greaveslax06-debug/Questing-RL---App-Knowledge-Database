import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS, CHALLENGE_ACCEPTED, type AchievementDefinition } from "../game/config";
import { validateAchievements } from "./achievements";

const byCode = (code: string) => ACHIEVEMENTS.find((a) => a.code === code)!;

describe("the achievement catalog (docs/ACHIEVEMENT_SYSTEM.md, R3)", () => {
  it("passes validation", () => {
    expect(() => validateAchievements(ACHIEVEMENTS)).not.toThrow();
  });

  it("has the 34 decided achievements, with fixed codes in the doc's order", () => {
    // Codes are database keys: a renamed title must not change one once it's live.
    expect(ACHIEVEMENTS.map((a) => a.code)).toEqual([
      "ADVENTURER", "SEASONED_HERO", "LIVING_LEGEND",
      "SHOWING_UP", "BUILDING_MOMENTUM", "RELENTLESS", "IRON_WILL", "UNBREAKABLE", "COMEBACK_STORY",
      "CHALLENGE_ACCEPTED", "BOUNTY_HUNTER", "VETERAN_ADVENTURER", "WORLD_WALKER", "TWO_ROADS",
      "TRAILHEAD", "STRONGER_THAN_YESTERDAY", "BATTLE_HARDENED", "TITAN",
      "SANCTUARY_FOUND", "STEADY_VESSEL", "DEEP_ROOTS", "EVERGREEN",
      "AMBITIOUS", "CLIMBING_THE_LADDER", "TRUSTED_HAND", "MASTER_CRAFTSMAN",
      "STUDENT", "SCHOLAR", "SAGE", "ARCHMAGE",
      "CURIOUS_EXPLORER", "DEDICATED_PRACTITIONER", "PASSION_PURSUED", "MASTER_OF_THE_CRAFT",
    ]);
    expect(ACHIEVEMENTS.map((a) => a.sortOrder)).toEqual(ACHIEVEMENTS.map((_, i) => i + 1));
  });

  it("gives the XP in docs/XP_TABLES.md (Achievement XP)", () => {
    const xp = (codes: string[]) => codes.map((c) => byCode(c).xpReward);
    expect(xp(["CHALLENGE_ACCEPTED"])).toEqual([50]);
    expect(xp(["BOUNTY_HUNTER", "VETERAN_ADVENTURER", "WORLD_WALKER"])).toEqual([50, 250, 1000]);
    expect(xp(["TWO_ROADS"])).toEqual([50]);
    expect(xp(["SHOWING_UP", "BUILDING_MOMENTUM", "RELENTLESS", "IRON_WILL", "UNBREAKABLE"])).toEqual([25, 100, 500, 1000, 2500]);
    expect(xp(["COMEBACK_STORY"])).toEqual([250]);
    expect(xp(["ADVENTURER", "SEASONED_HERO", "LIVING_LEGEND"])).toEqual([0, 0, 0]);
  });

  it("sets each kind's target", () => {
    const targets = (kind: string) => ACHIEVEMENTS.filter((a) => a.kind === kind).map((a) => a.target);
    expect(targets("CHARACTER_LEVEL")).toEqual([10, 20, 30]);
    expect(targets("STREAK")).toEqual([3, 7, 30, 100, 365]);
    expect(targets("STREAK_COMEBACK")).toEqual([30]);
    expect(targets("QUESTS_COMPLETED")).toEqual([1, 10, 100, 1000]);
    expect(targets("BOTH_QUEST_PATHS")).toEqual([2]);
  });

  it("has the same four achievements in each category", () => {
    for (const category of ["FITNESS", "HEALTH", "CAREER", "EDUCATION", "HOBBIES"]) {
      const set = ACHIEVEMENTS.filter((a) => a.category === category);
      expect(set.map((a) => [a.kind, a.target, a.xpReward]), category).toEqual([
        ["CATEGORY_FIRST_QUEST", 1, 25],
        ["CATEGORY_MASTERY", 10, 100],
        ["CATEGORY_MASTERY", 25, 250],
        ["CATEGORY_MASTERY", 50, 500],
      ]);
    }
    expect(byCode("TRAILHEAD").description).toBe("Complete your first Fitness quest.");
    expect(byCode("SCHOLAR").description).toBe("Reach Mastery 10 in an Education skill.");
    expect(byCode("TITAN").description).toBe("Reach Mastery 50 in a Fitness skill.");
  });

  it("hides only Comeback Story", () => {
    expect(ACHIEVEMENTS.filter((a) => a.hidden).map((a) => a.code)).toEqual(["COMEBACK_STORY"]);
  });

  it("keeps Challenge Accepted as built in the slice: 1 quest, 50 XP", () => {
    expect(CHALLENGE_ACCEPTED).toMatchObject({ code: "CHALLENGE_ACCEPTED", kind: "QUESTS_COMPLETED", target: 1, xpReward: 50 });
  });
});

describe("validateAchievements", () => {
  const good: AchievementDefinition = {
    code: "TEST", title: "Test", description: "A test.", xpReward: 10,
    kind: "QUESTS_COMPLETED", target: 5, category: null, hidden: false, sortOrder: 1,
  };
  const check = (...list: Partial<AchievementDefinition>[]) =>
    () => validateAchievements(list.map((a, i) => ({ ...good, sortOrder: i + 1, ...a })));

  it("accepts a good catalog", () => {
    expect(check({})).not.toThrow();
  });

  it("rejects duplicate codes and sort orders, and badly formed codes", () => {
    expect(check({}, {})).toThrow(/duplicate code/);
    expect(check({ code: "A", sortOrder: 1 }, { code: "B", sortOrder: 1 })).toThrow(/duplicate sortOrder/);
    expect(check({ code: "not_upper" })).toThrow(/UPPER_SNAKE_CASE/);
  });

  it("rejects a missing or extra category", () => {
    expect(check({ kind: "CATEGORY_MASTERY", target: 10 })).toThrow(/needs a category/);
    expect(check({ category: "FITNESS" })).toThrow(/takes no category/);
  });

  it("rejects targets and XP the rules can't use", () => {
    expect(check({ target: 0 })).toThrow(/target must be/);
    expect(check({ xpReward: -5 })).toThrow(/xpReward/);
    expect(check({ kind: "CHARACTER_LEVEL", target: 31, xpReward: 0 })).toThrow(/level cap/);
    expect(check({ kind: "CHARACTER_LEVEL", target: 10, xpReward: 50 })).toThrow(/no XP/);
    expect(check({ kind: "CATEGORY_MASTERY", target: 51, category: "HEALTH" })).toThrow(/mastery cap/);
    expect(check({ kind: "CATEGORY_FIRST_QUEST", target: 2, category: "HEALTH" })).toThrow(/target must be 1/);
  });
});
