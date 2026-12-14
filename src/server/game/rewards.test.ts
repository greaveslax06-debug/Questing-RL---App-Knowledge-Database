import { describe, expect, it } from "vitest";
import { newLogXp, progressEvents, quickPicks, recalculateDay, type StoredDayLog } from "./rewards";

const ZERO = { rewarded: false, characterXpAwarded: 0, skillXpAwarded: 0 };

let nextId = 0;
function log(
  activityGroup: string,
  opts: { stored?: StoredDayLog["stored"]; deleted?: boolean; skillSlotted?: boolean; skillId?: string; multiplier?: number } = {},
): StoredDayLog {
  return {
    id: `log${++nextId}`,
    activityGroup,
    characterXp: 2,
    skillXp: 5,
    skillSlotted: opts.skillSlotted ?? true,
    skillId: opts.skillId ?? "endurance",
    multiplier: opts.multiplier ?? 1,
    deleted: opts.deleted ?? false,
    stored: opts.stored ?? ZERO,
  };
}
const PAID = { rewarded: true, characterXpAwarded: 2, skillXpAwarded: 5 };

describe("recalculateDay", () => {
  it("rewards a new log and reports the XP it adds", () => {
    const fresh = log("FIT_WALK");
    const result = recalculateDay([log("FIT_STRETCH", { stored: PAID }), fresh]);
    expect(result.updates).toEqual([{ id: fresh.id, reward: PAID }]);
    expect(result.characterXpDelta).toBe(2);
    expect(result.skillXpDelta.get("endurance")).toBe(5);
  });

  it("gives a third log of the same activity nothing", () => {
    const third = log("FIT_WALK");
    const result = recalculateDay([log("FIT_WALK", { stored: PAID }), log("FIT_WALK", { stored: PAID }), third]);
    expect(result.updates).toEqual([]); // Stored as nothing already, and stays nothing.
    expect(result.characterXpDelta).toBe(0);
  });

  it("takes back a deleted log's XP and lets a later log into the rewarded two", () => {
    const first = log("FIT_WALK", { stored: PAID, deleted: true });
    const second = log("FIT_WALK", { stored: PAID });
    const third = log("FIT_WALK", { stored: ZERO });
    const result = recalculateDay([first, second, third]);
    expect(result.updates).toEqual([
      { id: first.id, reward: ZERO },
      { id: third.id, reward: PAID },
    ]);
    expect(result.characterXpDelta).toBe(0);
    expect(result.skillXpDelta.size).toBe(0);
  });

  it("takes back XP when the only log is deleted", () => {
    const result = recalculateDay([log("FIT_WALK", { stored: PAID, deleted: true })]);
    expect(result.characterXpDelta).toBe(-2);
    expect(result.skillXpDelta.get("endurance")).toBe(-5);
  });

  it("changes nothing when the stored rewards are already right", () => {
    const result = recalculateDay([log("FIT_WALK", { stored: PAID }), log("FIT_GYM", { stored: PAID })]);
    expect(result).toEqual({ updates: [], characterXpDelta: 0, skillXpDelta: new Map() });
  });

  it("gives no skill XP to a log made while its skill wasn't slotted", () => {
    const result = recalculateDay([log("HOB_PHOTO", { skillSlotted: false, skillId: "photography" })]);
    expect(result.characterXpDelta).toBe(2);
    expect(result.skillXpDelta.size).toBe(0);
  });
});

describe("recalculateDay with diminishing returns", () => {
  it("works later logs out again when a correction makes the pool fuller before them", () => {
    const corrected = log("FIT_GYM", { stored: PAID });
    const later = log("FIT_WALK", { stored: PAID, multiplier: 0.5 });
    const result = recalculateDay([corrected, later]);
    expect(result.updates).toEqual([{ id: later.id, reward: { rewarded: true, characterXpAwarded: 1, skillXpAwarded: 3 } }]);
    expect(result.characterXpDelta).toBe(-1);
    expect(result.skillXpDelta.get("endurance")).toBe(-2);
  });
});

describe("newLogXp", () => {
  it("EX-BACKFILL-004: splits a missed-day entry's XP between its logs, within limits shared with the day's own", () => {
    const entry = [log("FIT_WALK"), log("FIT_WALK"), log("FIT_GYM")];
    const recalc = recalculateDay([log("FIT_WALK", { stored: PAID }), ...entry]);
    expect(newLogXp(recalc, entry.map((l) => l.id)).map((s) => s.amount)).toEqual([2, 0, 2]);
    expect(recalc.characterXpDelta).toBe(4);
  });

  it("still adds up when a log saved second sorts before one already rewarded", () => {
    // Two requests at once: the earlier-timed walk was saved last and takes the last rewarded place.
    const late = log("FIT_WALK");
    const recalc = recalculateDay([log("FIT_WALK", { stored: PAID }), late, log("FIT_WALK", { stored: PAID })]);
    expect(recalc.characterXpDelta).toBe(0);
    expect(newLogXp(recalc, [late.id])).toEqual([{ logId: late.id, amount: 0 }]);
  });
});

describe("progressEvents", () => {
  const skill = { skillId: "mobility", skillName: "Mobility" };

  it("TC-SKILL-007: the first log of a slotted skill is a New skill moment, not a level-up", () => {
    const { events, masteryLoss } = progressEvents({
      levelReached: 1,
      characterXpBefore: 0,
      characterXpAfter: 2,
      skills: [{ ...skill, xpBefore: 0, xpAfter: 5, unlockedBefore: false, unlockedAfter: true }],
    });
    expect(events).toEqual([
      { type: "XP_GAINED", amount: 2 },
      { type: "NEW_SKILL", skillId: "mobility", skillName: "Mobility" },
    ]);
    expect(masteryLoss).toBeNull();
  });

  it("TC-SKILL-008: reports skill level-ups at 15 and 32 total skill XP", () => {
    const toTwo = progressEvents({
      levelReached: 1,
      characterXpBefore: 10,
      characterXpAfter: 10,
      skills: [{ ...skill, xpBefore: 10, xpAfter: 15, unlockedBefore: true, unlockedAfter: true }],
    });
    expect(toTwo.events).toEqual([{ type: "SKILL_LEVEL_UP", ...skill, from: 1, to: 2 }]);
    const toThree = progressEvents({
      levelReached: 1,
      characterXpBefore: 10,
      characterXpAfter: 10,
      skills: [{ ...skill, xpBefore: 30, xpAfter: 32, unlockedBefore: true, unlockedAfter: true }],
    });
    expect(toThree.events).toEqual([{ type: "SKILL_LEVEL_UP", ...skill, from: 2, to: 3 }]);
  });

  it("reports a character level-up", () => {
    const { events } = progressEvents({ levelReached: 1, characterXpBefore: 48, characterXpAfter: 51, skills: [] });
    expect(events).toEqual([
      { type: "XP_GAINED", amount: 3 },
      { type: "LEVEL_UP", from: 1, to: 2, unlocks: { questSlots: 0, skillSlots: 0 } },
    ]);
  });

  it("flags mastery a correction would take away, but never the character level", () => {
    const { events, levelReached, masteryLoss } = progressEvents({
      levelReached: 2,
      characterXpBefore: 51,
      characterXpAfter: 48,
      skills: [{ ...skill, xpBefore: 5, xpAfter: 0, unlockedBefore: true, unlockedAfter: false }],
    });
    expect(events).toEqual([]);
    expect(levelReached).toBe(2);
    expect(masteryLoss).toEqual({ skills: [{ ...skill, from: 1, to: 0 }] });
  });

  it("asks nothing when a correction only takes back character XP", () => {
    const result = progressEvents({ levelReached: 2, characterXpBefore: 51, characterXpAfter: 48, skills: [] });
    expect(result).toEqual({ events: [], levelReached: 2, masteryLoss: null });
  });

  it("repays XP owed before a level-up, and levels up from the level held", () => {
    // Level 2 held at 45 XP (5 owed). 130 more XP reaches 175: Level 3 needs 170.
    const { events, levelReached } = progressEvents({
      levelReached: 2,
      characterXpBefore: 45,
      characterXpAfter: 175,
      skills: [],
    });
    expect(events).toEqual([
      { type: "XP_GAINED", amount: 130 },
      { type: "LEVEL_UP", from: 2, to: 3, unlocks: { questSlots: 1, skillSlots: 0 } },
    ]);
    expect(levelReached).toBe(3);
  });

  it("gives no second level-up moment for a level already reached", () => {
    // Level 2 was reached, a correction took the XP below it, and a new log earns it back.
    const { events, levelReached } = progressEvents({ levelReached: 2, characterXpBefore: 48, characterXpAfter: 52, skills: [] });
    expect(events).toEqual([{ type: "XP_GAINED", amount: 4 }]);
    expect(levelReached).toBe(2);
  });
});

describe("quickPicks", () => {
  const at = (minutes: number) => new Date(Date.UTC(2026, 11, 2, 12, minutes));

  it("starts a new player with the catalog defaults", () => {
    expect(quickPicks({ questCodes: [], history: [], defaults: ["FIT_WALK_L", "FIT_GYM_L"], count: 8 })).toEqual([
      "FIT_WALK_L",
      "FIT_GYM_L",
    ]);
  });

  it("puts open quest activities first, then the most-logged, then defaults", () => {
    const history = [
      { code: "FIT_GYM_L", loggedAt: at(1) },
      { code: "FIT_GYM_L", loggedAt: at(2) },
      { code: "FIT_WALK_L", loggedAt: at(3) },
    ];
    expect(
      quickPicks({ questCodes: ["FIT_WALK_L", "HLT_BREATH_L"], history, defaults: ["EDU_READ_L"], count: 8 }),
    ).toEqual(["FIT_WALK_L", "HLT_BREATH_L", "FIT_GYM_L", "EDU_READ_L"]);
  });

  it("shows a quest's activity first even if it was never logged and the row is full", () => {
    const history = ["A", "B", "C"].map((code, i) => ({ code, loggedAt: at(i) }));
    expect(quickPicks({ questCodes: ["Q"], history, defaults: [], count: 3 })).toEqual(["Q", "C", "B"]);
  });

  it("puts the most-logged first, then the most recent, then fills with defaults", () => {
    const history = [
      { code: "A", loggedAt: at(1) },
      { code: "B", loggedAt: at(2) },
      { code: "B", loggedAt: at(3) },
      { code: "C", loggedAt: at(4) },
    ];
    expect(quickPicks({ questCodes: [], history, defaults: ["A", "D", "E"], count: 4 })).toEqual(["B", "C", "A", "D"]);
  });

  it("never shows more than the limit", () => {
    const history = ["A", "B", "C"].map((code, i) => ({ code, loggedAt: at(i) }));
    expect(quickPicks({ questCodes: ["Q"], history, defaults: ["D"], count: 2 })).toHaveLength(2);
  });
});
