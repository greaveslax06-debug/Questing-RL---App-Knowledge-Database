import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseActivities, parseMentorLines } from "../catalog/catalog";
import { parseCsv } from "../catalog/csv";
import { fullPools, logLoad, poolOf, type DayPools } from "./attributes";
import type { QuestRarity } from "./config";
import { shiftGameDate } from "./gameDay";
import {
  amountStillNeeded,
  cardAtPosition,
  cardCandidates,
  allOnActiveQuests,
  changeCard,
  changedMentorLine,
  chosenGroups,
  dealFreshCards,
  dealOffer,
  dealReplacement,
  emptyQuestSlots,
  eligibleStandardActivities,
  freshQuestsDue,
  isQuestStale,
  isSealed,
  justCompletedGroups,
  logCountsToward,
  objectiveProgress,
  pickBlock,
  rerollCard,
  rollQuestXp,
  skillHasQuests,
  slotRerollsLeft,
  standardQuestCandidates,
  visibleQuestSlots,
  type CardSource,
  type ProgressLog,
  type QuestActivity,
  type Rng,
} from "./quests";
import { settleEditedQuests, settleQuests } from "./settle";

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
    doneAt: new Date(PICKED_AT.getTime() + minutesAfterPick * 60 * 1000),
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

// ---------------------------------------------------------------------------
// Quest cards in the quest round (Q3)
// ---------------------------------------------------------------------------

const NONE: ReadonlySet<string> = new Set();
const RANDOM: CardSource = { kind: "RANDOM" };
const strength: CardSource = { kind: "ATTRIBUTE", attribute: "STR" };
const tennis: CardSource = { kind: "SKILL", skillId: "Tennis" };

type Situation = Partial<Parameters<typeof cardCandidates>[1]>;
const candidates = (source: CardSource, situation: Situation = {}) =>
  cardCandidates(source, {
    catalog: CATALOG,
    slottedSkillIds: STARTER_SKILLS,
    chosen: NONE,
    activeQuests: [],
    openCards: [],
    justCompleted: [],
    fullPools: new Set(),
    ...situation,
  });
const deal = (source: CardSource, seed: number, situation: Situation = {}) =>
  dealOffer({ ...candidates(source, situation), mentorLines: MENTOR_LINES, rng: seededRng(seed) });
/** Rerolls one card of an offer that shows `shown`. */
const reroll = (source: CardSource, shown: string[], seed: number, situation: Situation = {}, rerollsLeft = 3) =>
  rerollCard({
    ...candidates(source, { ...situation, openCards: [...(situation.openCards ?? []), ...shown.map(activity)] }),
    shownGroups: new Set(shown.map((code) => activity(code).activityGroup)),
    rerollsLeft,
    mentorLines: MENTOR_LINES,
    rng: seededRng(seed),
  });
const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

describe("Random cards", () => {
  it("TC-QUEST-023: never deals an activity that waits to be chosen, until the player has chosen it", () => {
    for (const seed of SEEDS) {
      for (const card of deal(RANDOM, seed, { slottedSkillIds: new Set(["Recovery"]) })) {
        expect(activity(card.activityCode).randomPool).toBe("EVERYONE");
      }
    }
    const chosen = new Set(["HLT_PT"]);
    const dealt = SEEDS.flatMap((seed) => deal(RANDOM, seed, { slottedSkillIds: new Set(["Recovery"]), chosen }));
    expect(dealt.map((c) => c.activityCode)).toContain("HLT_PT_L");
  });

  it("holds back waiting activities on rerolls too", () => {
    const shown = ["HLT_MASSAGE_L", "FIT_GYM_L", "FIT_WALK_L"];
    for (const seed of SEEDS) {
      const result = reroll(RANDOM, shown, seed, { slottedSkillIds: new Set(["Recovery"]) });
      expect(result.ok && activity(result.card.activityCode).randomPool).toBe("EVERYONE");
    }
  });

  it("TC-QUEST-013: leaves out full load pools and the slot's just completed activity", () => {
    const fullPools = new Set(["PHYSICAL"] as const);
    for (const seed of SEEDS) {
      for (const card of deal(RANDOM, seed, { fullPools, justCompleted: ["HLT_WINDDOWN"] })) {
        expect(poolOf(activity(card.activityCode).attribute)).not.toBe("PHYSICAL");
        expect(card.activityGroup).not.toBe("HLT_WINDDOWN");
      }
    }
  });

  it("deals only Light versions of activities that aren't in use, for 10 to 25 XP", () => {
    const activeQuests = [activity("FIT_GYM_H")]; // A modified quest: the whole activity is taken.
    const xp = new Set<number>();
    for (const seed of SEEDS) {
      const cards = deal(RANDOM, seed, { activeQuests });
      expect(new Set(cards.map((c) => c.activityGroup)).size).toBe(3);
      for (const card of cards) {
        expect(activity(card.activityCode).intensity).toBe("LIGHT");
        expect(card.activityGroup).not.toBe("FIT_GYM");
        xp.add(card.xpReward);
      }
    }
    expect([Math.min(...xp), Math.max(...xp)]).toEqual([10, 25]);
  });
});

describe("cards from an attribute", () => {
  it("deals activities that raise it for a rolled reward, even when its load pool is full", () => {
    const xp = new Set<number>();
    for (const seed of SEEDS) {
      const cards = deal(strength, seed, { fullPools: new Set(["PHYSICAL"]) });
      expect(cards).toHaveLength(3);
      for (const card of cards) {
        const a = activity(card.activityCode);
        expect([a.attribute, a.intensity, a.randomPool]).toEqual(["STR", "LIGHT", "EVERYONE"]);
        xp.add(card.xpReward);
      }
    }
    expect([Math.min(...xp), Math.max(...xp)]).toEqual([10, 25]);
  });

  it("deals an activity that waits once it's chosen", () => {
    const chosen = new Set(["HOB_CLIMB"]);
    const dealt = SEEDS.flatMap((seed) => deal(strength, seed, { chosen })).map((c) => c.activityCode);
    expect(dealt).toContain("HOB_CLIMB_L");
  });

  it("fills up with other versions, lightest first, when too few activities are free", () => {
    const light = candidates(strength).eligible.filter((a) => a.randomPool === "EVERYONE");
    const openCards = light.filter((a) => a.activityGroup !== "FIT_GYM");
    for (const seed of SEEDS.slice(0, 30)) {
      const cards = deal(strength, seed, { openCards });
      expect(cards[0].activityCode).toBe("FIT_GYM_L");
      for (const card of cards.slice(1)) expect(activity(card.activityCode).intensity).toBe("MODERATE");
      expect(new Set(cards.map((c) => c.activityCode)).size).toBe(3);
    }
  });

  it("can deal every built attribute", () => {
    for (const attribute of ["STR", "END", "DEX", "KNO", "FOC", "CHA"] as const) {
      expect(deal({ kind: "ATTRIBUTE", attribute }, 1)).toHaveLength(3);
    }
  });
});

describe("cards from a skill", () => {
  it("TC-QUEST-022: Tennis deals its three versions, each for 10 XP at its own default amount", () => {
    for (const seed of SEEDS.slice(0, 30)) {
      const cards = deal(tennis, seed, { fullPools: new Set(["PHYSICAL"]) });
      expect(cards.map((c) => [c.activityCode, c.targetAmount, c.xpReward])).toEqual([
        ["HOB_TENNIS_L", 15, 10],
        ["HOB_TENNIS_M", 60, 10],
        ["HOB_TENNIS_H", 90, 10],
      ]);
    }
  });

  it("deals different activities while the skill has them", () => {
    for (const seed of SEEDS.slice(0, 30)) {
      const cards = deal({ kind: "SKILL", skillId: "Strength" }, seed);
      expect(new Set(cards.map((c) => c.activityGroup)).size).toBe(3);
      for (const card of cards) expect(activity(card.activityCode).skillName).toBe("Strength");
    }
  });

  it("deals the versions that aren't on another open card", () => {
    const cards = deal(tennis, 1, { openCards: [activity("HOB_TENNIS_M")] });
    expect(cards.map((c) => c.activityCode)).toEqual(["HOB_TENNIS_L", "HOB_TENNIS_H"]);
  });

  it("TC-QUEST-024: deals no version of an activity that's already an active quest", () => {
    expect(deal(tennis, 1, { activeQuests: [activity("HOB_TENNIS_M")] })).toEqual([]);
    // With other activities free, only the active one is left out.
    for (const seed of SEEDS.slice(0, 30)) {
      for (const card of deal(strength, seed, { activeQuests: [activity("FIT_GYM_L")] })) {
        expect(card.activityGroup).not.toBe("FIT_GYM");
      }
    }
  });

  it("isn't offered for a skill with no Standard quests", () => {
    expect(skillHasQuests(CATALOG, "Tennis")).toBe(true);
    expect(skillHasQuests(CATALOG, "Camping")).toBe(false);
    expect(deal({ kind: "SKILL", skillId: "Camping" }, 1)).toEqual([]);
  });
});

describe("a skill or attribute already on a quest", () => {
  const eligible = (skill: string) =>
    cardCandidates({ kind: "SKILL", skillId: activity(skill).skillId }, {
      catalog: CATALOG, slottedSkillIds: new Set(), chosen: new Set(), activeQuests: [], openCards: [], justCompleted: [], fullPools: new Set(),
    }).eligible;

  it("TC-QUEST-024: says so when its only activity is an active quest, in any version", () => {
    expect(allOnActiveQuests(eligible("HOB_TENNIS_L"), [activity("HOB_TENNIS_M")])).toBe(true);
    expect(allOnActiveQuests(eligible("HOB_TENNIS_L"), [])).toBe(false);
  });

  it("doesn't while another of its activities is free", () => {
    const cardio = eligible("FIT_WALK_L");
    expect(new Set(cardio.map((a) => a.activityGroup)).size).toBeGreaterThan(1);
    expect(allOnActiveQuests(cardio, [activity("FIT_WALK_L")])).toBe(false);
  });
});

describe("rerolls per slot", () => {
  it("TC-QUEST-004: gives each slot 3 a game day, and starts over the next day", () => {
    expect(slotRerollsLeft(null, "2026-12-07")).toBe(3);
    expect(slotRerollsLeft({ gameDate: "2026-12-07", count: 1 }, "2026-12-07")).toBe(2);
    expect(slotRerollsLeft({ gameDate: "2026-12-07", count: 3 }, "2026-12-07")).toBe(0);
    expect(slotRerollsLeft({ gameDate: "2026-12-07", count: 3 }, "2026-12-08")).toBe(3);
    expect(reroll(RANDOM, ["FIT_GYM_L"], 1, {}, 0)).toEqual({ ok: false, reason: "NO_REROLLS_LEFT" });
  });

  it("draws from the same attribute or skill, and never a card on show", () => {
    for (const seed of SEEDS) {
      const shown = ["FIT_GYM_L", "FIT_PUSHUPS_L", "FIT_SQUATS_L"];
      const result = reroll(strength, shown, seed);
      if (!result.ok) throw new Error(result.reason);
      expect(activity(result.card.activityCode).attribute).toBe("STR");
      expect(shown).not.toContain(result.card.activityCode);
      expect(result.rerollsLeft).toBe(2);
    }
  });

  it("finds a version that isn't on show, for the flat reward", () => {
    const result = reroll(tennis, ["HOB_TENNIS_L", "HOB_TENNIS_M"], 1);
    expect(result).toMatchObject({ ok: true, card: { activityCode: "HOB_TENNIS_H", xpReward: 10 } });
  });

  it("refuses, without using a reroll, when there's nothing new to deal", () => {
    // A refusal carries no count, so the caller has nothing to save.
    const all = ["HOB_TENNIS_L", "HOB_TENNIS_M", "HOB_TENNIS_H"];
    expect(reroll(tennis, all, 1)).toEqual({ ok: false, reason: "NO_ELIGIBLE_ACTIVITY" });
  });
});

describe("activities that wait to be chosen", () => {
  const chosen = (by: { logged?: string[]; slotted?: string[]; changedInto?: string[] }) => [
    ...chosenGroups({
      catalog: CATALOG,
      loggedGroups: by.logged ?? [],
      slottedSkillIds: new Set(by.slotted ?? []),
      changedIntoGroups: by.changedInto ?? [],
    }),
  ];

  it("are chosen by a log, a slotted skill, or a changed card that was picked", () => {
    expect(chosen({})).toEqual([]);
    expect(chosen({ logged: ["HLT_PT"] })).toEqual(["HLT_PT"]);
    expect(chosen({ slotted: ["Tennis"] })).toEqual(["HOB_TENNIS"]);
    expect(chosen({ changedInto: ["HOB_GOLF"] })).toEqual(["HOB_GOLF"]);
  });

  it("leave out activities anyone can be dealt", () => {
    expect(chosen({ logged: ["FIT_GYM"], slotted: ["Drawing"], changedInto: ["FIT_WALK"] })).toEqual([]);
  });
});

describe("changing a card", () => {
  const dealt = { activityCode: "CAR_NETWORK_L", targetAmount: 1, xpReward: 18 };
  const change = (
    activityCode: string,
    targetAmount?: number,
    params: Partial<Parameters<typeof changeCard>[0]> = {},
  ) => changeCard({ dealt, change: { activityCode, targetAmount }, catalog: CATALOG, level: 2, activeQuests: [], otherCards: [], modifiedToday: NONE, ...params });
  const reasonOf = (result: ReturnType<typeof change>) => (result.ok ? null : result.reason);

  it("TC-QUEST-020: fills in the version's default and pays 10 XP, and a reset brings back 18", () => {
    expect(change("HOB_TENNIS_M")).toEqual({
      ok: true,
      quest: { activityCode: "HOB_TENNIS_M", targetAmount: 60 },
      xpReward: 10,
      modified: true,
    });
    expect(change("CAR_NETWORK_L", 1)).toEqual({
      ok: true,
      quest: { activityCode: "CAR_NETWORK_L", targetAmount: 1 },
      xpReward: 18,
      modified: false,
    });
  });

  it("EX-XP-017: pays 10 XP for any difference, the target or the version alone included", () => {
    expect(change("CAR_NETWORK_L", 2)).toMatchObject({ xpReward: 10, modified: true });
    expect(change("CAR_NETWORK_M")).toMatchObject({ xpReward: 10, modified: true });
  });

  it("TC-QUEST-034: the target picks the version, from the Light default up", () => {
    const run = (target?: number) => change("FIT_RUN_L", target);
    expect(run()).toMatchObject({ quest: { activityCode: "FIT_RUN_L", targetAmount: 15 }, xpReward: 10 });
    expect([29, 30, 59, 60].map((t) => { const r = run(t); return r.ok && r.quest.activityCode; })).toEqual([
      "FIT_RUN_L",
      "FIT_RUN_M",
      "FIT_RUN_M",
      "FIT_RUN_H",
    ]);
    for (const target of [14, 10, 0, -5, Number.NaN]) expect(reasonOf(run(target))).toBe("TARGET_TOO_LOW");
    expect(isSealed(activity("FIT_RUN_H"), "YES")).toBe(true);
    expect(isSealed(activity("FIT_RUN_M"), "YES")).toBe(false);
  });

  it("EX-XP-012: a long run sent as a Light one is still Heavy, and a short one sent as Heavy is Light", () => {
    expect(change("FIT_RUN_L", 60)).toMatchObject({ quest: { activityCode: "FIT_RUN_H", targetAmount: 60 } });
    expect(change("FIT_RUN_H", 15)).toMatchObject({ quest: { activityCode: "FIT_RUN_L", targetAmount: 15 } });
    expect(change("FIT_RUN_H")).toMatchObject({ quest: { activityCode: "FIT_RUN_L", targetAmount: 15 } });
  });

  it("keeps the chosen action when versions are different ones, from its own default up", () => {
    expect(change("HOB_GOLF_M")).toMatchObject({ quest: { activityCode: "HOB_GOLF_M", targetAmount: 45 } });
    expect(change("HOB_GOLF_M", 300)).toMatchObject({ quest: { activityCode: "HOB_GOLF_M", targetAmount: 300 } });
    expect(reasonOf(change("HOB_GOLF_M", 44))).toBe("TARGET_TOO_LOW");
  });

  it("TC-QUEST-025: lets the target go up to the activity's maximum per log, and no further", () => {
    expect(change("FIT_PUSHUPS_L", 300)).toMatchObject({ ok: true, quest: { targetAmount: 300 } });
    expect(reasonOf(change("FIT_PUSHUPS_L", 301))).toBe("TARGET_TOO_HIGH");
    expect(reasonOf(change("FIT_PUSHUPS_L", Number.POSITIVE_INFINITY))).toBe("TARGET_TOO_HIGH");
  });

  it("EX-XP-012: takes any active activity, even one that's never dealt, but not sleep, naps or retired ones", () => {
    expect(change("HLT_PT_L").ok).toBe(true);
    expect(change("HOB_CAMP_M").ok).toBe(true);
    for (const code of ["HLT_SLEEP_L", "HLT_NAP_L", "HLT_MORNINGWATER_L", "MADE_UP"]) {
      expect(reasonOf(change(code)), code).toBe("ACTIVITY_NOT_ALLOWED");
    }
  });

  it("refuses an activity in an active quest or on another card, in any version", () => {
    const gym = [activity("FIT_GYM_L")];
    expect(reasonOf(change("FIT_GYM_H", undefined, { activeQuests: gym }))).toBe("ACTIVITY_IN_USE");
    expect(reasonOf(change("FIT_GYM_H", undefined, { otherCards: gym }))).toBe("ACTIVITY_IN_USE");
  });

  it("refuses to change a card's own activity while it's an active quest, but still resets it", () => {
    const activeQuests = [activity("CAR_NETWORK_L")];
    expect(reasonOf(change("CAR_NETWORK_L", 2, { activeQuests }))).toBe("ACTIVITY_IN_USE");
    expect(change("CAR_NETWORK_L", 1, { activeQuests })).toMatchObject({ ok: true, xpReward: 18, modified: false });
  });

  it("lets a Tennis card raise its own target next to other Tennis cards", () => {
    const params = {
      dealt: { activityCode: "HOB_TENNIS_M", targetAmount: 60, xpReward: 10 },
      otherCards: [activity("HOB_TENNIS_L"), activity("HOB_TENNIS_H")],
    };
    expect(change("HOB_TENNIS_M", 75, params)).toMatchObject({ ok: true, modified: true });
    expect(reasonOf(change("HOB_TENNIS_L", undefined, params))).toBe("ACTIVITY_IN_USE");
  });

  it("lets a Guitar card take any target next to other Guitar cards, and go back to what was dealt", () => {
    const params = {
      dealt: { activityCode: "HOB_GUITAR_M", targetAmount: 30, xpReward: 10 },
      otherCards: [activity("HOB_GUITAR_L"), activity("HOB_GUITAR_H")],
    };
    expect(change("HOB_GUITAR_L", 60, params)).toMatchObject({ quest: { activityCode: "HOB_GUITAR_H" }, modified: true });
    expect(change("HOB_GUITAR_L", 30, params)).toMatchObject({ quest: { activityCode: "HOB_GUITAR_M" }, modified: false });
    expect(reasonOf(change("HOB_GUITAR_L", 30, { otherCards: params.otherCards }))).toBe("ACTIVITY_IN_USE");
  });

  it("starts at Level 2", () => {
    expect(reasonOf(change("HOB_TENNIS_M", undefined, { level: 1 }))).toBe("LEVEL_TOO_LOW");
  });

  it("EX-XP-007: allows one modified quest per activity a day, but still a reset to that activity", () => {
    const modifiedToday = new Set(["HOB_TENNIS", "CAR_NETWORK"]);
    expect(reasonOf(change("HOB_TENNIS_L", undefined, { modifiedToday }))).toBe("ALREADY_MODIFIED_TODAY");
    expect(reasonOf(change("CAR_NETWORK_L", 2, { modifiedToday }))).toBe("ALREADY_MODIFIED_TODAY");
    expect(change("CAR_NETWORK_L", 1, { modifiedToday })).toMatchObject({ ok: true, xpReward: 18, modified: false });
  });
});

describe("the mentor line of a changed card (R6.1)", () => {
  const speakerOf = (id: string | null) => MENTOR_LINES.find((l) => l.id === id)?.speaker;
  const lineFor = (category: string, current: { id: string; category: string } | null = null, seed = 1) =>
    changedMentorLine({ dealtCategory: "CAREER", category, current, mentorLines: MENTOR_LINES, rng: seededRng(seed) });

  it("TC-QUEST-020: a Networking card changed to Tennis gets one of Bard Wren's final lines", () => {
    expect(activity("CAR_NETWORK_L").category).toBe("CAREER");
    const { category } = activity("HOB_TENNIS_M");
    const drawn = new Set(SEEDS.map((seed) => lineFor(category, null, seed)));
    expect(drawn.size).toBeGreaterThan(1);
    for (const id of drawn) {
      expect(speakerOf(id)).toBe("Bard Wren");
      expect(MENTOR_LINES.find((l) => l.id === id)?.status).toBe("FINAL");
    }
  });

  it("keeps the original line within its own category, and when a card comes back to it", () => {
    expect(lineFor("CAREER")).toBeNull();
    expect(lineFor("CAREER", { id: "HOB_01", category: "HOBBIES" })).toBeNull();
  });

  it("keeps the new line while the card stays in that category, and draws again when it moves on", () => {
    const current = { id: "HOB_01", category: "HOBBIES" };
    for (const seed of SEEDS) expect(lineFor("HOBBIES", current, seed)).toBe("HOB_01");
    expect(speakerOf(lineFor("FITNESS", current))).toBe("Ranger Vale");
  });
});

describe("sealed cards", () => {
  const sealed = (code: string) => isSealed(activity(code), "YES");

  it("seal Tennis - Match, but not lighter Tennis, for a player with an exercise limitation", () => {
    expect(deal(tennis, 1).map((c) => sealed(c.activityCode))).toEqual([false, false, true]);
  });

  it("cover Heavy versions in Fitness and Sports, and any that train Strength or Endurance", () => {
    for (const code of ["FIT_GYM_H", "FIT_STRETCH_H", "HOB_GOLF_H", "HOB_GARDEN_H", "HOB_PADDLE_H"]) {
      expect(sealed(code), code).toBe(true);
    }
    for (const code of ["FIT_GYM_M", "HLT_PT_H", "EDU_STUDY_H", "HOB_GUITAR_H", "HOB_FISHING_H"]) {
      expect(sealed(code), code).toBe(false);
    }
  });

  it("only with a Yes to the exercise limitation", () => {
    for (const answer of ["NO", "UNSPECIFIED", null] as const) expect(isSealed(activity("FIT_GYM_H"), answer)).toBe(false);
  });
});

describe("picking a card", () => {
  const pick = (code: string, params: Partial<Parameters<typeof pickBlock>[0]> = {}) =>
    pickBlock({ activity: activity(code), modified: false, activeQuests: [], exerciseLimitation: null, modifiedToday: NONE, ...params });

  it("EX-XP-018: refuses an activity that's already an active quest, in any version", () => {
    const activeQuests = [activity("HOB_TENNIS_M")];
    for (const code of ["HOB_TENNIS_L", "HOB_TENNIS_M", "HOB_TENNIS_H"]) {
      expect(pick(code, { activeQuests }), code).toBe("ACTIVITY_IN_USE");
    }
    expect(pick("FIT_GYM_L", { activeQuests })).toBeNull();
  });

  it("refuses a sealed card, dealt or modified", () => {
    expect(pick("HOB_TENNIS_H", { exerciseLimitation: "YES" })).toBe("SEALED");
    expect(pick("HOB_TENNIS_H", { exerciseLimitation: "YES", modified: true })).toBe("SEALED");
    expect(pick("HOB_TENNIS_H", { exerciseLimitation: "NO" })).toBeNull();
    expect(pick("HOB_TENNIS_M", { exerciseLimitation: "YES" })).toBeNull();
  });

  it("EX-XP-007: refuses a second modified quest for an activity that day, but not a dealt one", () => {
    const modifiedToday = new Set(["HOB_TENNIS"]);
    expect(pick("HOB_TENNIS_L", { modified: true, modifiedToday })).toBe("ALREADY_MODIFIED_TODAY");
    expect(pick("HOB_TENNIS_L", { modifiedToday })).toBeNull();
    expect(pick("FIT_GYM_L", { modified: true, modifiedToday })).toBeNull();
  });
});

describe("the daily fresh quests question", () => {
  const due = (params: Partial<Parameters<typeof freshQuestsDue>[0]> = {}) =>
    freshQuestsDue({ today: "2026-12-08", answeredOn: "2026-12-07", cardsDealtOn: ["2026-12-07"], ...params });

  it("TC-QUEST-021: asks once on a new game day with cards from an earlier day", () => {
    expect(due()).toBe(true);
    expect(due({ answeredOn: null })).toBe(true);
    expect(due({ answeredOn: "2026-12-08" })).toBe(false);
  });

  it("TC-QUEST-021: doesn't ask with no open cards, or when all of them were dealt today", () => {
    expect(due({ cardsDealtOn: [] })).toBe(false);
    expect(due({ cardsDealtOn: ["2026-12-08", "2026-12-08"], answeredOn: null })).toBe(false);
    expect(due({ cardsDealtOn: ["2026-12-08", "2026-12-05"] })).toBe(true);
  });
});

describe("the fresh cards a Yes deals", () => {
  const today = "2026-12-08";
  /** An offer showing `shown`, each card with the day it was dealt. */
  const fresh = (shown: [string, string][], seed: number, situation: Situation = {}, source: CardSource = RANDOM) =>
    dealFreshCards({
      ...candidates(source, { openCards: shown.map(([code]) => activity(code)), ...situation }),
      today,
      cards: shown.map(([, dealtOn], position) => ({ position, dealtOn })),
      shown: shown.map(([code]) => activity(code)),
      mentorLines: MENTOR_LINES,
      rng: seededRng(seed),
    });

  it("TC-QUEST-021: replaces every card from an earlier day with an activity that wasn't on show", () => {
    const shown: [string, string][] = [["FIT_GYM_L", "2026-12-07"], ["FIT_WALK_L", "2026-12-07"], ["CAR_NETWORK_L", "2026-12-04"]];
    for (const seed of SEEDS) {
      const dealt = fresh(shown, seed);
      expect(dealt.map((d) => d.position)).toEqual([0, 1, 2]);
      expect(new Set(dealt.map((d) => d.card.activityGroup)).size).toBe(3);
      for (const { card } of dealt) expect(["FIT_GYM", "FIT_WALK", "CAR_NETWORK"]).not.toContain(card.activityGroup);
    }
  });

  it("leaves a card dealt today, such as a rerolled one", () => {
    const shown: [string, string][] = [["FIT_GYM_L", "2026-12-07"], ["FIT_WALK_L", today], ["CAR_NETWORK_L", "2026-12-07"]];
    expect(fresh(shown, 1).map((d) => d.position)).toEqual([0, 2]);
    expect(fresh(shown.map(([code]) => [code, today]), 1)).toEqual([]);
  });

  it("fills up an offer that was dealt short", () => {
    expect(fresh([["HLT_MASSAGE_L", "2026-12-07"]], 1).map((d) => d.position)).toEqual([0, 1, 2]);
  });

  it("keeps the last older cards when there's too little new to deal", () => {
    const shown: [string, string][] = [["FIT_GYM_L", "2026-12-07"], ["FIT_WALK_L", "2026-12-07"]];
    const catalog = ["FIT_GYM_L", "FIT_WALK_L", "FIT_SQUATS_L"].map(activity);
    expect(fresh(shown, 1, { catalog }).map((d) => [d.position, d.card.activityCode])).toEqual([[0, "FIT_SQUATS_L"]]);
  });

  const old = (...codes: string[]): [string, string][] => codes.map((code) => [code, "2026-12-07"]);

  it("TC-QUEST-026: replaces Strength cards with new Strength cards", () => {
    for (const seed of SEEDS) {
      const dealt = fresh(old("FIT_GYM_L", "FIT_SQUATS_L", "FIT_PUSHUPS_L"), seed, {}, { kind: "ATTRIBUTE", attribute: "STR" });
      expect(dealt.map((d) => d.position)).toEqual([0, 1, 2]);
      for (const { card } of dealt) {
        expect(activity(card.activityCode).attribute).toBe("STR");
        expect(["FIT_GYM_L", "FIT_SQUATS_L", "FIT_PUSHUPS_L"]).not.toContain(card.activityCode);
      }
    }
  });

  it("deals a skill's fresh cards from that skill, for the flat 10 XP", () => {
    const tennis: CardSource = { kind: "SKILL", skillId: "Tennis" };
    const dealt = fresh(old("HOB_TENNIS_L"), 1, {}, tennis);
    expect(dealt.map((d) => [d.card.activityCode, d.card.xpReward])).toEqual([["HOB_TENNIS_M", 10], ["HOB_TENNIS_H", 10]]);
    // Every version is on show already, so there's nothing fresher to deal.
    expect(fresh(old("HOB_TENNIS_L", "HOB_TENNIS_M", "HOB_TENNIS_H"), 1, {}, tennis)).toEqual([]);
  });

  it("never deals a version that was on show in another slot, even once that card is gone", () => {
    const dealt = dealFreshCards({
      ...candidates({ kind: "SKILL", skillId: "Tennis" }, { openCards: [activity("HOB_TENNIS_L")] }),
      today,
      cards: [{ position: 0, dealtOn: "2026-12-07" }],
      shown: [activity("HOB_TENNIS_L"), activity("HOB_TENNIS_M")],
      mentorLines: MENTOR_LINES,
      rng: seededRng(1),
    });
    expect(dealt.map((d) => d.card.activityCode)).toEqual(["HOB_TENNIS_H"]);
  });
});

describe("stale quests", () => {
  // 2026-12-07 is a Monday.
  const stale = (today: string, params: Partial<Parameters<typeof isQuestStale>[0]> = {}) =>
    isQuestStale({ today, pickedOn: "2026-12-07", lastProgressOn: null, lastKeptOn: null, ...params });

  it("TC-QUEST-008: picked or last moved on Monday, asks on Thursday", () => {
    expect(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-14"].map((day) => stale(day))).toEqual([
      false,
      false,
      false,
      true,
      true,
    ]);
    const moved = { pickedOn: "2026-12-01", lastProgressOn: "2026-12-07" };
    expect([stale("2026-12-09", moved), stale("2026-12-10", moved)]).toEqual([false, true]);
  });

  it("starts the days again with a keep or with progress, whichever is latest", () => {
    const kept = { lastProgressOn: "2026-12-08", lastKeptOn: "2026-12-11" };
    expect([stale("2026-12-13", kept), stale("2026-12-14", kept)]).toEqual([false, true]);
    const moved = { lastProgressOn: "2026-12-12", lastKeptOn: "2026-12-11" };
    expect([stale("2026-12-14", moved), stale("2026-12-15", moved)]).toEqual([false, true]);
  });

  it("doesn't count a date skipped by a time zone change", () => {
    const passedOver = ["2026-12-01", "2026-12-09"];
    expect([stale("2026-12-10", { passedOver }), stale("2026-12-11", { passedOver })]).toEqual([false, true]);
  });

  it("gives Rare and Epic quests 7 days", () => {
    const quest = { pickedOn: "2026-12-07", lastProgressOn: null, lastKeptOn: null };
    const staleOn = (rarity: QuestRarity) =>
      [1, 2, 3, 4, 5, 6, 7].find((days) => isQuestStale({ ...quest, rarity, today: shiftGameDate("2026-12-07", days) }));
    expect((["COMMON", "UNCOMMON", "RARE", "EPIC"] as const).map(staleOn)).toEqual([3, 3, 7, 7]);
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

    it("skips nothing when the slot's latest quest was dropped or swapped, or the slot has none", () => {
      for (const status of ["DROPPED", "SWAPPED"] as const) {
        expect(
          justCompletedGroups([
            { status: "COMPLETED", endedAt: at(8), activityGroups: ["FIT_WALK"] },
            { status, endedAt: at(9), activityGroups: ["FIT_GYM"] },
          ]),
        ).toEqual([]);
      }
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
    kind: "STANDARD" as const,
    slotIndex: 0,
    pickedAt: PICKED_AT,
    pickedOn: PICKED_ON,
    xpReward: 12,
    rarity: "COMMON" as const,
    objective: { id: "o-walk", activity: activity("FIT_WALK_L"), targetAmount: 15 },
  };
  const gymQuest = {
    id: "q-gym",
    kind: "STANDARD" as const,
    slotIndex: 1,
    pickedAt: PICKED_AT,
    pickedOn: PICKED_ON,
    xpReward: 20,
    rarity: "COMMON" as const,
    objective: { id: "o-gym", activity: activity("FIT_GYM_L"), targetAmount: 30 },
  };

  it("records progress without completing a quest that hasn't reached its target", () => {
    const log = logOf("FIT_WALK_L", 10);
    const result = settleQuests({ quests: [walkQuest], logs: [log], poolsOn: () => FRESH_DAY });
    expect(result.progress).toEqual([
      { questId: "q-walk", objectiveId: "o-walk", contributions: [{ logId: log.id, amountCounted: 10 }], progress: 10, lastProgressOn: log.gameDate },
    ]);
    expect(result.completed).toEqual([]);
    expect(result.totalXp).toBe(0);
  });

  it("dates a quest's last progress by the latest day its counted logs are for", () => {
    const lastProgressOn = (logs: ProgressLog[]) =>
      settleQuests({ quests: [walkQuest], logs, poolsOn: () => FRESH_DAY }).progress[0].lastProgressOn;
    const today = { ...logOf("FIT_WALK_L", 3, 5), gameDate: shiftGameDate(PICKED_ON, 2) };
    // Made later, but for the day before (the late-night window).
    const dayBefore = { ...logOf("FIT_WALK_L", 3, 10), gameDate: shiftGameDate(PICKED_ON, 1) };
    const unrelated = { ...logOf("FIT_GYM_L", 10, 20), gameDate: shiftGameDate(PICKED_ON, 3) };
    expect(lastProgressOn([])).toBeNull();
    expect(lastProgressOn([unrelated])).toBeNull();
    expect(lastProgressOn([dayBefore, unrelated])).toBe(dayBefore.gameDate);
    expect(lastProgressOn([today, dayBefore])).toBe(today.gameDate);
  });

  it("TC-QUEST-005: completes the quest when the target is reached, with only the logs that counted", () => {
    const first = logOf("FIT_WALK_L", 10, 5);
    const second = logOf("FIT_WALK_L", 10, 20);
    const after = logOf("FIT_WALK_L", 10, 30);
    const result = settleQuests({ quests: [walkQuest], logs: [after, second, first], poolsOn: () => FRESH_DAY });
    expect(result.completed).toEqual([
      {
        questId: "q-walk",
        kind: "STANDARD",
        nextCardsOn: null,
        slotIndex: 0,
        xpPaid: 12,
        poolMultiplier: 1,
        effect: 1,
        finishedBy: second.id,
        finishedOn: PICKED_ON,
        reducedPool: null,
      },
    ]);
    expect(result.progress[0].contributions.map((c) => c.logId)).toEqual([first.id, second.id]);
    expect(result.progress[0].progress).toBe(15); // The extra 5 minutes are dropped.
  });

  it("TC-QUEST-006: pays exactly the quest's XP (Challenge Accepted is in game/achievements.ts)", () => {
    const log = logOf("FIT_WALK_L", 15);
    expect(settleQuests({ quests: [walkQuest], logs: [log], poolsOn: () => FRESH_DAY }).totalXp).toBe(12);
  });

  it("TC-QUEST-012: pays less for a quest whose pool other logs had already filled", () => {
    const gym = logOf("FIT_GYM_L", 30, 5); // Load 1: the Physical pool is now full.
    const walk = logOf("FIT_WALK_L", 15, 20);
    const first = settleQuests({ quests: [gymQuest, walkQuest], logs: [gym], poolsOn: () => dayOf([gym]) });
    expect(first.completed).toMatchObject([{ questId: "q-gym", xpPaid: 20, reducedPool: null }]);
    const second = settleQuests({ quests: [walkQuest], logs: [gym, walk], poolsOn: () => dayOf([gym, walk]) });
    expect(second.completed).toMatchObject([{ questId: "q-walk", xpPaid: 6, reducedPool: "PHYSICAL" }]);
    expect(second.totalXp).toBe(6);
  });

  it("TC-BUFF-001: multiplies a quest's XP by the active buffs, after diminishing returns", () => {
    const gym = logOf("FIT_GYM_L", 30, 5);
    const walk = logOf("FIT_WALK_L", 15, 20);
    const alone = settleQuests({ quests: [gymQuest], logs: [gym], poolsOn: () => dayOf([gym]), effectFor: () => 1.1 });
    expect(alone.completed).toMatchObject([{ xpPaid: 22, reducedPool: null }]);
    // 12 × 0.5 × 1.25 = 7.5. The pool still gets the blame, even with a buff on top.
    const tired = settleQuests({ quests: [walkQuest], logs: [gym, walk], poolsOn: () => dayOf([gym, walk]), effectFor: () => 1.25 });
    expect(tired.completed).toMatchObject([{ xpPaid: 8, reducedPool: "PHYSICAL" }]);
  });

  it("TC-QUEST-019: a quest's own logs don't lower it, so two logs pay the same as one", () => {
    const quest = { ...gymQuest, objective: { ...gymQuest.objective, targetAmount: 45 } };
    const whole = [logOf("FIT_GYM_L", 45)];
    const split = [logOf("FIT_GYM_L", 30, 5), logOf("FIT_GYM_L", 15, 40)];
    for (const logs of [whole, split]) {
      expect(settleQuests({ quests: [quest], logs, poolsOn: () => dayOf(logs) }).completed).toMatchObject([
        { xpPaid: 20, reducedPool: null },
      ]);
    }
  });

  it("pays by the log that finished it in the order things were done, not the one logged last", () => {
    const evening = logOf("FIT_WALK_L", 10, 300);
    const added = logOf("FIT_WALK_L", 5, 60); // Logged after the evening walk, but done before it.
    const settle = (logs: ProgressLog[]) =>
      settleQuests({
        quests: [{ ...walkQuest, xpReward: 20 }],
        logs,
        poolsOn: () => FRESH_DAY,
        effectFor: (id) => (id === evening.id ? 1.05 : 1),
      }).completed;
    expect(settle([evening])).toEqual([]);
    expect(settle([evening, added])).toMatchObject([{ finishedBy: evening.id, effect: 1.05, xpPaid: 21 }]);
  });

  it("TC-QUEST-017, TC-LOG-004: counts what was done after the pick, whenever it was logged", () => {
    const walk = logOf("FIT_WALK_L", 15, -240); // Four hours before the pick.
    const settle = (log: ProgressLog) => settleQuests({ quests: [walkQuest], logs: [log], poolsOn: () => FRESH_DAY });
    expect(settle(walk).progress[0].progress).toBe(0);
    expect(settle({ ...walk, doneAt: PICKED_AT }).completed).toEqual([]);
    const moved = { ...walk, doneAt: new Date(PICKED_AT.getTime() + 60 * 60_000) };
    expect(settle(moved).completed).toHaveLength(1);
    const back = settleEditedQuests({ quests: [{ ...walkQuest, finishedBy: walk.id }], logs: [walk], activeSlots: [], isTimeUp: () => false, timeChanged: true });
    expect(back.undone).toEqual([{ questId: "q-walk", outcome: "RETURNS" }]);
  });

  it("always pays a quest something, however full the pool", () => {
    const cheapest = { ...walkQuest, xpReward: 10 };
    const gym = logOf("FIT_GYM_H", 300, 5);
    const walk = logOf("FIT_WALK_L", 15, 20);
    expect(settleQuests({ quests: [cheapest], logs: [gym, walk], poolsOn: () => dayOf([gym, walk]) }).totalXp).toBe(1);
  });

  it("one log can complete two quests", () => {
    // A 30-minute Light gym session counts toward the gym quest; a walk quest needs a walk.
    const gym = logOf("FIT_GYM_L", 30);
    const walk = logOf("FIT_WALK_L", 15);
    const result = settleQuests({ quests: [gymQuest, walkQuest], logs: [gym, walk], poolsOn: () => FRESH_DAY });
    expect(result.completed.map((q) => q.questId)).toEqual(["q-walk", "q-gym"]);
    expect(result.totalXp).toBe(12 + 20);
  });

  it("TC-STREAK-010: a late-night log for yesterday counts toward quests picked before midnight only", () => {
    // Both quests are picked before the log: the gym quest at 12:10 AM, so on the new day.
    const beforeMidnight = { ...walkQuest, pickedOn: "2026-12-01" };
    const afterMidnight = { ...gymQuest, pickedOn: "2026-12-02" };
    const yes = { walk: logOf("FIT_WALK_L", 10), gym: logOf("FIT_GYM_L", 10) }; // dated 2026-12-01
    const no = { gym: { ...logOf("FIT_GYM_L", 20), gameDate: "2026-12-02" } };
    const result = settleQuests({ quests: [beforeMidnight, afterMidnight], logs: [yes.walk, yes.gym, no.gym], poolsOn: () => FRESH_DAY });
    expect(result.progress.map((q) => [q.questId, q.contributions])).toEqual([
      ["q-walk", [{ logId: yes.walk.id, amountCounted: 10 }]],
      ["q-gym", [{ logId: no.gym.id, amountCounted: 20 }]],
    ]);
  });

  it("EX-BACKFILL-005: a missed-day entry never counts toward a quest, even one active that day", () => {
    // The quest was picked on the filled-in day or earlier, and the entry was saved after the pick.
    const entry = { ...logOf("FIT_WALK_L", 15), missedDayEntry: true };
    const onTime = logOf("FIT_WALK_L", 5, 20);
    const alone = settleQuests({ quests: [walkQuest], logs: [entry], poolsOn: () => FRESH_DAY });
    expect(alone).toMatchObject({ completed: [], totalXp: 0, progress: [{ progress: 0, contributions: [] }] });
    // A later recalculation still skips it.
    const later = settleQuests({ quests: [walkQuest], logs: [entry, onTime], poolsOn: () => FRESH_DAY });
    expect(later.progress[0].contributions).toEqual([{ logId: onTime.id, amountCounted: 5 }]);
  });

  it("keeps counting an unfinished quest's logs on later days", () => {
    const later = { ...logOf("FIT_WALK_L", 15, 3 * 24 * 60), gameDate: "2026-12-04" };
    expect(settleQuests({ quests: [walkQuest], logs: [later], poolsOn: () => FRESH_DAY }).completed.map((q) => q.questId)).toEqual(["q-walk"]);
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

  it("never asks for more than one log can hold", () => {
    expect(amountStillNeeded(100, 0, 90)).toBe(90);
    expect(amountStillNeeded(100, 90, 90)).toBe(10);
  });

  it("rounds up uneven decimal sums so turning it in always completes the quest", () => {
    expect(amountStillNeeded(1, 0.3 + 0.3)).toBe(0.4);
    expect(amountStillNeeded(1, 0.1 + 0.2)).toBe(0.7);
    expect(amountStillNeeded(1, 0.333)).toBe(0.67);
    expect(0.333 + amountStillNeeded(1, 0.333)).toBeGreaterThanOrEqual(1);
  });
});

describe("settleEditedQuests: a log behind a completed quest was edited", () => {
  const walk = (target = 30) => ({
    id: "q-walk",
    kind: "STANDARD" as const,
    slotIndex: 0,
    pickedAt: PICKED_AT,
    pickedOn: PICKED_ON,
    xpReward: 18,
    rarity: "COMMON" as const,
    objective: { id: "o-walk", activity: activity("FIT_WALK_L"), targetAmount: target },
    finishedBy: null as string | null,
  });
  const edited = (logs: ProgressLog[], activeSlots: number[] = []) =>
    settleEditedQuests({
      quests: [walk()],
      logs,
      activeSlots: activeSlots.map((slotIndex) => ({ kind: "STANDARD", slotIndex })),
      isTimeUp: () => false,
      timeChanged: false,
    });

  it("TC-LOG-002: stays complete at 35 of 30 minutes, and is undone at 20", () => {
    expect(edited([logOf("FIT_WALK_L", 35)]).undone).toEqual([]);
    const short = edited([logOf("FIT_WALK_L", 20)]);
    expect(short.undone).toEqual([{ questId: "q-walk", outcome: "RETURNS" }]);
    expect(short.progress[0]).toMatchObject({ progress: 20, lastProgressOn: PICKED_ON });
  });

  it("is undone when its only log is deleted or becomes another activity", () => {
    expect(edited([]).undone).toHaveLength(1);
    expect(edited([logOf("FIT_GYM_L", 30)]).undone).toHaveLength(1);
    expect(edited([]).progress[0]).toMatchObject({ progress: 0, contributions: [], lastProgressOn: null });
  });

  it("stays complete when a log made after it finished covers what the edit took away", () => {
    const first = logOf("FIT_WALK_L", 10, 5);
    const after = logOf("FIT_WALK_L", 25, 60);
    const result = edited([first, after]);
    expect(result.undone).toEqual([]);
    expect(result.progress[0].contributions).toEqual([
      { logId: first.id, amountCounted: 10 },
      { logId: after.id, amountCounted: 20 },
    ]);
  });

  it("keeps the log that finished it, unless that log is gone or a time changed", () => {
    const first = logOf("FIT_WALK_L", 40, 5); // Raised from 10: it now covers the target alone.
    const last = logOf("FIT_WALK_L", 20, 60);
    const finisher = (logs: ProgressLog[], timeChanged: boolean) =>
      settleEditedQuests({ quests: [{ ...walk(), finishedBy: last.id }], logs, activeSlots: [], isTimeUp: () => false, timeChanged }).stillComplete;
    expect(finisher([first, last], false)).toEqual([{ questId: "q-walk", finishedBy: last.id, nextCardsOn: null }]);
    expect(finisher([first], false)).toEqual([{ questId: "q-walk", finishedBy: first.id, nextCardsOn: null }]);
    expect(finisher([first, last], true)).toEqual([{ questId: "q-walk", finishedBy: first.id, nextCardsOn: null }]);
  });

  it("closes the quest only when a new one was picked in its slot", () => {
    expect(edited([], [0]).undone[0].outcome).toBe("SLOT_TAKEN");
    expect(edited([], [1]).undone[0].outcome).toBe("RETURNS");
  });

  it("TC-QUEST-027: returns beside another walk quest, and a new walk counts toward both", () => {
    const shortened = logOf("FIT_WALK_L", 20);
    const other = { ...walk(), id: "q-other", slotIndex: 1, pickedAt: new Date(PICKED_AT.getTime() + 20 * 60_000) };
    expect(edited([shortened], [other.slotIndex]).undone).toEqual([{ questId: "q-walk", outcome: "RETURNS" }]);
    const settled = settleQuests({
      quests: [walk(), other],
      logs: [shortened, logOf("FIT_WALK_L", 5, 30)],
      poolsOn: () => FRESH_DAY,
    });
    expect(settled.progress.map((p) => [p.questId, p.progress])).toEqual([["q-walk", 25], ["q-other", 5]]);
  });

  it("gives the slot to the quest picked last when one edit undoes two from the same slot", () => {
    const newer = {
      ...walk(),
      id: "q-newer",
      pickedAt: new Date(PICKED_AT.getTime() + 60_000),
      objective: { id: "o-newer", activity: activity("FIT_GYM_L"), targetAmount: 30 },
    };
    expect(settleEditedQuests({ quests: [walk(), newer], logs: [], activeSlots: [], isTimeUp: () => false, timeChanged: false }).undone).toEqual([
      { questId: "q-newer", outcome: "RETURNS" },
      { questId: "q-walk", outcome: "SLOT_TAKEN" },
    ]);
  });
});
