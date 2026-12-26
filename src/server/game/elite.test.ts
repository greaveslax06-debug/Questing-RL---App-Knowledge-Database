import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseActivities, parseMentorLines } from "../catalog/catalog";
import { parseCsv } from "../catalog/csv";
import {
  changeEliteCard,
  eliteCardCandidates,
  eliteDaysLeft,
  eliteEndsOn,
  eliteObjective,
  eliteObjectiveProgress,
  eliteQuestProgress,
  isEliteTimeUp,
  nextEliteCardsOn,
  questKindsToCreate,
  skillHasEliteQuests,
  waitingEliteSlots,
  type EliteActivity,
} from "./elite";
import { BUILT_ATTRIBUTES } from "./config";
import { shiftGameDate } from "./gameDay";
import {
  allOnActiveQuests,
  changeCard,
  dealFreshCards,
  dealOffer,
  pickBlock,
  questXp,
  rerollCard,
  type CardSource,
  type ProgressLog,
  type Rng,
} from "./quests";
import { cardsPerOffer } from "./slots";

// The real catalog, with the skill name standing in for the skill id.
const dataDir = join(process.cwd(), "prisma", "data");
const CATALOG: EliteActivity[] = parseActivities(parseCsv(readFileSync(join(dataDir, "activities.csv"), "utf8"))).map((a) => ({
  ...a,
  skillId: a.skillName,
}));
const MENTOR_LINES = parseMentorLines(parseCsv(readFileSync(join(dataDir, "mentor_lines.csv"), "utf8")));

function activity(code: string): EliteActivity {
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

type Candidates = Parameters<typeof eliteCardCandidates>[1];

function candidates(source: CardSource, overrides: Partial<Candidates> = {}) {
  return eliteCardCandidates(source, {
    catalog: CATALOG,
    slottedSkillIds: new Set(["Strength"]),
    chosen: new Set(),
    activeQuests: [],
    openCards: { standard: [], elite: [] },
    justCompleted: [],
    ...overrides,
  });
}

function deal(source: CardSource, { seed = 1, count, ...overrides }: Partial<Candidates> & { seed?: number; count?: number } = {}) {
  return dealOffer({ ...candidates(source, overrides), mentorLines: MENTOR_LINES, rng: seededRng(seed), count });
}

const RANDOM: CardSource = { kind: "RANDOM" };
const skill = (skillId: string): CardSource => ({ kind: "SKILL", skillId });

describe("Elite cards", () => {
  it("deals only Elite versions, for a rolled 50 to 150 XP and the version's default amount", () => {
    const xp = new Set<number>();
    for (let seed = 1; seed <= 400; seed++) {
      for (const source of [RANDOM, { kind: "ATTRIBUTE", attribute: "STR" } as const]) {
        const cards = deal(source, { seed });
        expect(cards).toHaveLength(3);
        expect(new Set(cards.map((c) => c.activityGroup)).size).toBe(3);
        for (const card of cards) {
          const a = activity(card.activityCode);
          expect(a.questKinds).toContain("ELITE");
          expect(card.targetAmount).toBe(a.defaultAmount);
          xp.add(card.xpReward);
        }
      }
    }
    expect([Math.min(...xp), Math.max(...xp)]).toEqual([50, 150]);
  });

  it("draws from slotted skills first, then the same categories", () => {
    for (let seed = 1; seed <= 50; seed++) {
      expect(deal(RANDOM, { seed }).every((c) => activity(c.activityCode).skillId === "Strength")).toBe(true);
      const [camp, ...others] = deal(RANDOM, { seed, slottedSkillIds: new Set(["Camping"]), chosen: new Set(["HOB_CAMP"]) });
      expect(camp.activityCode).toBe("HOB_CAMP_M");
      expect(others.every((c) => activity(c.activityCode).category === "HOBBIES")).toBe(true);
    }
  });

  it("deals attribute cards only from activities that raise it", () => {
    const { eligible } = candidates({ kind: "ATTRIBUTE", attribute: "KNO" });
    expect(eligible.length).toBeGreaterThan(3);
    expect(eligible.every((a) => a.attribute === "KNO")).toBe(true);
  });

  it("keeps activities that wait to be chosen out of Random and attribute cards", () => {
    const groups = (source: CardSource, chosen: string[] = []) => {
      const { eligible, fallbacks = [] } = candidates(source, { chosen: new Set(chosen) });
      return [eligible, ...fallbacks].flat().map((a) => a.activityGroup);
    };
    const dexterity: CardSource = { kind: "ATTRIBUTE", attribute: "DEX" };
    for (const source of [RANDOM, dexterity]) {
      expect(groups(source)).not.toContain("HOB_PAINT");
      expect(groups(source, ["HOB_PAINT"])).toContain("HOB_PAINT");
    }
    expect(groups(skill("Painting"))).toEqual(["HOB_PAINT"]);
  });

  it("TC-QUEST-032: deals Guitar's one Elite card, 5 sessions of 10 minutes for 50 XP", () => {
    const cards = deal(skill("Guitar"), { count: 4 });
    expect(cards).toMatchObject([{ activityCode: "HOB_GUITAR_L", targetAmount: 10, xpReward: 50 }]);
    expect(activity("HOB_GUITAR_L").eliteTarget).toEqual({ kind: "SESSIONS", sessions: 5 });
    expect(skillHasEliteQuests(CATALOG, "Camping")).toBe(true);
    expect(skillHasEliteQuests(CATALOG, "Sleep")).toBe(false);
  });

  it("deals 4 cards from Level 11, and fills an older offer up when fresh quests are dealt", () => {
    expect(deal(RANDOM, { count: cardsPerOffer(11) })).toHaveLength(4);
    const shown = deal(RANDOM).map((c) => activity(c.activityCode));
    const fresh = (level: number) =>
      dealFreshCards({
        ...candidates(RANDOM),
        today: "2026-12-26",
        cards: [0, 1, 2].map((position) => ({ position, dealtOn: "2026-12-25" })),
        shown,
        offerSize: cardsPerOffer(level),
        mentorLines: MENTOR_LINES,
        rng: seededRng(3),
      }).map((c) => c.position);
    expect([fresh(10), fresh(11)]).toEqual([[0, 1, 2], [0, 1, 2, 3]]);
  });

  it("leaves out activities in an active quest or on any open card, and the one just completed", () => {
    const gym = [activity("FIT_GYM_L")];
    for (const overrides of [
      { activeQuests: gym },
      { openCards: { standard: gym, elite: [] } },
      { openCards: { standard: [], elite: gym } },
      { justCompleted: ["FIT_GYM"] },
    ]) {
      for (let seed = 1; seed <= 60; seed++) {
        expect(deal(RANDOM, { seed, ...overrides }).map((c) => c.activityGroup)).not.toContain("FIT_GYM");
      }
    }
  });

  it("deals a skill's activity that shows only on a Standard card, but not one in a quest or on an Elite card", () => {
    const guitar = [activity("HOB_GUITAR_L")];
    const dealt = (overrides: Partial<Candidates>) => deal(skill("Guitar"), overrides).map((c) => c.activityCode);
    expect(dealt({ openCards: { standard: guitar, elite: [] } })).toEqual(["HOB_GUITAR_L"]);
    expect(dealt({ openCards: { standard: guitar, elite: guitar } })).toEqual([]);
    expect(dealt({ openCards: { standard: guitar, elite: [] }, activeQuests: guitar })).toEqual([]);
    expect(allOnActiveQuests(candidates(skill("Guitar")).eligible, guitar)).toBe(true);
    // Activities on no card come first.
    const strength = { openCards: { standard: [activity("FIT_GYM_L")], elite: [] } };
    for (let seed = 1; seed <= 60; seed++) {
      expect(deal(skill("Strength"), { seed, ...strength }).map((c) => c.activityGroup)).not.toContain("FIT_GYM");
    }
  });

  it("rerolls an Elite card into another Elite activity with its own roll", () => {
    const shown = [activity("FIT_GYM_L"), activity("FIT_CORE_L")];
    for (let seed = 1; seed <= 60; seed++) {
      const result = rerollCard({
        ...candidates(RANDOM, { openCards: { standard: [], elite: shown } }),
        shownGroups: new Set(shown.map((a) => a.activityGroup)),
        mentorLines: MENTOR_LINES,
        rng: seededRng(seed),
        rerollsLeft: 3,
      });
      if (!result.ok) throw new Error(result.reason);
      expect(["FIT_GYM", "FIT_CORE"]).not.toContain(result.card.activityGroup);
      expect(activity(result.card.activityCode).questKinds).toContain("ELITE");
      expect(result.card.xpReward).toBeGreaterThanOrEqual(50);
    }
  });
});

describe("the kinds of quest an attribute or a skill can create", () => {
  const kinds = (has: string, open: string) =>
    questKindsToCreate({
      has: { standard: has.includes("S"), elite: has.includes("E") },
      open: { standard: open.includes("S"), elite: open.includes("E") },
    });

  it("lets the player choose when both kinds of slot are open", () => {
    expect(kinds("SE", "SE")).toEqual(["STANDARD", "ELITE"]);
    expect(kinds("SE", "E")).toEqual(["ELITE"]);
    expect(kinds("SE", "S")).toEqual(["STANDARD"]);
    expect(kinds("S", "SE")).toEqual(["STANDARD"]);
  });

  it("offers a Standard quest with no slot open, so the app can say the quest log is full", () => {
    expect(kinds("SE", "")).toEqual(["STANDARD"]);
    expect(kinds("S", "E")).toEqual(["STANDARD"]);
  });

  it("TC-QUEST-032: offers nothing for Camping unless an Elite slot is open", () => {
    expect(kinds("E", "SE")).toEqual(["ELITE"]);
    expect(kinds("E", "S")).toEqual([]);
    expect(kinds("", "SE")).toEqual([]);
  });

  it("has enough of both kinds for a full offer from every attribute, before any waiting activity is chosen", () => {
    for (const attribute of BUILT_ATTRIBUTES) {
      expect(deal({ kind: "ATTRIBUTE", attribute }, { count: cardsPerOffer(30) }), attribute).toHaveLength(4);
      const standard = CATALOG.filter((a) => a.attribute === attribute && a.active && a.questKinds.includes("STANDARD"));
      expect(standard.filter((a) => a.randomPool === "EVERYONE").length, attribute).toBeGreaterThanOrEqual(4);
    }
  });
});

describe("modifying an Elite card", () => {
  const dealt = { activityCode: "HOB_PHOTO_H", targetAmount: 120, xpReward: 120 };
  const change = (activityCode: string, overrides: Partial<Parameters<typeof changeEliteCard>[0]> = {}) =>
    changeEliteCard({
      dealt,
      change: { activityCode },
      catalog: CATALOG,
      level: 5,
      activeQuests: [],
      otherCards: [],
      modifiedToday: new Set(),
      ...overrides,
    });

  it("TC-QUEST-031: changes the activity for a flat 50 XP, and gives the dealt XP back", () => {
    expect(change("FIT_GYM_L")).toEqual({
      ok: true,
      quest: { activityCode: "FIT_GYM_L", targetAmount: 30 },
      xpReward: 50,
      modified: true,
    });
    expect(change("HOB_PHOTO_H")).toMatchObject({ ok: true, xpReward: 120, modified: false });
  });

  it("refuses another version, an activity that can't be an Elite quest and a retired one", () => {
    for (const code of ["FIT_GYM_M", "HOB_PHOTO_L", "HLT_SLEEP_L", "HLT_VEG_L", "NOPE"]) {
      expect(change(code), code).toEqual({ ok: false, reason: "ACTIVITY_NOT_ALLOWED" });
    }
  });

  it("TC-QUEST-031: refuses a target other than the catalog's, on the dealt activity too", () => {
    const withTarget = (activityCode: string, targetAmount: number) => change("", { change: { activityCode, targetAmount } });
    expect(withTarget("FIT_GYM_L", 180)).toEqual({ ok: false, reason: "TARGET_FIXED" });
    expect(withTarget("FIT_GYM_L", 5)).toEqual({ ok: false, reason: "TARGET_FIXED" });
    expect(withTarget("HOB_PHOTO_H", 1)).toEqual({ ok: false, reason: "TARGET_FIXED" });
    expect(withTarget("FIT_GYM_L", 30)).toMatchObject({ ok: true, quest: { targetAmount: 30 }, xpReward: 50 });
  });

  it("EX-XP-007: counts one modified quest per activity a day, Standard and Elite together", () => {
    const modifiedToday = new Set(["FIT_GYM"]);
    const refused = { ok: false, reason: "ALREADY_MODIFIED_TODAY" };
    expect(change("FIT_GYM_L", { modifiedToday })).toEqual(refused);
    const standard = changeCard({
      dealt: { activityCode: "FIT_WALK_L", targetAmount: 15, xpReward: 18 },
      change: { activityCode: "FIT_GYM_L" },
      catalog: CATALOG,
      level: 5,
      activeQuests: [],
      otherCards: [],
      modifiedToday,
    });
    expect(standard).toEqual(refused);
  });

  it("refuses an activity in an active quest or on another open card", () => {
    const gym = [activity("FIT_GYM_H")];
    expect(change("FIT_GYM_L", { activeQuests: gym })).toEqual({ ok: false, reason: "ACTIVITY_IN_USE" });
    expect(change("FIT_GYM_L", { otherCards: gym })).toEqual({ ok: false, reason: "ACTIVITY_IN_USE" });
  });

  it("seals a Heavy physical Elite card for a player with an exercise limitation", () => {
    const block = (code: string) =>
      pickBlock({ activity: activity(code), modified: false, activeQuests: [], exerciseLimitation: "YES", modifiedToday: new Set() });
    expect([block("FIT_HIKE_H"), block("FIT_GYM_L"), block("CAR_WEEKREVIEW_H")]).toEqual(["SEALED", null, null]);
  });
});

describe("the timer and the wait", () => {
  const clock = { timeZone: "America/New_York", floorDate: null };

  it("TC-QUEST-009: picked late on a Friday, it runs at 2:59 AM eight days later and is over at 3:00 AM", () => {
    const endsOn = eliteEndsOn("2026-12-25"); // a Friday
    expect(endsOn).toBe("2027-01-01");
    expect(isEliteTimeUp(endsOn, new Date("2027-01-02T02:59:00-05:00"), clock)).toBe(false);
    expect(isEliteTimeUp(endsOn, new Date("2027-01-02T03:00:00-05:00"), clock)).toBe(true);
  });

  it("closes at 3:00 AM by the clock when daylight saving time starts", () => {
    const endsOn = eliteEndsOn("2027-03-06"); // ends Saturday the 13th; clocks go forward on Sunday at 2:00 AM
    expect(isEliteTimeUp(endsOn, new Date("2027-03-14T01:59:00-05:00"), clock)).toBe(false);
    expect(isEliteTimeUp(endsOn, new Date("2027-03-14T03:00:00-04:00"), clock)).toBe(true);
  });

  it("TC-QUEST-029: finished on Monday, new cards come on Thursday; dropped or out of time, straight away", () => {
    const next = (outcome: "COMPLETED" | "DROPPED" | "EXPIRED") => nextEliteCardsOn({ outcome, endedOn: "2026-12-28" });
    expect(next("COMPLETED")).toBe("2026-12-31");
    expect([next("DROPPED"), next("EXPIRED")]).toEqual(["2026-12-28", "2026-12-28"]);
  });
});

const PICKED_ON = "2026-12-25";
const PICKED_AT = new Date("2026-12-25T23:00:00Z");
let logCount = 0;
/** A log `day` days after the pick, each one made a little later than the last. */
function log(code: string, amount: number, day: number, overrides: Partial<ProgressLog> = {}): ProgressLog {
  const id = ++logCount;
  return {
    id: `log${id}`,
    doneAt: new Date(PICKED_AT.getTime() + day * 24 * 60 * 60 * 1000 + id * 1000),
    gameDate: shiftGameDate(PICKED_ON, day),
    missedDayEntry: false,
    amount,
    activity: activity(code),
    ...overrides,
  };
}

const quest = { pickedAt: PICKED_AT, pickedOn: PICKED_ON, endsOn: eliteEndsOn(PICKED_ON) };
const progress = (code: string, logs: ProgressLog[]) =>
  eliteObjectiveProgress({ ...quest, objective: eliteObjective(activity(code)), logs });

describe("days left and waiting slots", () => {
  it("TC-QUEST-009: counts down to 0 on the last day, and stays there until it closes", () => {
    expect(["2026-12-25", "2026-12-31", "2027-01-01", "2027-01-02"].map((today) => eliteDaysLeft("2027-01-01", today))).toEqual([7, 1, 0, 0]);
  });

  it("TC-QUEST-029: a slot waits until its cards' date, whichever of its quests set it", () => {
    const completed = [
      { slotIndex: 0, nextCardsOn: "2026-12-20" },
      { slotIndex: 0, nextCardsOn: "2026-12-31" },
      { slotIndex: 1, nextCardsOn: null },
    ];
    expect([...waitingEliteSlots(completed, "2026-12-30")]).toEqual([[0, "2026-12-31"]]);
    expect(waitingEliteSlots(completed, "2026-12-31").size).toBe(0);
  });
});

describe("sessions", () => {
  it("TC-QUEST-018: two 30-minute gym sessions on one day are 1 of 3", () => {
    const result = progress("FIT_GYM_L", [log("FIT_GYM_L", 30, 1), log("FIT_GYM_L", 30, 1)]);
    expect(result).toMatchObject({ progress: 1, needed: 3, complete: false });
    expect(result.contributions).toHaveLength(1);
  });

  it("counts a day once its logs add up, and completes on the third day", () => {
    const logs = [log("FIT_GYM_L", 20, 1), log("FIT_KETTLEBELL_L", 10, 1), log("FIT_GYM_H", 90, 3), log("FIT_GYM_L", 25, 4)];
    const short = progress("FIT_GYM_L", logs);
    expect(short).toMatchObject({ progress: 2, complete: false });
    expect(short.days).toEqual([
      { gameDate: "2026-12-26", amount: 30 },
      { gameDate: "2026-12-28", amount: 30 },
      { gameDate: "2026-12-29", amount: 25 },
    ]);
    expect(progress("FIT_GYM_L", [...logs, log("FIT_GYM_L", 5, 4)])).toMatchObject({ progress: 3, complete: true });
  });

  it("stops at the sessions asked for", () => {
    const logs = [1, 2, 3, 4].map((day) => log("FIT_GYM_L", 30, day));
    const result = progress("FIT_GYM_L", logs);
    expect(result.progress).toBe(3);
    expect(result.contributions.map((c) => c.logId)).toEqual(logs.slice(0, 3).map((l) => l.id));
  });

  it("TC-QUEST-030: a 1 session hike has to be done in one day", () => {
    expect(progress("FIT_HIKE_H", [log("FIT_HIKE_L", 120, 1), log("FIT_HIKE_L", 120, 2)])).toMatchObject({ progress: 0, complete: false });
    expect(progress("FIT_HIKE_H", [log("FIT_HIKE_L", 120, 2), log("FIT_HIKE_L", 120, 2)]).complete).toBe(true);
  });

  it("counts the day of the pick through the 7th day after it, late-night logs for it included", () => {
    const counts = (l: ProgressLog) => progress("FIT_GYM_L", [l]).progress;
    expect([counts(log("FIT_GYM_L", 30, 0)), counts(log("FIT_GYM_L", 30, 7)), counts(log("FIT_GYM_L", 30, 8))]).toEqual([1, 1, 0]);
    expect(counts(log("FIT_GYM_L", 30, 8, { gameDate: "2027-01-01" }))).toBe(1);
  });

  it("leaves out logs from before the pick and missed-day entries", () => {
    const early = log("FIT_GYM_L", 30, 0, { doneAt: new Date(PICKED_AT.getTime() - 60_000) });
    expect(progress("FIT_GYM_L", [early, log("FIT_GYM_L", 30, 2, { missedDayEntry: true })]).progress).toBe(0);
  });
});

describe("projects", () => {
  it("TC-QUEST-030: three Painting - Session logs on different days finish a painting", () => {
    // Painting's versions count separately everywhere else (KIND).
    const painting = activity("HOB_PAINT_H");
    expect([painting.versionsDifferBy, painting.defaultAmount]).toEqual(["KIND", 120]);
    const logs = [1, 3, 5].map((day) => log("HOB_PAINT_M", 40, day));
    expect(progress("HOB_PAINT_H", logs.slice(0, 2))).toMatchObject({ progress: 80, needed: 120, complete: false });
    expect(progress("HOB_PAINT_H", logs)).toMatchObject({ progress: 120, complete: true });
  });

  it("adds up in one day too, and drops what's beyond the target", () => {
    const result = progress("HOB_PAINT_H", [log("HOB_PAINT_L", 100, 1), log("HOB_PAINT_M", 60, 1), log("HOB_PAINT_M", 30, 2)]);
    expect(result.contributions.map((c) => c.amountCounted)).toEqual([100, 20]);
    expect(result.days).toEqual([{ gameDate: "2026-12-26", amount: 120 }]);
  });

  it("only counts its own activity (decided 12/25/2026)", () => {
    // Same skill, same unit and as intense, so it would count toward a session quest.
    expect(progress("CAR_PORTFOLIO_H", [log("CAR_RESUME_H", 120, 1)]).progress).toBe(0);
    expect(progress("CAR_PORTFOLIO_H", [log("CAR_PORTFOLIO_L", 60, 1), log("CAR_PORTFOLIO_H", 60, 2)]).complete).toBe(true);
  });
});

describe("a whole Elite quest", () => {
  it("completes when every objective does, and one log counts toward each it qualifies for", () => {
    const objectives = [
      { ...eliteObjective(activity("FIT_GYM_L")), target: { kind: "SESSIONS", sessions: 1 } as const },
      { ...eliteObjective(activity("FIT_STRETCH_L")), target: { kind: "SESSIONS", sessions: 1 } as const },
      { ...eliteObjective(activity("FIT_BODYWEIGHT_L")), target: { kind: "SESSIONS", sessions: 1 } as const },
    ];
    const gym = log("FIT_GYM_L", 30, 1);
    const partly = eliteQuestProgress({ ...quest, objectives, logs: [gym] });
    expect(partly.objectives.map((o) => o.complete)).toEqual([true, false, true]);
    expect(partly.complete).toBe(false);
    expect(eliteQuestProgress({ ...quest, objectives, logs: [gym, log("FIT_STRETCH_L", 5, 2)] }).complete).toBe(true);
  });

  it("TC-QUEST-033: pays in full however full its pool is, with buffs and debuffs still applied", () => {
    const pay = { baseXp: 100, poolMultiplier: 0.1 };
    expect(questXp({ ...pay, type: "ELITE" })).toBe(100);
    expect(questXp({ ...pay, type: "ELITE", effect: 1.15 })).toBe(115);
    expect(questXp({ ...pay, type: "ELITE", effect: 0.9 })).toBe(90);
    expect(questXp({ ...pay, type: "STANDARD" })).toBe(10);
  });
});
