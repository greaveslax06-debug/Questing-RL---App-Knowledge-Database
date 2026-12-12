import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseActivities, parseMentorLines } from "../catalog/catalog";
import { parseCsv } from "../catalog/csv";
import {
  amountStillNeeded,
  cardAtPosition,
  dealOffer,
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

  it("never deals any Sleep skill activity, even if the catalog marked it", () => {
    // The catalog no longer marks any Sleep activity STANDARD (sync of 2026-12-05), so
    // mark them here to check the rule still holds if a row is marked again.
    const marked = CATALOG.map((a) =>
      a.skillName === "Sleep" ? { ...a, questKinds: [...new Set([...a.questKinds, "STANDARD" as const])] } : a,
    );
    expect(marked.some((a) => a.skillName === "Sleep" && a.questKinds.includes("STANDARD"))).toBe(true);
    expect(eligibleStandardActivities(marked, STARTER_SKILLS).filter((a) => a.skillName === "Sleep")).toEqual([]);
  });

  it("skips retired activities", () => {
    const retired = CATALOG.map((a) => (a.code === "FIT_GYM_L" ? { ...a, active: false } : a));
    expect(eligibleStandardActivities(retired, STARTER_SKILLS).map((a) => a.code)).not.toContain("FIT_GYM_L");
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
    // The Sleep rule still holds in the fallbacks.
    expect(fallbacks.flat().some((a) => a.skillName === "Sleep")).toBe(false);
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

  it("only accepts the same activity for COUNT, REPS, PAGES and LITERS objectives", () => {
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
    const result = settleQuests({ quests: [walkQuest], logs: [log] });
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
    const result = settleQuests({ quests: [walkQuest], logs: [after, second, first] });
    expect(result.completed).toEqual([
      { questId: "q-walk", slotIndex: 0, xpReward: 12, lockedLogIds: [first.id, second.id] },
    ]);
    expect(result.progress[0].progress).toBe(15); // The extra 5 minutes are dropped.
  });

  it("TC-QUEST-006: pays exactly the quest's XP (Challenge Accepted is in game/achievements.ts)", () => {
    const log = logOf("FIT_WALK_L", 15);
    expect(settleQuests({ quests: [walkQuest], logs: [log] }).totalXp).toBe(12);
  });

  it("one log can complete two quests", () => {
    // A 30-minute Light gym session counts toward the gym quest; a walk quest needs a walk.
    const gym = logOf("FIT_GYM_L", 30);
    const walk = logOf("FIT_WALK_L", 15);
    const result = settleQuests({ quests: [gymQuest, walkQuest], logs: [gym, walk] });
    expect(result.completed.map((q) => q.questId)).toEqual(["q-walk", "q-gym"]);
    expect(result.totalXp).toBe(12 + 20);
  });

  it("TC-STREAK-010: a late-night log for yesterday counts toward quests picked before midnight only", () => {
    // Both quests are picked before the log: the gym quest at 12:10 AM, so on the new day.
    const beforeMidnight = { ...walkQuest, pickedOn: "2026-12-01" };
    const afterMidnight = { ...gymQuest, pickedOn: "2026-12-02" };
    const yes = { walk: logOf("FIT_WALK_L", 10), gym: logOf("FIT_GYM_L", 10) }; // dated 2026-12-01
    const no = { gym: { ...logOf("FIT_GYM_L", 20), gameDate: "2026-12-02" } };
    const result = settleQuests({ quests: [beforeMidnight, afterMidnight], logs: [yes.walk, yes.gym, no.gym] });
    expect(result.progress.map((q) => [q.questId, q.contributions])).toEqual([
      ["q-walk", [{ logId: yes.walk.id, amountCounted: 10 }]],
      ["q-gym", [{ logId: no.gym.id, amountCounted: 20 }]],
    ]);
  });

  it("EX-BACKFILL-005: a missed-day entry never counts toward a quest, even one active that day", () => {
    // The quest was picked on the filled-in day or earlier, and the entry was saved after the pick.
    const entry = { ...logOf("FIT_WALK_L", 15), missedDayEntry: true };
    const onTime = logOf("FIT_WALK_L", 5, 20);
    const alone = settleQuests({ quests: [walkQuest], logs: [entry] });
    expect(alone).toMatchObject({ completed: [], totalXp: 0, progress: [{ progress: 0, contributions: [] }] });
    // A later recalculation still skips it.
    const later = settleQuests({ quests: [walkQuest], logs: [entry, onTime] });
    expect(later.progress[0].contributions).toEqual([{ logId: onTime.id, amountCounted: 5 }]);
  });

  it("keeps counting an unfinished quest's logs on later days", () => {
    const later = { ...logOf("FIT_WALK_L", 15, 3 * 24 * 60), gameDate: "2026-12-04" };
    expect(settleQuests({ quests: [walkQuest], logs: [later] }).completed.map((q) => q.questId)).toEqual(["q-walk"]);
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
