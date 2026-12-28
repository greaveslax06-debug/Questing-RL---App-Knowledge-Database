import { describe, expect, it } from "vitest";
import {
  masteryRise,
  payOrder,
  progressEvents,
  quickPicks,
  raisedEffects,
  recalculateDay,
  unpaidMastery,
  type DayChange,
  type LogEffects,
  type StoredDayLog,
} from "./rewards";

const ZERO = { rewarded: false, characterXpAwarded: 0, skillXpAwarded: 0 };

let nextId = 0;
function log(
  activityGroup: string,
  opts: { stored?: StoredDayLog["stored"]; deleted?: boolean; skillId?: string; multiplier?: number } = {},
): StoredDayLog {
  return {
    id: `log${++nextId}`,
    activityGroup,
    characterXp: 2,
    skillXp: 5,
    skillId: opts.skillId ?? "endurance",
    multiplier: opts.multiplier ?? 1,
    deleted: opts.deleted ?? false,
    stored: opts.stored ?? ZERO,
  };
}
const PAID = { rewarded: true, characterXpAwarded: 2, skillXpAwarded: 5 };
const HALF = { rewarded: true, characterXpAwarded: 1, skillXpAwarded: 3 };
const added = (...logs: StoredDayLog[]) => ({ newLogIds: logs.map((l) => l.id) });
const corrected = (log: StoredDayLog) => ({ correctedLogId: log.id });

describe("recalculateDay", () => {
  it("rewards a new log and reports the XP it adds", () => {
    const fresh = log("FIT_WALK");
    const result = recalculateDay([log("FIT_STRETCH", { stored: PAID }), fresh], added(fresh));
    expect(result.updates).toEqual([{ id: fresh.id, reward: PAID }]);
    expect(result.characterXpDelta).toBe(2);
    expect(result.skillXpDelta.get("endurance")).toBe(5);
  });

  it("gives a third log of the same activity nothing", () => {
    const third = log("FIT_WALK");
    const result = recalculateDay(
      [log("FIT_WALK", { stored: PAID }), log("FIT_WALK", { stored: PAID }), third],
      added(third),
    );
    expect(result.updates).toEqual([]); // Stored as nothing already, and stays nothing.
    expect(result.characterXpDelta).toBe(0);
  });

  it("takes back a deleted log's XP and lets a later log into the rewarded two", () => {
    const first = log("FIT_WALK", { stored: PAID, deleted: true });
    const second = log("FIT_WALK", { stored: PAID });
    const third = log("FIT_WALK", { stored: ZERO });
    const result = recalculateDay([first, second, third], corrected(first));
    expect(result.updates).toEqual([
      { id: first.id, reward: ZERO },
      { id: third.id, reward: PAID },
    ]);
    expect(result.characterXpDelta).toBe(0);
    expect(result.skillXpDelta.size).toBe(0);
  });

  it("takes back XP when the only log is deleted", () => {
    const only = log("FIT_WALK", { stored: PAID, deleted: true });
    const result = recalculateDay([only], corrected(only));
    expect(result.characterXpDelta).toBe(-2);
    expect(result.skillXpDelta.get("endurance")).toBe(-5);
  });

  it("moves mastery XP to the new skill when an edit changes the log's activity", () => {
    // Even when the reward itself stays the same.
    const edited = { ...log("HOB_CHESS", { stored: PAID, skillId: "chess" }), paidSkillId: "endurance" };
    const result = recalculateDay([edited], corrected(edited));
    expect(result.characterXpDelta).toBe(0);
    expect([...result.skillXpDelta]).toEqual([["endurance", -5], ["chess", 5]]);
  });

  it("pays a later log when an edit moves an earlier one to another activity", () => {
    const edited = log("FIT_GYM", { stored: PAID }); // Was the day's first walk.
    const later = [log("FIT_WALK", { stored: PAID }), log("FIT_WALK")];
    const result = recalculateDay([edited, ...later], corrected(edited));
    expect(result.updates).toEqual([{ id: later[1].id, reward: PAID }]);
  });

  it("changes nothing when the stored rewards are already right", () => {
    const first = log("FIT_WALK", { stored: PAID });
    const result = recalculateDay([first, log("FIT_GYM", { stored: PAID })], corrected(first));
    expect(result).toEqual({ updates: [], characterXpDelta: 0, skillXpDelta: new Map() });
  });

  it("TC-SKILL-009: of three logs, the two rewarded ones earn mastery XP, whether or not the skill is in a slot", () => {
    const logs = [log("HOB_PHOTO"), log("HOB_PHOTO"), log("HOB_PHOTO")];
    expect(recalculateDay(logs, added(...logs)).skillXpDelta.get("endurance")).toBe(10);
  });

  it("reports each skill's XP separately", () => {
    const [walk, photo] = [log("FIT_WALK"), log("HOB_PHOTO", { skillId: "photography" })];
    const result = recalculateDay([walk, photo], added(walk, photo));
    expect([...result.skillXpDelta]).toEqual([["endurance", 5], ["photography", 5]]);
  });
});

describe("unpaidMastery (the Q7 backfill)", () => {
  const past = { skillId: "photography", skillXp: 10, skillSlotted: false, rewarded: true, skillXpAwarded: 0, multiplier: 1 };

  it("pays logs made while their skill wasn't slotted, after diminishing returns", () => {
    const { updates, xpBySkill } = unpaidMastery([
      { ...past, id: "a" },
      { ...past, id: "b", multiplier: 0.25 },
      { ...past, id: "c", skillId: "chess", skillXp: 5 },
    ]);
    expect(updates).toEqual([
      { id: "a", skillXpAwarded: 10 },
      { id: "b", skillXpAwarded: 3 },
      { id: "c", skillXpAwarded: 5 },
    ]);
    expect([...xpBySkill]).toEqual([["photography", 13], ["chess", 5]]);
  });

  it("skips logs past the daily limit, logs already paid and logs made in a slot", () => {
    const { updates, xpBySkill } = unpaidMastery([
      { ...past, id: "third", rewarded: false },
      { ...past, id: "paid", skillXpAwarded: 10 },
      { ...past, id: "slotted", skillSlotted: true },
    ]);
    expect(updates).toEqual([]);
    expect(xpBySkill.size).toBe(0);
  });
});

describe("recalculateDay with diminishing returns", () => {
  it("works later logs out again when a correction makes the pool fuller before them", () => {
    const raised = log("FIT_GYM", { stored: PAID });
    const later = log("FIT_WALK", { stored: PAID, multiplier: 0.5 });
    const result = recalculateDay([raised, later], corrected(raised));
    expect(result.updates).toEqual([{ id: later.id, reward: HALF }]);
    expect(result.characterXpDelta).toBe(-1);
    expect(result.skillXpDelta.get("endurance")).toBe(-2);
  });
});

describe("log XP sticks (Q1, B-055)", () => {
  it("never changes another log's XP when a new log is made, even if today's numbers would now differ", () => {
    // Paid in full, then a training answer changed: worked out today, both would be halved.
    const saved = [
      log("FIT_GYM", { stored: PAID, multiplier: 0.5 }),
      log("FIT_WALK", { stored: HALF, multiplier: 1 }),
    ];
    const fresh = log("FIT_RUN", { multiplier: 0.5 });
    const result = recalculateDay([...saved, fresh], added(fresh));
    expect(result.updates).toEqual([{ id: fresh.id, reward: HALF }]);
    expect(result.characterXpDelta).toBe(1);
  });

  it("counts what the day's logs were really paid toward the 15 XP cap", () => {
    const saved = log("FIT_GYM", { stored: { rewarded: true, characterXpAwarded: 14, skillXpAwarded: 5 } });
    const fresh = log("FIT_RUN");
    const result = recalculateDay([saved, fresh], added(fresh));
    expect(result.updates).toEqual([{ id: fresh.id, reward: { ...PAID, characterXpAwarded: 1 } }]);
  });

  it("gives a later, reduced log its full pay back when a mistaken log is deleted", () => {
    const earlier = log("FIT_STRETCH", { stored: HALF });
    const mistake = log("FIT_GYM", { stored: PAID, deleted: true });
    const later = log("FIT_WALK", { stored: HALF });
    const result = recalculateDay([earlier, mistake, later], corrected(mistake));
    expect(result.updates).toEqual([
      { id: mistake.id, reward: ZERO },
      { id: later.id, reward: PAID }, // The log before the mistake keeps its XP.
    ]);
    expect(result.characterXpDelta).toBe(-1);
  });

  it("works the later logs out in order, after the limits the earlier ones used up", () => {
    const big = { rewarded: true, characterXpAwarded: 13, skillXpAwarded: 5 };
    const first = log("FIT_WALK", { stored: big });
    const mistake = log("FIT_GYM", { stored: PAID, deleted: true });
    const later = [log("FIT_WALK"), log("FIT_WALK"), log("FIT_RUN")];
    const result = recalculateDay([first, mistake, ...later], corrected(mistake));
    expect(result.updates).toEqual([
      { id: mistake.id, reward: ZERO },
      { id: later[0].id, reward: PAID }, // The second walk: 15 for the day now.
      { id: later[2].id, reward: { ...PAID, characterXpAwarded: 0 } }, // The third walk stays unrewarded.
    ]);
  });

  it("EX-BACKFILL-004: a missed-day entry shares the limits of the day's own logs, and leaves their XP alone", () => {
    const entry = [log("FIT_WALK"), log("FIT_WALK"), log("FIT_GYM")];
    const recalc = recalculateDay([log("FIT_WALK", { stored: PAID, multiplier: 0.1 }), ...entry], added(...entry));
    expect(recalc.updates).toEqual([
      { id: entry[0].id, reward: PAID },
      { id: entry[2].id, reward: PAID },
    ]);
    expect(recalc.characterXpDelta).toBe(4);
  });

  it("pays a log saved second last, even if it was made before one already rewarded", () => {
    // Two requests at once: the earlier-timed walk was saved last, and both places are taken.
    const late = log("FIT_WALK");
    const day = [log("FIT_WALK", { stored: PAID }), late, log("FIT_WALK", { stored: PAID })];
    expect(payOrder(day, added(late)).map((l) => l.id)).toEqual([day[0].id, day[2].id, late.id]);
    expect(recalculateDay(day, added(late))).toEqual({ updates: [], characterXpDelta: 0, skillXpDelta: new Map() });
  });

  it("refuses a corrected log that isn't one of the day's", () => {
    expect(() => recalculateDay([log("FIT_WALK")], { correctedLogId: "other" })).toThrow();
  });
});

describe("buffs that change on logs already paid (B-083)", () => {
  const NONE: LogEffects = { character: 1, mastery: 1 };
  /** A 5 and 10 XP log, paid in full with the effects given. */
  const paid = (group: string, characterXpAwarded: number, more: Partial<StoredDayLog> = {}): StoredDayLog => ({
    ...log(group, { stored: { rewarded: true, characterXpAwarded, skillXpAwarded: 10 } }),
    characterXp: 5,
    skillXp: 10,
    paidMultiplier: 1,
    ...more,
  });
  const withEffects = (l: StoredDayLog, from: LogEffects, to: LogEffects): StoredDayLog => ({
    ...l,
    paidEffects: from,
    characterEffect: to.character,
    masteryEffect: to.mastery,
  });
  const awards = (logs: StoredDayLog[], change: DayChange) => {
    const { updates, characterXpDelta } = recalculateDay(logs, change);
    const total = logs.reduce((sum, l) => sum + l.stored.characterXpAwarded, 0) + characterXpDelta;
    return { updates: updates.map((u) => [u.id, u.reward.characterXpAwarded, u.reward.skillXpAwarded]), total };
  };
  const BUFFED: LogEffects = { character: 1.25, mastery: 1.1 };

  it("raises a log done after the one just added, and pays the new one first", () => {
    const study = withEffects(paid("EDU_STUDY", 5), NONE, BUFFED);
    const added = { ...log("HLT_BREATH"), characterXp: 2, skillXp: 5 };
    expect(awards([study, added], { newLogIds: [added.id] })).toEqual({
      updates: [
        [study.id, 6, 11],
        [added.id, 2, 5],
      ],
      total: 8,
    });
  });

  it("fits the extra XP in what's left of the cap, so no other log loses any", () => {
    const [a, b, c] = [paid("A", 5), paid("B", 5), paid("C", 4, { characterXp: 4 })];
    const boosted = [a, b].map((l) => withEffects(l, NONE, BUFFED));
    expect(awards([...boosted, c], "EFFECTS_ONLY")).toEqual({ updates: [[a.id, 6, 11], [b.id, 5, 11]], total: 15 });
  });

  it("takes the buff's XP back when it goes, and gives the freed room to a log the cap cut short", () => {
    const a = withEffects({ ...paid("A", 6), stored: { rewarded: true, characterXpAwarded: 6, skillXpAwarded: 11 } }, BUFFED, NONE);
    const [b, cut] = [paid("B", 5), paid("C", 4)];
    expect(awards([a, b, cut], "EFFECTS_ONLY")).toEqual({ updates: [[a.id, 5, 10], [cut.id, 5, 10]], total: 15 });
  });

  it("keeps the diminishing returns the log was paid with", () => {
    const study = withEffects(
      { ...paid("A", 3, { paidMultiplier: 0.5, multiplier: 1 }), stored: { rewarded: true, characterXpAwarded: 3, skillXpAwarded: 5 } },
      NONE,
      BUFFED,
    );
    expect(awards([study], "EFFECTS_ONLY").updates).toEqual([[study.id, 3, 6]]);
  });

  it("gives nothing to a log past the 2 rewarded ones, or a deleted one", () => {
    const third = withEffects({ ...paid("A", 0), stored: ZERO }, NONE, BUFFED);
    const gone = withEffects({ ...paid("B", 0), stored: ZERO, deleted: true }, NONE, BUFFED);
    expect(awards([third, gone], "EFFECTS_ONLY").updates).toEqual([]);
  });

  it("leaves the XP of logs whose buffs didn't change, whatever their multiplier is now", () => {
    const old = paid("A", 5, { paidMultiplier: undefined, multiplier: 0.5 });
    expect(awards([old], "EFFECTS_ONLY").updates).toEqual([]);
  });

  it("works a corrected log and the later ones out again beside an earlier one whose buff changed", () => {
    const early = withEffects({ ...paid("A", 6), stored: { rewarded: true, characterXpAwarded: 6, skillXpAwarded: 11 } }, BUFFED, NONE);
    const deleted = { ...paid("B", 5), deleted: true };
    const last = paid("C", 4); // The cap cut it to 4.
    expect(awards([early, deleted, last], { correctedLogId: deleted.id })).toEqual({
      updates: [
        [early.id, 5, 10],
        [deleted.id, 0, 0],
        [last.id, 5, 10],
      ],
      total: 10,
    });
  });

  it("never lets a new log lower another's effects", () => {
    expect(raisedEffects({ character: 1.05, mastery: 1 }, { character: 1, mastery: 1.1 })).toEqual({ character: 1.05, mastery: 1.1 });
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
      { type: "LEVEL_UP", from: 1, to: 2, tier: null, lookBefore: 1, unlocks: { questSlots: 0, eliteSlots: 0, skillSlots: 0, offerCards: null, modifyQuests: true, statusEffects: true, questUpgrades: null, title: null, avatarLook: false, recap: false, dailyFocus: false, skillUpkeep: false, codex: null } },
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
      { type: "LEVEL_UP", from: 2, to: 3, tier: null, lookBefore: 1, unlocks: { questSlots: 1, eliteSlots: 0, skillSlots: 0, offerCards: null, modifyQuests: false, statusEffects: false, questUpgrades: null, title: null, avatarLook: false, recap: false, dailyFocus: false, skillUpkeep: false, codex: null } },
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
    expect(quickPicks({ questGroups: [], history: [], defaults: ["FIT_WALK", "FIT_GYM"], count: 8 })).toEqual([
      "FIT_WALK",
      "FIT_GYM",
    ]);
  });

  it("puts open quest activities first, then the most-logged, then defaults", () => {
    const history = [
      { activityGroup: "FIT_GYM", loggedAt: at(1) },
      { activityGroup: "FIT_GYM", loggedAt: at(2) },
      { activityGroup: "FIT_WALK", loggedAt: at(3) },
    ];
    expect(
      quickPicks({ questGroups: ["FIT_WALK", "HLT_BREATH"], history, defaults: ["EDU_READ"], count: 8 }),
    ).toEqual(["FIT_WALK", "HLT_BREATH", "FIT_GYM", "EDU_READ"]);
  });

  it("shows a quest's activity first even if it was never logged and the row is full", () => {
    const history = ["A", "B", "C"].map((activityGroup, i) => ({ activityGroup, loggedAt: at(i) }));
    expect(quickPicks({ questGroups: ["Q"], history, defaults: [], count: 3 })).toEqual(["Q", "C", "B"]);
  });

  it("puts the most-logged first, then the most recent, then fills with defaults", () => {
    const history = [
      { activityGroup: "A", loggedAt: at(1) },
      { activityGroup: "B", loggedAt: at(2) },
      { activityGroup: "B", loggedAt: at(3) },
      { activityGroup: "C", loggedAt: at(4) },
    ];
    expect(quickPicks({ questGroups: [], history, defaults: ["A", "D", "E"], count: 4 })).toEqual(["B", "C", "A", "D"]);
  });

  it("shows an activity once: its quest, its logs and its default are one pick", () => {
    const history = [{ activityGroup: "HOB_GOLF", loggedAt: at(1) }, { activityGroup: "FIT_WALK", loggedAt: at(2) }];
    expect(quickPicks({ questGroups: ["HOB_GOLF", "HOB_GOLF"], history, defaults: ["FIT_WALK"], count: 8 })).toEqual(["HOB_GOLF", "FIT_WALK"]);
  });

  it("never shows more than the limit", () => {
    const history = ["A", "B", "C"].map((activityGroup, i) => ({ activityGroup, loggedAt: at(i) }));
    expect(quickPicks({ questGroups: ["Q"], history, defaults: ["D"], count: 2 })).toHaveLength(2);
  });
});

describe("TC-LOG-008: a log's mastery up", () => {
  const rise = (xpBefore: number, xpAfter: number, bestBefore = xpBefore, unlockedBefore = true) =>
    masteryRise({ xpBefore, xpAfter, bestBefore, unlockedBefore });

  it("the first log starts the skill, and later ones raise it at each step", () => {
    expect(rise(0, 5, 0, false)).toEqual({ kind: "NEW", from: 0, to: 1 });
    expect(rise(5, 10)).toBeNull();
    expect(rise(10, 15)).toEqual({ kind: "UP", from: 1, to: 2 });
    expect(rise(0, 15, 0, false)).toEqual({ kind: "UP", from: 1, to: 2 });
  });

  it("a mastery it had before it faded is restored", () => {
    expect(rise(12, 20, 40)).toEqual({ kind: "RESTORED", from: 1, to: 2 });
  });

  it("a log that paid nothing raises nothing", () => {
    expect(rise(20, 20)).toBeNull();
  });
});
