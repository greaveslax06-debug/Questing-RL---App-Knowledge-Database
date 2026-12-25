import { describe, expect, it } from "vitest";
import {
  achievementBoard,
  achievementProgress,
  achievementXp,
  comebackStreak,
  madeUntrue,
  newlyEarned,
  settleAchievements,
  type AchievementFacts,
} from "./achievements";
import { ACHIEVEMENTS, type AchievementCategory } from "./config";
import { judgeDays, NEW_STREAK, type DayResult } from "./streaks";
import { shiftGameDate } from "./gameDay";
import { characterTotalXpForLevel } from "./levels";

const byCode = (code: string) => {
  const found = ACHIEVEMENTS.find((a) => a.code === code);
  if (!found) throw new Error(code);
  return found;
};

/** A brand-new character: Level 1, no streak, no quests, no mastery. */
const NEW_CHARACTER: AchievementFacts = {
  level: 1,
  streak: { count: 0, best: 0 },
  comeback: null,
  questsCompleted: 0,
  modifiedQuestsCompleted: 0,
  categoriesWithQuest: new Set(),
  bestMastery: {},
};

function facts(overrides: Partial<AchievementFacts>): AchievementFacts {
  return { ...NEW_CHARACTER, ...overrides };
}

const progress = (code: string, f: AchievementFacts) => achievementProgress(byCode(code), f);
const codes = (list: { code: string }[]) => list.map((a) => a.code);

/** Judges a pattern of days ("x" logged, "." not) from a fresh streak, for its results. */
function results(pattern: string): DayResult[] {
  const start = "2026-01-01";
  const logged = [...pattern].flatMap((c, i) => (c === "x" ? [shiftGameDate(start, i)] : []));
  return judgeDays({ state: NEW_STREAK, loggedDates: logged, from: start, to: shiftGameDate(start, pattern.length - 1) })
    .days.map((d) => d.result);
}

describe("comebackStreak", () => {
  it("is null until a streak has ended", () => {
    expect(comebackStreak([])).toBeNull();
    expect(comebackStreak(results("xxxxx"))).toBeNull();
  });

  it("needs a streak of at least 1 day to end: missed days with no streak running end nothing", () => {
    expect(comebackStreak(["MISSED", "MISSED", "MARKED", "MARKED"])).toBeNull();
  });

  it("counts the streak built after one ends", () => {
    expect(comebackStreak(results("xx.xxxx"))).toEqual({ count: 4, best: 4 });
  });

  it("lets a Grace day pause the streak, not end it", () => {
    // 3 marks earn a Grace; the next missed day uses it, so nothing has ended yet.
    expect(comebackStreak(results("xxx.xx"))).toBeNull();
    // A second missed day with no Grace left ends the streak at 5.
    expect(comebackStreak(results("xxx.xx.xxx"))).toEqual({ count: 3, best: 3 });
  });

  it("keeps the longest comeback when a later streak ends too", () => {
    expect(comebackStreak(["MARKED", "MISSED", "MARKED", "MARKED", "MARKED", "MISSED", "MARKED"])).toEqual({ count: 1, best: 3 });
  });

  it("earns Comeback Story with a new 30-day streak after one ended", () => {
    const comeback = comebackStreak(results("xx." + "x".repeat(30)));
    expect(comeback).toEqual({ count: 30, best: 30 });
    expect(progress("COMEBACK_STORY", facts({ comeback })).qualifies).toBe(true);
    // The first streak alone reaching 30 is not a comeback.
    expect(comebackStreak(results("x".repeat(30)))).toBeNull();
  });
});

describe("achievementProgress", () => {
  it("fills level achievements by level, shown from Level 2", () => {
    expect(progress("ADVENTURER", facts({ level: 7 }))).toMatchObject({ current: 7, target: 10, qualifies: false, started: true, progressKind: "level" });
    expect(progress("ADVENTURER", facts({ level: 1 })).started).toBe(false);
    expect(progress("ADVENTURER", facts({ level: 2 })).started).toBe(true);
    expect(progress("ADVENTURER", facts({ level: 10 })).qualifies).toBe(true);
    expect(progress("SEASONED_HERO", facts({ level: 12 }))).toMatchObject({ current: 12, target: 20, qualifies: false });
  });

  it("earns streak achievements by the personal best, with the bar following the current streak", () => {
    const f = facts({ streak: { count: 2, best: 7 } });
    expect(progress("BUILDING_MOMENTUM", f)).toMatchObject({ current: 2, target: 7, qualifies: true, progressKind: "streak" });
    expect(progress("RELENTLESS", f)).toMatchObject({ current: 2, target: 30, qualifies: false, started: true });
    // After a break the bar is empty, but the achievement stays on the tab.
    expect(progress("RELENTLESS", facts({ streak: { count: 0, best: 7 } }))).toMatchObject({ current: 0, started: true });
    expect(progress("SHOWING_UP", NEW_CHARACTER).started).toBe(false);
  });

  it("TC-ACH-004: shows 5/10 toward Bounty Hunter after 5 quests", () => {
    expect(progress("BOUNTY_HUNTER", facts({ questsCompleted: 5 }))).toMatchObject({ current: 5, target: 10, qualifies: false, started: true, progressKind: "quests" });
    expect(progress("BOUNTY_HUNTER", NEW_CHARACTER).started).toBe(false);
  });

  it("earns Challenge Accepted with the first quest", () => {
    expect(progress("CHALLENGE_ACCEPTED", facts({ questsCompleted: 1 })).qualifies).toBe(true);
    expect(progress("CHALLENGE_ACCEPTED", NEW_CHARACTER).qualifies).toBe(false);
  });

  it("earns Two Roads with one quest as dealt and one modified, in either order", () => {
    const twoRoads = (questsCompleted: number, modifiedQuestsCompleted: number) =>
      progress("TWO_ROADS", facts({ questsCompleted, modifiedQuestsCompleted }));
    expect(twoRoads(0, 0)).toMatchObject({ current: 0, target: 2, started: false, qualifies: false });
    expect(twoRoads(5, 0)).toMatchObject({ current: 1, started: true, qualifies: false, progressKind: "quests" });
    expect(twoRoads(5, 5)).toMatchObject({ current: 1, started: true, qualifies: false });
    expect(twoRoads(2, 1)).toMatchObject({ current: 2, qualifies: true });
  });

  it("earns a category's first-quest achievement only in that category", () => {
    const f = facts({ questsCompleted: 1, categoriesWithQuest: new Set<AchievementCategory>(["FITNESS"]) });
    expect(progress("TRAILHEAD", f)).toMatchObject({ current: 1, target: 1, qualifies: true });
    expect(progress("SANCTUARY_FOUND", f)).toMatchObject({ current: 0, qualifies: false, started: false });
  });

  it("fills mastery achievements by the category's best skill (13/25, 13/50)", () => {
    const f = facts({ bestMastery: { FITNESS: 13 } });
    expect(progress("STRONGER_THAN_YESTERDAY", f)).toMatchObject({ current: 10, target: 10, qualifies: true, progressKind: "mastery" });
    expect(progress("BATTLE_HARDENED", f)).toMatchObject({ current: 13, target: 25, qualifies: false, started: true });
    expect(progress("TITAN", f)).toMatchObject({ current: 13, target: 50, qualifies: false });
    expect(progress("STEADY_VESSEL", f)).toMatchObject({ current: 0, started: false });
  });

  it("never shows more than the target", () => {
    expect(progress("SHOWING_UP", facts({ streak: { count: 40, best: 40 } })).current).toBe(3);
    expect(progress("ADVENTURER", facts({ level: 30 })).current).toBe(10);
  });
});

describe("newlyEarned", () => {
  // An existing character when R3 goes live: Level 12, a best streak of 7 (now 2),
  // 3 quests in Fitness and Health, Fitness mastery 10.
  const existing = facts({
    level: 12,
    streak: { count: 2, best: 7 },
    questsCompleted: 3,
    categoriesWithQuest: new Set<AchievementCategory>(["FITNESS", "HEALTH"]),
    bestMastery: { FITNESS: 10, HEALTH: 4 },
  });

  it("backfills everything an existing character already qualifies for, in catalog order", () => {
    expect(codes(newlyEarned(ACHIEVEMENTS, existing, new Set(["CHALLENGE_ACCEPTED"])))).toEqual([
      "ADVENTURER",
      "SHOWING_UP",
      "BUILDING_MOMENTUM",
      "TRAILHEAD",
      "STRONGER_THAN_YESTERDAY",
      "SANCTUARY_FOUND",
    ]);
  });

  it("TC-ACH-005: never earns an achievement twice", () => {
    const first = newlyEarned(ACHIEVEMENTS, existing, new Set());
    const again = newlyEarned(ACHIEVEMENTS, existing, new Set(codes(first)));
    expect(again).toEqual([]);
  });

  it("earns nothing for a new character", () => {
    expect(newlyEarned(ACHIEVEMENTS, NEW_CHARACTER, new Set())).toEqual([]);
  });

  it("adds up the XP of achievements earned together (level achievements give none)", () => {
    const earned = newlyEarned(ACHIEVEMENTS, existing, new Set(["CHALLENGE_ACCEPTED"]));
    // Adventurer 0 + Showing Up 25 + Building Momentum 100 + Trailhead 25 + Stronger Than Yesterday 100 + Sanctuary Found 25
    expect(achievementXp(earned)).toBe(275);
  });
});

describe("achievementBoard", () => {
  const f = facts({
    level: 7,
    streak: { count: 2, best: 4 },
    comeback: { count: 2, best: 2 },
    questsCompleted: 5,
    categoriesWithQuest: new Set<AchievementCategory>(["FITNESS"]),
    bestMastery: { FITNESS: 13 },
  });
  const unlocks = [
    { code: "CHALLENGE_ACCEPTED", unlockedAt: new Date("2026-12-02T17:00:00Z") },
    { code: "TRAILHEAD", unlockedAt: new Date("2026-12-08T10:00:00Z") },
    { code: "SHOWING_UP", unlockedAt: new Date("2026-12-08T10:00:00Z") },
    { code: "STRONGER_THAN_YESTERDAY", unlockedAt: new Date("2026-12-05T09:00:00Z") },
  ];
  const board = achievementBoard(ACHIEVEMENTS, f, unlocks);

  it("shows started achievements only, closest to finished first", () => {
    expect(board.inProgress.map((p) => `${p.code} ${p.current}/${p.target}`)).toEqual([
      "ADVENTURER 7/10",
      "BATTLE_HARDENED 13/25",
      "BOUNTY_HUNTER 5/10",
      "TWO_ROADS 1/2",
      "SEASONED_HERO 7/20",
      "BUILDING_MOMENTUM 2/7",
      "TITAN 13/50",
      "LIVING_LEGEND 7/30",
      "RELENTLESS 2/30",
      "VETERAN_ADVENTURER 5/100",
      "IRON_WILL 2/100",
      "UNBREAKABLE 2/365",
      "WORLD_WALKER 5/1000",
    ]);
  });

  it("keeps the catalog's order between equal progress", () => {
    // Adventurer 5/10 and Bounty Hunter 5/10 are both half done: the catalog lists Adventurer first.
    const tie = achievementBoard(ACHIEVEMENTS, facts({ level: 5, questsCompleted: 5 }), [
      { code: "CHALLENGE_ACCEPTED", unlockedAt: new Date("2026-12-02T17:00:00Z") },
    ]);
    expect(tie.inProgress.slice(0, 2).map((p) => p.code)).toEqual(["ADVENTURER", "BOUNTY_HUNTER"]);
  });

  it("hides a hidden achievement until it's earned", () => {
    expect(codes(board.inProgress)).not.toContain("COMEBACK_STORY");
    const earnedIt = achievementBoard(ACHIEVEMENTS, f, [{ code: "COMEBACK_STORY", unlockedAt: new Date("2026-12-09T00:00:00Z") }]);
    expect(codes(earnedIt.earned)).toEqual(["COMEBACK_STORY"]);
  });

  it("lists earned achievements apart, newest first, with their dates", () => {
    expect(board.earned.map((e) => [e.code, e.unlockedAt.toISOString().slice(0, 10)])).toEqual([
      ["SHOWING_UP", "2026-12-08"],
      ["TRAILHEAD", "2026-12-08"],
      ["STRONGER_THAN_YESTERDAY", "2026-12-05"],
      ["CHALLENGE_ACCEPTED", "2026-12-02"],
    ]);
    expect(codes(board.inProgress)).not.toContain("SHOWING_UP");
  });

  it("shows a new character nothing", () => {
    expect(achievementBoard(ACHIEVEMENTS, NEW_CHARACTER, [])).toEqual({ inProgress: [], earned: [] });
  });
});

describe("settleAchievements", () => {
  it("TC-ACH-002: the first quest unlocks Challenge Accepted, and its XP comes before the level check", () => {
    // The smallest first quest: a 2 XP Short walk log plus a 10 XP quest, from 0 XP.
    const result = settleAchievements({
      catalog: ACHIEVEMENTS,
      facts: { ...NEW_CHARACTER, questsCompleted: 1, categoriesWithQuest: new Set<AchievementCategory>(["FITNESS"]) },
      unlocked: new Set(),
      characterXp: 12,
      levelReached: 1,
    });
    expect(codes(result.earned)).toEqual(["CHALLENGE_ACCEPTED", "TRAILHEAD"]);
    expect(result.xp).toBe(75);
    expect(result.characterXpAfter).toBe(87);
    expect(result.level).toBe(2); // docs/XP_TABLES.md: the first quest always reaches Level 2.
  });

  it("unlocks a level achievement when an achievement's own XP reaches the level", () => {
    const justShort = characterTotalXpForLevel(10) - 50;
    const result = settleAchievements({
      catalog: ACHIEVEMENTS,
      facts: { ...NEW_CHARACTER, streak: { count: 7, best: 7 } },
      unlocked: new Set(["SHOWING_UP"]),
      characterXp: justShort,
      levelReached: 9,
    });
    expect(codes(result.earned)).toEqual(["BUILDING_MOMENTUM", "ADVENTURER"]);
    expect(result.xp).toBe(100); // Adventurer adds nothing.
    expect(result.level).toBe(10);
  });

  it("uses the level reached, so XP owed doesn't hold back a level achievement", () => {
    const result = settleAchievements({
      catalog: ACHIEVEMENTS,
      facts: NEW_CHARACTER,
      unlocked: new Set(),
      characterXp: characterTotalXpForLevel(10) - 5,
      levelReached: 10,
    });
    expect(codes(result.earned)).toEqual(["ADVENTURER"]);
    expect(result.xp).toBe(0);
  });

  it("earns nothing twice and adds no XP when nothing is new", () => {
    const result = settleAchievements({
      catalog: ACHIEVEMENTS,
      facts: { ...NEW_CHARACTER, questsCompleted: 3 },
      unlocked: new Set(["CHALLENGE_ACCEPTED"]),
      characterXp: 140,
      levelReached: 2,
    });
    expect(result).toEqual({ earned: [], xp: 0, characterXpAfter: 140, level: 2 });
  });
});

describe("madeUntrue: achievements a log edit takes back", () => {
  const all = new Set(ACHIEVEMENTS.map((a) => a.code));
  const before = facts({
    level: 10,
    streak: { count: 7, best: 7 },
    questsCompleted: 1,
    categoriesWithQuest: new Set<AchievementCategory>(["FITNESS"]),
    bestMastery: { FITNESS: 10, HOBBIES: 25 },
  });
  const kinds = (after: AchievementFacts, held: ReadonlySet<string> = all) =>
    madeUntrue(ACHIEVEMENTS, before, after, held).map((a) => [a.kind, a.category, a.target]);

  it("takes back quest and category achievements when the only completed quest is undone", () => {
    const after = { ...before, questsCompleted: 0, categoriesWithQuest: new Set<AchievementCategory>() };
    expect(kinds(after)).toEqual(
      expect.arrayContaining([["QUESTS_COMPLETED", null, 1], ["CATEGORY_FIRST_QUEST", "FITNESS", 1]]),
    );
    expect(kinds(after)).toHaveLength(2);
  });

  it("takes back a mastery achievement when the category's best mastery drops below its target", () => {
    expect(kinds({ ...before, bestMastery: { FITNESS: 9, HOBBIES: 25 } })).toEqual([["CATEGORY_MASTERY", "FITNESS", 10]]);
    expect(kinds({ ...before, bestMastery: { FITNESS: 10, HOBBIES: 24 } })).toEqual([["CATEGORY_MASTERY", "HOBBIES", 25]]);
  });

  it("takes back Two Roads when no modified quest is left", () => {
    const both = facts({ questsCompleted: 2, modifiedQuestsCompleted: 1 });
    const after = facts({ questsCompleted: 1 });
    expect(madeUntrue(ACHIEVEMENTS, both, after, all).map((a) => a.kind)).toEqual(["BOTH_QUEST_PATHS"]);
  });

  it("leaves levels, streaks, what isn't held and what the edit didn't change", () => {
    expect(kinds({ ...before, level: 1 })).toEqual([]);
    expect(kinds({ ...before, questsCompleted: 0 }, new Set())).toEqual([]);
    expect(kinds(before)).toEqual([]); // Holding one that was already untrue isn't this edit's doing.
  });
});
