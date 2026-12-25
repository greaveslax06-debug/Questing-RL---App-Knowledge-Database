import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseActivities, parseMentorLines } from "../catalog/catalog";
import { parseCsv } from "../catalog/csv";
import { fullPools, logLoad, poolOf, type DayPools } from "./attributes";
import {
  amountStillNeeded,
  cardAtPosition,
  dealOffer,
  dealReplacement,
  emptyQuestSlots,
  eligibleStandardActivities,
  justCompletedGroups,
  logCountsToward,
  objectiveProgress,
  rerollCard,
  rollQuestXp,
  settleQuests,
  standardQuestCandidates,
  visibleQuestSlots,
  type ProgressLog,
  type QuestActivity,
  type Rng,
} from "./quests";

// The real catalog, with the skill name standing in for the skill id.
const dataDir = join(process.cwd(), "prisma", "data");
const CATALOG: QuestActivity[] = parseActivities(
  parseCsv(readFileSync(join(dataDir, "activities.csv"), "utf8")),
).map((a) => ({ ...a, skillId: a.skillName }));
const MENTOR_LINES = parseMentorLines(parseCsv(readFileSync(join(dataDir, "mentor_lines.csv"), "utf8")));

function activity(code: string): QuestActivity {
  const found = CATALOG.find((a) => a.code === code);
  if (!found) throw new Error(`No catalog row ${code}`);
  return found;
}

/** Deterministic random numbers (mulberry32). */
function seededRng(seed: number): Rng {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STARTER_SKILLS = new Set(["Strength", "Sleep", "Communication", "Mathematics", "Photography"]);
const PICKED_AT = new Date("2026-12-01T15:00:00Z");
const PICKED_ON = "2026-12-01";
let logCount = 0;
function logOf(code: string, amount: number, minutesAfterPick = 10): ProgressLog {
  return {
    id: `log${++logCount}`,
    loggedAt: new Date(PICKED_AT.getTime() + minutesAfterPick * 60 * 1000),
    gameDate: PICKED_ON,
    missedDayEntry: false,
    amount,
    activity: activity(code),
  };
}

describe("rollQuestXp", () => {
  it("rolls 10 to 25 inclusive", () => {
    expect(rollQuestXp(() => 0)).toBe(10);
    expect(rollQuestXp(() => 0.999999)).toBe(25);
    const rng = seededRng(1);
    for (let i = 0; i < 500; i++) {
      const xp = rollQuestXp(rng);
      expect(xp).toBeGreaterThanOrEqual(10);
      expect(xp).toBeLessThanOrEqual(25);
    }
  });
});

describe("eligibleStandardActivities", () => {
  const eligible = eligibleStandardActivities(CATALOG, STARTER_SKILLS);

  it("only deals Light versions marked STANDARD for slotted skills", () => {
    expect(eligible.length).toBeGreaterThan(0);
    for (const a of eligible) {
      expect(a.intensity).toBe("LIGHT");
      expect(a.questKinds).toContain("STANDARD");
      expect(STARTER_SKILLS.has(a.skillId)).toBe(true);
    }
    expect(eligible.map((a) => a.code)).toContain("FIT_GYM_L");
    expect(eligible.map((a) => a.code)).not.toContain("FIT_GYM_M");
    expect(eligible.map((a) => a.code)).not.toContain("FIT_WALK_L"); // Endurance isn't slotted
  });

  it("never deals sleep or naps, even if the catalog marked them", () => {
    const marked = CATALOG.map((a) =>
      a.activityGroup === "HLT_NAP" || a.activityGroup === "HLT_SLEEP" ? { ...a, questKinds: ["STANDARD"] } : a,
    );
    const groups = eligibleStandardActivities(marked, STARTER_SKILLS).map((a) => a.activityGroup);
    expect(groups).not.toContain("HLT_NAP");
    expect(groups).not.toContain("HLT_SLEEP");
  });

  it("deals activities that support sleep", () => {
    // docs/ACTIVITY_CATALOG.md, Sleep (decided 12/15/2026): the rest of the Sleep skill.
    const groups = eligible.filter((a) => a.skillName === "Sleep").map((a) => a.activityGroup);
    expect(groups.sort()).toEqual(["HLT_BEDTIME", "HLT_SUNLIGHT", "HLT_WINDDOWN"]);
  });

  it("skips retired activities", () => {
    const retired = CATALOG.map((a) => (a.code === "FIT_GYM_L" ? { ...a, active: false } : a));
    expect(eligibleStandardActivities(retired, STARTER_SKILLS).map((a) => a.code)).not.toContain("FIT_GYM_L");
    // Water on waking, retired in the catalog itself.
    const hydration = eligibleStandardActivities(CATALOG, new Set(["Hydration"])).map((a) => a.activityGroup);
    expect(hydration).toContain("HLT_WATER");
    expect(hydration).not.toContain("HLT_MORNINGWATER");
  });
});

describe("dealOffer", () => {
  const eligible = eligibleStandardActivities(CATALOG, STARTER_SKILLS);

  it("TC-QUEST-001: deals 3 cards with different activities, XP and a mentor line for the card's category", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const cards = dealOffer({ eligible, excludedGroups: new Set(), mentorLines: MENTOR_LINES, rng: seededRng(seed) });
      expect(cards).toHaveLength(3);
      expect(new Set(cards.map((c) => c.activityGroup)).size).toBe(3);
      for (const card of cards) {
        const a = activity(card.activityCode);
        expect(card.targetAmount).toBe(a.defaultAmount);
        expect(card.xpReward).toBeGreaterThanOrEqual(10);
        expect(card.xpReward).toBeLessThanOrEqual(25);
        expect(MENTOR_LINES.find((l) => l.id === card.mentorLineId)?.category).toBe(a.category);
      }
    }
  });

  it("never deals an activity in an active quest or another open offer", () => {
    const excluded = new Set(eligible.slice(0, eligible.length - 3).map((a) => a.activityGroup));
    const cards = dealOffer({ eligible, excludedGroups: excluded, mentorLines: MENTOR_LINES, rng: seededRng(7) });
    expect(cards).toHaveLength(3);
    for (const card of cards) expect(excluded.has(card.activityGroup)).toBe(false);
  });

  it("deals fewer cards when fewer activities are eligible", () => {
    const cards = dealOffer({ eligible: eligible.slice(0, 2), excludedGroups: new Set(), mentorLines: MENTOR_LINES, rng: seededRng(3) });
    expect(cards).toHaveLength(2);
  });

  it("is repeatable with the same random numbers", () => {
    const a = dealOffer({ eligible, excludedGroups: new Set(), mentorLines: MENTOR_LINES, rng: seededRng(42) });
    const b = dealOffer({ eligible, excludedGroups: new Set(), mentorLines: MENTOR_LINES, rng: seededRng(42) });
    expect(a).toEqual(b);
  });
});

describe("mentor lines on new cards (R2.5)", () => {
  // Every Standard quest activity in the catalog, so every category gets dealt.
  const { fallbacks } = standardQuestCandidates(CATALOG, new Set());
  const everything = fallbacks.flat();
  const line = (id: string) => MENTOR_LINES.find((l) => l.id === id)!;

  it("deals only FINAL lines, in every category", () => {
    const categoriesSeen = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      for (const card of dealOffer({ eligible: everything, excludedGroups: new Set(), mentorLines: MENTOR_LINES, rng: seededRng(seed) })) {
        expect(line(card.mentorLineId).status).toBe("FINAL");
        categoriesSeen.add(line(card.mentorLineId).category);
      }
    }
    expect([...categoriesSeen].sort()).toEqual(["CAREER", "EDUCATION", "FITNESS", "HEALTH", "HOBBIES"]);
  });

  it("gives a new Hobbies card a line from Bard Wren", () => {
    const hobbies = everything.filter((a) => a.category === "HOBBIES");
    for (let seed = 1; seed <= 50; seed++) {
      for (const card of dealOffer({ eligible: hobbies, excludedGroups: new Set(), mentorLines: MENTOR_LINES, rng: seededRng(seed) })) {
        expect(line(card.mentorLineId).speaker).toBe("Bard Wren");
      }
    }
  });

  it("deals only FINAL lines on a reroll", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const result = rerollCard({ rerollsLeft: 1, shownGroups: new Set(), excludedGroups: new Set(), eligible: everything, mentorLines: MENTOR_LINES, rng: seededRng(seed) });
      expect(result.ok && line(result.card.mentorLineId).status).toBe("FINAL");
    }
  });

  it("refuses to deal a card from placeholder lines alone", () => {
    const placeholdersOnly = MENTOR_LINES.filter((l) => l.status === "PLACEHOLDER");
    expect(() =>
      dealOffer({ eligible: everything, excludedGroups: new Set(), mentorLines: placeholdersOnly, rng: seededRng(1) }),
    ).toThrow(/No FINAL mentor lines/);
  });
});

describe("slotted skills first, then fallbacks", () => {
  // Guitar has one quest activity, so it can't fill an offer on its own.
  const guitarOnly = new Set(["Guitar"]);
  const { eligible, fallbacks } = standardQuestCandidates(CATALOG, guitarOnly);

  it("splits candidates into slotted, same category and everything else", () => {
    expect(eligible.map((a) => a.skillName)).toEqual(["Guitar"]);
    expect(fallbacks[0].length).toBeGreaterThan(0);
    for (const a of fallbacks[0]) {
      expect(a.category).toBe("HOBBIES");
      expect(a.skillName).not.toBe("Guitar");
    }
    for (const a of fallbacks[1]) expect(a.category).not.toBe("HOBBIES");
    // Naps are never quests, in the fallbacks either.
    expect(fallbacks.flat().some((a) => a.activityGroup === "HLT_NAP")).toBe(false);
  });

  it("deals the slotted skill's activity first and fills the rest from the same category", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const cards = dealOffer({ eligible, fallbacks, excludedGroups: new Set(), mentorLines: MENTOR_LINES, rng: seededRng(seed) });
      expect(cards).toHaveLength(3);
      const skills = cards.map((c) => activity(c.activityCode).skillName);
      expect(skills).toContain("Guitar");
      for (const c of cards) expect(activity(c.activityCode).category).toBe("HOBBIES");
    }
  });

  it("reaches the whole catalog when the category runs out", () => {
    const blocked = new Set([...eligible, ...fallbacks[0]].map((a) => a.activityGroup));
    const cards = dealOffer({ eligible, fallbacks, excludedGroups: blocked, mentorLines: MENTOR_LINES, rng: seededRng(4) });
    expect(cards).toHaveLength(3);
    for (const c of cards) expect(activity(c.activityCode).category).not.toBe("HOBBIES");
  });

  it("finds a card even for a skill with no quest activities of its own", () => {
    const { eligible: none, fallbacks: fb } = standardQuestCandidates(CATALOG, new Set(["Camping"]));
    expect(none).toEqual([]);
    // Camping's category is still found, so Hobbies comes before the rest of the catalog.
    expect(fb[0].length).toBeGreaterThan(0);
    expect(fb[0].every((a) => a.category === "HOBBIES")).toBe(true);
    const cards = dealOffer({ eligible: none, fallbacks: fb, excludedGroups: new Set(), mentorLines: MENTOR_LINES, rng: seededRng(9) });
    expect(cards).toHaveLength(3);
  });

  it("rerolls from the fallbacks once the slotted skills are used up", () => {
    const guitar = eligible[0].activityGroup;
    const result = rerollCard({
      rerollsLeft: 1,
      shownGroups: new Set([guitar]),
      excludedGroups: new Set(),
      eligible,
      fallbacks,
      mentorLines: MENTOR_LINES,
      rng: seededRng(3),
    });
    expect(result.ok && activity(result.card.activityCode).category).toBe("HOBBIES");
  });
});

describe("rerollCard", () => {
  const eligible = eligibleStandardActivities(CATALOG, STARTER_SKILLS);

  it("TC-QUEST-004: replaces the card with a different activity, then refuses a second reroll", () => {
    const offer = dealOffer({ eligible, excludedGroups: new Set(), mentorLines: MENTOR_LINES, rng: seededRng(5) });
    const shown = new Set(offer.map((c) => c.activityGroup));
    for (let seed = 1; seed <= 30; seed++) {
      const result = rerollCard({
        rerollsLeft: 1,
        shownGroups: shown,
        excludedGroups: new Set(),
        eligible,
        mentorLines: MENTOR_LINES,
        rng: seededRng(seed),
      });
      if (!result.ok) throw new Error(result.reason);
      expect(shown.has(result.card.activityGroup)).toBe(false);
      expect(result.rerollsLeft).toBe(0);
    }
    const again = rerollCard({
      rerollsLeft: 0,
      shownGroups: shown,
      excludedGroups: new Set(),
      eligible,
      mentorLines: MENTOR_LINES,
      rng: seededRng(1),
    });
    expect(again).toEqual({ ok: false, reason: "NO_REROLLS_LEFT" });
  });

  it("respects active quests and other offers", () => {
    const shown = new Set([eligible[0].activityGroup]);
    const excluded = new Set(eligible.slice(1, -1).map((a) => a.activityGroup));
    const result = rerollCard({ rerollsLeft: 1, shownGroups: shown, excludedGroups: excluded, eligible, mentorLines: MENTOR_LINES, rng: seededRng(2) });
    expect(result.ok && result.card.activityGroup).toBe(eligible[eligible.length - 1].activityGroup);
  });

  it("reports when nothing is left to deal", () => {
    const all = new Set(eligible.map((a) => a.activityGroup));
    expect(
      rerollCard({ rerollsLeft: 1, shownGroups: all, excludedGroups: new Set(), eligible, mentorLines: MENTOR_LINES, rng: seededRng(1) }),
    ).toEqual({ ok: false, reason: "NO_ELIGIBLE_ACTIVITY" });
  });
});

describe("quest progress", () => {
  it("TC-QUEST-014: a 15-minute gym log plus a 15-minute Light kettlebell workout complete a 30-minute gym quest", () => {
    const gym = activity("FIT_GYM_L");
    const result = objectiveProgress({
      objective: gym,
      targetAmount: 30,
      pickedAt: PICKED_AT,
      pickedOn: PICKED_ON,
      logs: [logOf("FIT_GYM_L", 15, 10), logOf("FIT_KETTLEBELL_L", 15, 60)],
    });
    expect(result.progress).toBe(30);
    expect(result.complete).toBe(true);
  });

  it("TC-QUEST-015: a walk doesn't count toward an easy jog quest (less intense)", () => {
    expect(logCountsToward(activity("FIT_RUN_L"), activity("FIT_WALK_M"))).toBe(false);
    const result = objectiveProgress({
      objective: activity("FIT_RUN_L"),
      targetAmount: 15,
      pickedAt: PICKED_AT,
      pickedOn: PICKED_ON,
      logs: [logOf("FIT_WALK_M", 30)],
    });
    expect(result.progress).toBe(0);
  });

  it("TC-QUEST-016: a heavier version counts toward a lighter KIND objective, not the other way round", () => {
    const update = activity("CAR_PRESENT_L"); // Share an update in a meeting
    const presentation = activity("CAR_PRESENT_M"); // Give a presentation
    expect(logCountsToward(update, presentation)).toBe(true);
    expect(logCountsToward(presentation, update)).toBe(false);
  });

  it("TC-QUEST-017: logs made before the pick don't count, even the same day", () => {
    const result = objectiveProgress({
      objective: activity("FIT_GYM_L"),
      targetAmount: 30,
      pickedAt: PICKED_AT,
      pickedOn: PICKED_ON,
      logs: [logOf("FIT_GYM_L", 30, -30)],
    });
    expect(result.progress).toBe(0);
    expect(result.complete).toBe(false);
  });

  it("counts any version, with its full amount, when versions differ by AMOUNT", () => {
    expect(logCountsToward(activity("FIT_GYM_L"), activity("FIT_GYM_H"))).toBe(true);
    expect(logCountsToward(activity("FIT_GYM_H"), activity("FIT_GYM_L"))).toBe(true);
  });

  it("only counts another activity with the same skill, same time unit and at least the same intensity", () => {
    // Light kettlebell (6) counts toward Light gym (6) but not Moderate gym (7).
    expect(logCountsToward(activity("FIT_GYM_L"), activity("FIT_KETTLEBELL_L"))).toBe(true);
    expect(logCountsToward(activity("FIT_GYM_M"), activity("FIT_KETTLEBELL_L"))).toBe(false);
    // Different skill: a walk (Endurance) never counts toward gym (Strength).
    expect(logCountsToward(activity("FIT_GYM_L"), { ...activity("FIT_WALK_H"), intensityScore: 9 })).toBe(false);
    // Different time unit.
    expect(logCountsToward(activity("FIT_GYM_L"), { ...activity("FIT_KETTLEBELL_L"), unit: "HOURS" })).toBe(false);
  });

  it("only accepts the same activity for COUNT, REPS, PAGES and CUPS objectives", () => {
    const update = activity("CAR_PRESENT_L"); // COUNT, Communication
    const otherCount = CATALOG.find(
      (a) => a.skillId === update.skillId && a.unit === "COUNT" && a.activityGroup !== update.activityGroup,
    );
    const sameSkill = otherCount ?? { ...update, code: "X", activityGroup: "X", intensityScore: 10 };
    expect(logCountsToward(update, sameSkill)).toBe(false);
  });

  it("drops amounts beyond the target and stops at the log that completes it", () => {
    const result = objectiveProgress({
      objective: activity("FIT_GYM_L"),
      targetAmount: 30,
      pickedAt: PICKED_AT,
      pickedOn: PICKED_ON,
      logs: [logOf("FIT_GYM_L", 20, 10), logOf("FIT_GYM_L", 20, 20), logOf("FIT_GYM_L", 20, 30)],
    });
    expect(result.contributions.map((c) => c.amountCounted)).toEqual([20, 10]);
    expect(result.progress).toBe(30);
  });

  it("adds logs up oldest first, whatever order they arrive in", () => {
    const late = logOf("FIT_GYM_L", 25, 50);
    const early = logOf("FIT_GYM_L", 25, 5);
    const result = objectiveProgress({ objective: activity("FIT_GYM_L"), targetAmount: 30, pickedAt: PICKED_AT, pickedOn: PICKED_ON, logs: [late, early] });
    expect(result.contributions).toEqual([
      { logId: early.id, amountCounted: 25 },
      { logId: late.id, amountCounted: 5 },
    ]);
  });

  it("TC-LOG-001: recalculating after a correction to 20 minutes shows 20 of 45", () => {
    const log = logOf("FIT_GYM_M", 30);
    const corrected = { ...log, amount: 20 };
    const result = objectiveProgress({ objective: activity("FIT_GYM_M"), targetAmount: 45, pickedAt: PICKED_AT, pickedOn: PICKED_ON, logs: [corrected] });
    expect(result.progress).toBe(20);
    expect(result.complete).toBe(false);
  });
});

describe("quest slots", () => {
  it("lists slots that have neither a quest nor an offer", () => {
    expect(emptyQuestSlots(1, [])).toEqual([0]);
    expect(emptyQuestSlots(2, [0])).toEqual([1]);
    expect(emptyQuestSlots(3, [2, 0])).toEqual([1]);
    expect(emptyQuestSlots(2, [0, 1])).toEqual([]);
  });

  describe("a completed quest's activity is skipped in the slot's next offer", () => {
    const at = (hour: number) => new Date(Date.UTC(2026, 11, 5, hour));

    it("skips the activity of the slot's latest quest when it was completed", () => {
      expect(
        justCompletedGroups([
          { status: "SWAPPED", endedAt: at(8), activityGroups: ["FIT_GYM"] },
          { status: "COMPLETED", endedAt: at(9), activityGroups: ["FIT_WALK"] },
        ]),
      ).toEqual(["FIT_WALK"]);
    });

    it("skips nothing when the slot's latest quest was swapped, or the slot has none", () => {
      expect(
        justCompletedGroups([
          { status: "COMPLETED", endedAt: at(8), activityGroups: ["FIT_WALK"] },
          { status: "SWAPPED", endedAt: at(9), activityGroups: ["FIT_GYM"] },
        ]),
      ).toEqual([]);
      expect(justCompletedGroups([])).toEqual([]);
    });

    it("never deals the completed activity, even when it's the slotted skill's best fit", () => {
      const eligible = eligibleStandardActivities(CATALOG, new Set(["Endurance"]));
      const walk = activity("FIT_WALK_L");
      expect(eligible.some((a) => a.activityGroup === walk.activityGroup)).toBe(true);
      const excludedGroups = new Set(
        justCompletedGroups([{ status: "COMPLETED", endedAt: at(9), activityGroups: [walk.activityGroup] }]),
      );
      for (let seed = 1; seed <= 50; seed++) {
        const cards = dealOffer({ eligible, excludedGroups, mentorLines: MENTOR_LINES, rng: seededRng(seed) });
        expect(cards.map((c) => c.activityGroup)).not.toContain(walk.activityGroup);
      }
    });
  });

  it("never hides a slot that holds something, even after a level is taken back", () => {
    expect(visibleQuestSlots(1, [0, 1])).toBe(2);
    expect(visibleQuestSlots(2, [0])).toBe(2);
    expect(visibleQuestSlots(1, [])).toBe(1);
  });
});

const OPTIMAL = { PHYSICAL: 1, MENTAL: 1, RECOVERY: null };
/** A day whose pools were empty before the quests' own logs. */
const FRESH_DAY: DayPools = { logs: [], optimal: OPTIMAL };
function dayOf(logs: readonly ProgressLog[]): DayPools {
  const catalogRows = parseActivities(parseCsv(readFileSync(join(dataDir, "activities.csv"), "utf8")));
  return {
    logs: logs.map((l) => {
      const row = catalogRows.find((a) => a.code === l.activity.code)!;
      return { id: l.id, attribute: row.attribute, load: logLoad({ ...row, amount: l.amount }) };
    }),
    optimal: OPTIMAL,
  };
}

describe("settleQuests", () => {
  const walkQuest = {
    id: "q-walk",
    slotIndex: 0,
    pickedAt: PICKED_AT,
    pickedOn: PICKED_ON,
    xpReward: 12,
    objective: { id: "o-walk", activity: activity("FIT_WALK_L"), targetAmount: 15 },
  };
  const gymQuest = {
    id: "q-gym",
    slotIndex: 1,
    pickedAt: PICKED_AT,
    pickedOn: PICKED_ON,
    xpReward: 20,
    objective: { id: "o-gym", activity: activity("FIT_GYM_L"), targetAmount: 30 },
  };

  it("records progress without completing a quest that hasn't reached its target", () => {
    const log = logOf("FIT_WALK_L", 10);
    const result = settleQuests({ quests: [walkQuest], logs: [log], day: FRESH_DAY });
    expect(result.progress).toEqual([
      { questId: "q-walk", objectiveId: "o-walk", contributions: [{ logId: log.id, amountCounted: 10 }], progress: 10 },
    ]);
    expect(result.completed).toEqual([]);
    expect(result.totalXp).toBe(0);
  });

  it("TC-QUEST-005: completes the quest when the target is reached and locks only the logs that counted", () => {
    const first = logOf("FIT_WALK_L", 10, 5);
    const second = logOf("FIT_WALK_L", 10, 20);
    const after = logOf("FIT_WALK_L", 10, 30);
    const result = settleQuests({ quests: [walkQuest], logs: [after, second, first], day: FRESH_DAY });
    expect(result.completed).toEqual([
      { questId: "q-walk", slotIndex: 0, xpPaid: 12, reducedPool: null, lockedLogIds: [first.id, second.id] },
    ]);
    expect(result.progress[0].progress).toBe(15); // The extra 5 minutes are dropped.
  });

  it("TC-QUEST-006: pays exactly the quest's XP (Challenge Accepted is in game/achievements.ts)", () => {
    const log = logOf("FIT_WALK_L", 15);
    expect(settleQuests({ quests: [walkQuest], logs: [log], day: FRESH_DAY }).totalXp).toBe(12);
  });

  it("TC-QUEST-012: pays less for a quest whose pool other logs had already filled", () => {
    const gym = logOf("FIT_GYM_L", 30, 5); // Load 1: the Physical pool is now full.
    const walk = logOf("FIT_WALK_L", 15, 20);
    const first = settleQuests({ quests: [gymQuest, walkQuest], logs: [gym], day: dayOf([gym]) });
    expect(first.completed).toMatchObject([{ questId: "q-gym", xpPaid: 20, reducedPool: null }]);
    const second = settleQuests({ quests: [walkQuest], logs: [gym, walk], day: dayOf([gym, walk]) });
    expect(second.completed).toMatchObject([{ questId: "q-walk", xpPaid: 6, reducedPool: "PHYSICAL" }]);
    expect(second.totalXp).toBe(6);
  });

  it("TC-QUEST-019: a quest's own logs don't lower it, so two logs pay the same as one", () => {
    const quest = { ...gymQuest, objective: { ...gymQuest.objective, targetAmount: 45 } };
    const whole = [logOf("FIT_GYM_L", 45)];
    const split = [logOf("FIT_GYM_L", 30, 5), logOf("FIT_GYM_L", 15, 40)];
    for (const logs of [whole, split]) {
      expect(settleQuests({ quests: [quest], logs, day: dayOf(logs) }).completed).toMatchObject([
        { xpPaid: 20, reducedPool: null },
      ]);
    }
  });

  it("always pays a quest something, however full the pool", () => {
    const cheapest = { ...walkQuest, xpReward: 10 };
    const gym = logOf("FIT_GYM_H", 300, 5);
    const walk = logOf("FIT_WALK_L", 15, 20);
    expect(settleQuests({ quests: [cheapest], logs: [gym, walk], day: dayOf([gym, walk]) }).totalXp).toBe(1);
  });

  it("one log can complete two quests", () => {
    // A 30-minute Light gym session counts toward the gym quest; a walk quest needs a walk.
    const gym = logOf("FIT_GYM_L", 30);
    const walk = logOf("FIT_WALK_L", 15);
    const result = settleQuests({ quests: [gymQuest, walkQuest], logs: [gym, walk], day: FRESH_DAY });
    expect(result.completed.map((q) => q.questId)).toEqual(["q-walk", "q-gym"]);
    expect(result.totalXp).toBe(12 + 20);
  });

  it("TC-STREAK-010: a late-night log for yesterday counts toward quests picked before midnight only", () => {
    // Both quests are picked before the log: the gym quest at 12:10 AM, so on the new day.
    const beforeMidnight = { ...walkQuest, pickedOn: "2026-12-01" };
    const afterMidnight = { ...gymQuest, pickedOn: "2026-12-02" };
    const yes = { walk: logOf("FIT_WALK_L", 10), gym: logOf("FIT_GYM_L", 10) }; // dated 2026-12-01
    const no = { gym: { ...logOf("FIT_GYM_L", 20), gameDate: "2026-12-02" } };
    const result = settleQuests({ quests: [beforeMidnight, afterMidnight], logs: [yes.walk, yes.gym, no.gym], day: FRESH_DAY });
    expect(result.progress.map((q) => [q.questId, q.contributions])).toEqual([
      ["q-walk", [{ logId: yes.walk.id, amountCounted: 10 }]],
      ["q-gym", [{ logId: no.gym.id, amountCounted: 20 }]],
    ]);
  });

  it("EX-BACKFILL-005: a missed-day entry never counts toward a quest, even one active that day", () => {
    // The quest was picked on the filled-in day or earlier, and the entry was saved after the pick.
    const entry = { ...logOf("FIT_WALK_L", 15), missedDayEntry: true };
    const onTime = logOf("FIT_WALK_L", 5, 20);
    const alone = settleQuests({ quests: [walkQuest], logs: [entry], day: FRESH_DAY });
    expect(alone).toMatchObject({ completed: [], totalXp: 0, progress: [{ progress: 0, contributions: [] }] });
    // A later recalculation still skips it.
    const later = settleQuests({ quests: [walkQuest], logs: [entry, onTime], day: FRESH_DAY });
    expect(later.progress[0].contributions).toEqual([{ logId: onTime.id, amountCounted: 5 }]);
  });

  it("keeps counting an unfinished quest's logs on later days", () => {
    const later = { ...logOf("FIT_WALK_L", 15, 3 * 24 * 60), gameDate: "2026-12-04" };
    expect(settleQuests({ quests: [walkQuest], logs: [later], day: FRESH_DAY }).completed.map((q) => q.questId)).toEqual(["q-walk"]);
  });
});

describe("the room check", () => {
  const slotted = new Set(["Strength", "Endurance"]);
  const categories = new Set(["FITNESS"]);
  const deal = (full: ("PHYSICAL" | "MENTAL")[], excluded: string[], seed: number) => {
    const { eligible, fallbacks } = standardQuestCandidates(CATALOG, slotted, categories, new Set(full));
    return dealOffer({ eligible, fallbacks, excludedGroups: new Set(excluded), mentorLines: MENTOR_LINES, rng: seededRng(seed) });
  };
  const pools = (cards: { activityCode: string }[]) => cards.map((c) => poolOf(activity(c.activityCode).attribute));
  const restful = standardQuestCandidates(CATALOG, new Set(), new Set(), new Set(["PHYSICAL", "MENTAL"])).fallbacks
    .flat()
    .map((a) => a.activityGroup);

  it("TC-QUEST-013: deals no Physical card once the Physical pool is full, even for slotted skills", () => {
    const gym = logOf("FIT_GYM_L", 30);
    const day = dayOf([gym]);
    expect(fullPools(day.logs, day.optimal)).toEqual(new Set(["PHYSICAL"]));
    for (let seed = 1; seed <= 50; seed++) {
      expect(new Set(pools(deal([], [], seed)))).toEqual(new Set(["PHYSICAL"])); // Slotted skills come first.
      const cards = deal(["PHYSICAL"], [], seed);
      expect(cards).toHaveLength(3);
      expect(pools(cards)).not.toContain("PHYSICAL");
    }
  });

  it("replaces a retired card without repeating it, a card on show or one in use", () => {
    const { eligible, fallbacks } = standardQuestCandidates(CATALOG, new Set(["Hydration"]));
    const hydration = eligible.map((a) => a.activityGroup);
    const params = { eligible, fallbacks, mentorLines: MENTOR_LINES };
    for (let seed = 1; seed <= 50; seed++) {
      const card = dealReplacement({
        ...params,
        shownGroups: new Set(["HLT_MORNINGWATER", hydration[0]]),
        excludedGroups: new Set([hydration[1]]),
        rng: seededRng(seed),
      });
      expect(card?.activityGroup).toBe(hydration[2]);
    }
    expect(
      dealReplacement({ eligible: [], mentorLines: MENTOR_LINES, shownGroups: new Set(), excludedGroups: new Set(), rng: seededRng(1) }),
    ).toBeNull();
  });

  it("never rerolls into a full pool", () => {
    const { eligible, fallbacks } = standardQuestCandidates(CATALOG, slotted, categories, new Set(["PHYSICAL"]));
    for (let seed = 1; seed <= 50; seed++) {
      const result = rerollCard({
        rerollsLeft: 1,
        shownGroups: new Set(["FIT_GYM", "FIT_WALK"]),
        excludedGroups: new Set(),
        eligible,
        fallbacks,
        mentorLines: MENTOR_LINES,
        rng: seededRng(seed),
      });
      if (!result.ok) throw new Error(result.reason);
      expect(pools([result.card])).not.toContain("PHYSICAL");
    }
  });

  it("deals only Recovery cards with both pools full, and fewer once those run out", () => {
    const both: ("PHYSICAL" | "MENTAL")[] = ["PHYSICAL", "MENTAL"];
    expect(new Set(pools(deal(both, [], 1)))).toEqual(new Set(["RECOVERY"]));
    expect(deal(both, restful.slice(2), 1)).toHaveLength(2);
    expect(deal(both, restful, 1)).toEqual([]);
  });
});

describe("cardAtPosition", () => {
  it("TC-QUEST-003: finds the card on show at a position, never a card replaced by a reroll", () => {
    const cards = [
      { id: "a", position: 0, active: false },
      { id: "b", position: 0, active: true },
      { id: "c", position: 1, active: true },
    ];
    expect(cardAtPosition(cards, 0)?.id).toBe("b");
    expect(cardAtPosition(cards, 1)?.id).toBe("c");
    expect(cardAtPosition(cards, 2)).toBeNull();
  });
});

describe("Turn in amount (R2.2)", () => {
  it("is the target minus what has counted so far", () => {
    expect(amountStillNeeded(10, 0)).toBe(10);
    expect(amountStillNeeded(10, 4)).toBe(6);
  });

  it("is never below zero", () => {
    expect(amountStillNeeded(10, 10)).toBe(0);
    expect(amountStillNeeded(10, 12)).toBe(0);
  });

  it("rounds up uneven decimal sums so turning it in always completes the quest", () => {
    expect(amountStillNeeded(1, 0.3 + 0.3)).toBe(0.4);
    expect(amountStillNeeded(1, 0.1 + 0.2)).toBe(0.7);
    expect(amountStillNeeded(1, 0.333)).toBe(0.67);
    expect(0.333 + amountStillNeeded(1, 0.333)).toBeGreaterThanOrEqual(1);
  });
});
