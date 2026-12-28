import { describe, expect, it } from "vitest";
import { attributeProgress } from "./attributes";
import { characterProgress } from "./levels";
import { attributeGain, masteryGain, questCharacterGains } from "./questGains";

const LEVEL_2 = 50; // Total XP at which Level 2 starts.
const inLevel2 = characterProgress(LEVEL_2).xpForNextLevel!;

const oneQuest = (params: { xpPaid: number; logXp: number; xpAfter: number; levelReached: number }) =>
  questCharacterGains({
    quests: [{ questId: "q", xpPaid: params.xpPaid, finishedBy: "log" }],
    logXp: new Map([["log", params.logXp]]),
    xpAfter: params.xpAfter,
    levelReached: params.levelReached,
  }).get("q")!;

describe("the bars of a finished quest", () => {
  it("TC-REWARD-001: character XP is the quest's and its log's, from where it was to where it is", () => {
    expect(oneQuest({ xpPaid: 22, logXp: 5, xpAfter: LEVEL_2 + 40, levelReached: 2 })).toEqual({
      level: 2,
      added: 27,
      into: 40,
      forNext: inLevel2,
      newInLevel: 27,
      xpOwed: 0,
    });
  });

  it("TC-REWARD-002: a level-up fills the bar of the level before it", () => {
    const gain = oneQuest({ xpPaid: 20, logXp: 5, xpAfter: LEVEL_2 + 10, levelReached: 1 });
    expect(gain).toMatchObject({ level: 1, added: 25, into: 50, forNext: 50, newInLevel: 15 });
  });

  it("quests finished by one log count its XP once, each from where the last ended", () => {
    const gains = questCharacterGains({
      quests: [
        { questId: "a", xpPaid: 10, finishedBy: "log" },
        { questId: "b", xpPaid: 20, finishedBy: "log" },
      ],
      logXp: new Map([["log", 5]]),
      xpAfter: LEVEL_2 + 35,
      levelReached: 2,
    });
    expect(gains.get("a")).toMatchObject({ added: 15, into: 15, newInLevel: 15 });
    expect(gains.get("b")).toMatchObject({ added: 20, into: 35, newInLevel: 20 });
  });

  it("XP owed is repaid before the bar moves", () => {
    expect(oneQuest({ xpPaid: 20, logXp: 0, xpAfter: 40, levelReached: 2 })).toMatchObject({ level: 2, into: 0, newInLevel: 0, xpOwed: 10 });
    expect(oneQuest({ xpPaid: 20, logXp: 0, xpAfter: 60, levelReached: 2 })).toMatchObject({ into: 10, newInLevel: 10, xpOwed: 0 });
  });

  it("at the top level the bar is full and nothing in it is new", () => {
    expect(oneQuest({ xpPaid: 20, logXp: 5, xpAfter: 1_000_000, levelReached: 30 })).toMatchObject({ level: 30, added: 25, forNext: null, newInLevel: 0 });
  });

  it("mastery starts at Mastery 1 with a skill's first log, and fills to the end when it goes up", () => {
    expect(masteryGain({ before: 0, after: 10, trainedBefore: false })).toEqual({ level: 1, added: 10, into: 10, forNext: 15, newInLevel: 10 });
    expect(masteryGain({ before: 10, after: 20, trainedBefore: true })).toEqual({ level: 1, added: 10, into: 15, forNext: 15, newInLevel: 5 });
    expect(masteryGain({ before: 16, after: 16, trainedBefore: true })).toMatchObject({ level: 2, added: 0, newInLevel: 0 });
  });

  it("an attribute's bar ends where the log left it", () => {
    const { pointsForNextLevel } = attributeProgress(0);
    expect(attributeGain({ added: 1.2, total: 2 })).toEqual({ level: 1, added: 1.2, into: 2, forNext: pointsForNextLevel, newInLevel: 1.2 });
    expect(attributeGain({ added: 1.2, total: pointsForNextLevel! + 0.2 })).toMatchObject({ level: 1, into: pointsForNextLevel, newInLevel: 1 });
  });
});
