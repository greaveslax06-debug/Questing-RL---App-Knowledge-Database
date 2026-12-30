import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseActivities } from "../catalog/catalog";
import { parseCsv } from "../catalog/csv";
import {
  logLoad,
  logStrain,
  reducedXp,
  strainedAttributes,
  strainedCredit,
  strainLimits,
  type AttributeLevels,
  type TrainingProfile,
} from "./attributes";
import { EFFECTS, type SleepRating } from "./config";
import {
  activeEffects,
  earnedEffects,
  effectMultiplier,
  effectSummary,
  inDoneOrder,
  logEarnsEffects,
  logsBeforeChange,
  startedBuffs,
  type ActiveEffect,
  type EffectLog,
  type XpTarget,
} from "./effects";
import { nextVersion, versionForAmount } from "./versions";

const CATALOG = parseActivities(
  parseCsv(readFileSync(join(process.cwd(), "prisma", "data", "activities.csv"), "utf8")),
);
const activity = (code: string) => CATALOG.find((a) => a.code === code)!;

const YESTERDAY = "2026-12-28";
const TODAY = "2026-12-29";
const LEVEL_1: AttributeLevels = { STR: 1, END: 1, DEX: 1, KNO: 1, FOC: 1, CHA: 1 };
const LIMITS = strainLimits(LEVEL_1, null, YESTERDAY);

/** An instant on a calendar date. The rules only compare instants, so UTC stands in for local time. */
const at = (time: string, date = TODAY) => new Date(`${date}T${time}:00Z`);

/** A log of the real catalog, saved as the version its amount picks. Its id is its code, date and time. */
function log(code: string, amount: number, time: string, more: Partial<EffectLog> & { date?: string } = {}): EffectLog {
  const { date = TODAY, ...rest } = more;
  const versions = CATALOG.filter((a) => a.activityGroup === activity(code).activityGroup);
  const version = versionForAmount(activity(code), versions, amount);
  return {
    id: `${code} ${date} ${time}`,
    gameDate: date,
    doneAt: at(time, date),
    loggedAt: at(time, date),
    amount,
    effectRules: version.effectRules,
    attribute: version.attribute,
    load: logLoad({ ...version, amount, next: nextVersion(version.code, versions) }),
    intensityScore: version.intensityScore,
    earnsEffects: true,
    takesEffects: true,
    ...rest,
  };
}

function active(
  logs: EffectLog[],
  time: string,
  more: { logId?: string; rating?: SleepRating; gameDate?: string; dayBefore?: string; date?: string } = {},
): ActiveEffect[] {
  return activeEffects({
    moment: { at: at(time, more.date), gameDate: more.gameDate ?? TODAY, logId: more.logId ?? null },
    logs,
    dayBefore: more.dayBefore ?? YESTERDAY,
    sleepRating: more.rating ?? null,
    limits: LIMITS,
  });
}
const names = (effects: ActiveEffect[]) => effects.map((e) => EFFECTS[e.effect].name);

/** The effects a log is paid with. */
const forLog = (logs: EffectLog[], logId: string, rating?: SleepRating) => {
  const target = logs.find((l) => l.id === logId)!;
  return activeEffects({
    moment: { at: target.doneAt, gameDate: target.gameDate, logId },
    logs,
    dayBefore: YESTERDAY,
    sleepRating: rating ?? null,
    limits: LIMITS,
  });
};

const masteryOf = (code: string): XpTarget => ({ skillName: activity(code).skillName, category: activity(code).category });

/** The mastery XP a log pays, from its version's skill_xp and what diminishing returns leave. */
const masteryXp = (code: string, effects: ActiveEffect[], diminished = 1) =>
  reducedXp(activity(code).skillXp, diminished * effectMultiplier(effects, masteryOf(code)));

describe("what earns each effect", () => {
  const cases: [name: string, earns: [string, number][], doesNot: [string, number][]][] = [
    ["Hydrated", [["HLT_WATER_L", 6]], [["HLT_WATER_L", 5]]],
    ["Nourished", [["HLT_MEAL_L", 3], ["HLT_MEAL_H", 6]], [["HLT_MEAL_L", 2]]],
    ["Energized", [["FIT_RUN_L", 30], ["FIT_GYM_L", 60], ["HOB_TENNIS_M", 60]], [["FIT_RUN_L", 10]]],
    ["Fresh Air", [["FIT_HIKE_L", 60], ["HLT_NATURE_L", 30], ["HOB_CAMP_L", 1]], [["FIT_HIKE_L", 59]]],
    ["Focused Mind", [["HLT_MEDITATE_L", 10]], [["HLT_MEDITATE_L", 9]]],
    ["Centered", [["HLT_BREATH_L", 3], ["HLT_JOURNAL_L", 5], ["FIT_YOGA_M", 30]], [["FIT_YOGA_L", 10]]],
    ["In the Zone", [["CAR_CODE_L", 90], ["CAR_FOCUS_L", 90], ["CAR_FOCUS_L", 120]], [["CAR_CODE_L", 89], ["CAR_FOCUS_L", 89]]],
    ["Scholar's Momentum", [["EDU_STUDY_L", 60], ["EDU_CERT_L", 60]], [["EDU_STUDY_L", 59]]],
    ["Inspired", [["HOB_GUITAR_L", 30], ["HOB_PAINT_M", 45]], [["HOB_GUITAR_L", 10]]],
    ["Connected", [["CAR_MENTOR_L", 10], ["CAR_NETWORK_L", 1], ["CAR_COLLAB_M", 1]], [["CAR_COLLAB_L", 1]]],
  ];

  it.each(cases)("%s", (name, earns, doesNot) => {
    for (const [code, amount] of earns) expect(names(active([log(code, amount, "10:00")], "11:00")), code).toContain(name);
    for (const [code, amount] of doesNot) {
      expect(names(active([log(code, amount, "10:00")], "11:00")), code).not.toContain(name);
    }
  });

  it("Well Rested comes from the check-in: Rough gives nothing", () => {
    const percent = (rating: SleepRating) => active([], "09:00", { rating }).map((e) => [e.effect, e.percent]);
    expect(percent("ROUGH")).toEqual([]);
    expect(percent("DECENT")).toEqual([["WELL_RESTED", 5]]);
    expect(percent("GOOD")).toEqual([["WELL_RESTED", 10]]);
    expect(percent("GREAT")).toEqual([["WELL_RESTED", 15]]);
    expect(active([], "09:00")).toEqual([]);
  });

  it("adds a day's amounts together for Hydrated, and starts it with the log that reaches 6 cups", () => {
    const water = [log("HLT_WATER_L", 2.5, "08:00"), log("HLT_WATER_L", 2, "12:00"), log("HLT_WATER_L", 1.5, "15:00")];
    expect(active(water.slice(0, 2), "13:00")).toEqual([]);
    expect(forLog(water, water[2].id)).toEqual([]);
    expect(active(water, "16:00")).toEqual([
      { effect: "HYDRATED", percent: 10, endsAt: null, earnedBy: water.map((l) => l.id), strained: [] },
    ]);
    // Yesterday's cups don't count toward today.
    expect(active([log("HLT_WATER_L", 4, "20:00", { date: YESTERDAY }), water[0]], "09:00")).toEqual([]);
  });

  it("adds up every healthy meal toward Nourished", () => {
    const [breakfast, lunch, dinner] = ["08:00", "12:00", "18:00"].map((time) => log("HLT_MEAL_L", 1, time));
    expect(active([breakfast, lunch], "19:00")).toEqual([]);
    expect(active([breakfast, lunch, dinner], "19:00")).toMatchObject([
      { effect: "NOURISHED", earnedBy: [breakfast.id, lunch.id, dinner.id] },
    ]);
  });

  it("adds up a daily total only from versions that have the rule, in any order", () => {
    const [meal, other, meals] = [
      log("HLT_MEAL_L", 1, "08:00"),
      log("HLT_MEAL_L", 1, "10:00", { effectRules: [] }),
      log("HLT_MEAL_L", 2, "18:00"),
    ];
    expect(active([meal, other], "19:00")).toEqual([]);
    expect(active([meals, other], "19:00")).toEqual([]);
    expect(active([meal, other, meals], "19:00")).toMatchObject([{ effect: "NOURISHED", earnedBy: [meal.id, meals.id] }]);
  });

  it("needs one session for a min: two 45-minute study sessions don't add up to 60", () => {
    expect(active([log("EDU_STUDY_L", 45, "09:00"), log("EDU_STUDY_L", 45, "10:00")], "11:00")).toEqual([]);
  });

  it("gives nothing below Level 2 or for a log added to an older day", () => {
    expect(logEarnsEffects({ level: 1, olderDay: false })).toBe(false);
    expect(logEarnsEffects({ level: 2, olderDay: false })).toBe(true);
    expect(logEarnsEffects({ level: 2, olderDay: true })).toBe(false);
    const none = { earnsEffects: false };
    expect(active([log("HLT_MEDITATE_L", 10, "10:00", none)], "11:00")).toEqual([]);
    expect(active([log("HLT_WATER_L", 4, "10:00", none), log("HLT_WATER_L", 2, "10:30")], "11:00")).toEqual([]);
    expect(active([log("FIT_GYM_L", 90, "10:00", { ...none, date: YESTERDAY })], "11:00")).toEqual([]);
    expect(active([log("CAR_FOCUS_L", 600, "10:00", { ...none, date: YESTERDAY })], "11:00")).toEqual([]);
  });
});

describe("what each effect changes", () => {
  const targets: Record<string, XpTarget> = {
    character: "CHARACTER",
    fitness: { skillName: "Strength", category: "FITNESS" },
    health: { skillName: "Mindfulness", category: "HEALTH" },
    leadership: { skillName: "Leadership", category: "CAREER" },
    programming: { skillName: "Programming", category: "CAREER" },
    education: { skillName: "Research", category: "EDUCATION" },
    hobbies: { skillName: "Guitar", category: "HOBBIES" },
  };
  const all = Object.keys(targets);

  it.each([
    ["WELL_RESTED", 15, all],
    ["HYDRATED", 10, ["health"]],
    ["NOURISHED", 10, ["fitness"]],
    ["ENERGIZED", 10, ["fitness"]],
    ["FRESH_AIR", 5, all],
    ["FOCUSED_MIND", 10, ["leadership", "programming", "education"]],
    ["CENTERED", 5, all],
    ["IN_THE_ZONE", 10, ["leadership", "programming"]],
    ["SCHOLARS_MOMENTUM", 10, ["education"]],
    ["INSPIRED", 10, ["hobbies"]],
    ["CONNECTED", 10, ["leadership"]],
    ["BURNOUT_WARNING", -10, ["leadership", "programming"]],
    ["OVERTRAINED", -10, ["fitness"]],
  ] as const)("%s", (effect, change, changed) => {
    for (const [name, target] of Object.entries(targets)) {
      const expected = (changed as readonly string[]).includes(name) ? (100 + change) / 100 : 1;
      expect(effectMultiplier([{ effect, percent: Math.abs(change) }], target), name).toBe(expected);
    }
  });

  it("rounds once, halves up, so the smallest logs don't always change", () => {
    const plus = (percent: number) => effectMultiplier([{ effect: "WELL_RESTED", percent }], "CHARACTER");
    expect([5, 10, 20].map((xp) => reducedXp(xp, plus(10)))).toEqual([6, 11, 22]);
    expect(reducedXp(5, plus(5))).toBe(5);
    expect(reducedXp(5, effectMultiplier([{ effect: "OVERTRAINED", percent: 10 }], targets.fitness))).toBe(5);
    // Half left by diminishing returns, then +10%: 10 pays 5.5, so 6. Rounding twice could differ.
    expect(reducedXp(10, 0.5 * plus(10))).toBe(6);
  });
});

describe("how long effects last", () => {
  it("TC-BUFF-004: a 4-hour buff stops at 4 hours", () => {
    const logs = [log("HLT_MEDITATE_L", 10, "10:00")];
    expect(active(logs, "13:59")).toEqual([
      { effect: "FOCUSED_MIND", percent: 10, endsAt: at("14:00"), earnedBy: [logs[0].id], strained: [] },
    ]);
    expect(active(logs, "14:00")).toEqual([]);
  });

  it("TC-BUFF-005: a buff starts with the next log, and refreshes instead of stacking", () => {
    const logs = [
      log("HLT_MEDITATE_L", 10, "10:00"),
      log("EDU_STUDY_L", 45, "10:30"),
      log("HLT_MEDITATE_L", 10, "11:00"),
    ];
    expect(forLog(logs, logs[0].id)).toEqual([]);
    const study = forLog(logs, logs[1].id);
    expect(names(study)).toEqual(["Focused Mind"]);
    expect(masteryXp("EDU_STUDY_M", study)).toBe(11);
    const after = active(logs, "14:30");
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ endsAt: at("15:00"), earnedBy: [logs[2].id] });
    expect(effectMultiplier(after, masteryOf("EDU_STUDY_M"))).toBe(1.1);
  });

  it("keeps a 4-hour buff running after midnight, and ends a rest-of-day one", () => {
    const logs = [
      log("HLT_MEDITATE_L", 10, "22:00", { date: YESTERDAY }),
      log("EDU_STUDY_L", 60, "23:00", { date: YESTERDAY }),
    ];
    expect(names(active(logs, "23:30", { date: YESTERDAY, gameDate: YESTERDAY, dayBefore: "2026-12-27" }))).toEqual([
      "Focused Mind",
      "Scholar's Momentum",
    ]);
    expect(active(logs, "01:59")).toMatchObject([{ effect: "FOCUSED_MIND", endsAt: at("02:00") }]);
    expect(active(logs, "02:00")).toEqual([]);
  });

  it("gives a late-night log for the day before that day's effects, and none of the new day's", () => {
    const lateNight = log("EDU_STUDY_L", 45, "00:45", { gameDate: YESTERDAY });
    const logs = [
      log("EDU_STUDY_L", 60, "15:00", { date: YESTERDAY }),
      log("HLT_MEDITATE_L", 10, "22:00", { date: YESTERDAY }),
      log("HLT_BREATH_L", 5, "00:30"), // answered no: it counts for the new day
      lateNight,
    ];
    const effects = activeEffects({
      moment: { at: lateNight.doneAt, gameDate: YESTERDAY, logId: lateNight.id },
      logs,
      dayBefore: "2026-12-27",
      sleepRating: "GOOD", // yesterday's check-in
      limits: LIMITS,
    });
    expect(names(effects)).toEqual(["Well Rested", "Focused Mind", "Scholar's Momentum"]);
    expect(names(active(logs, "00:45"))).toEqual(["Focused Mind", "Centered"]);
  });

  it("lets a late-night log for the day before start a 4-hour buff that carries on", () => {
    const logs = [log("HLT_MEDITATE_L", 10, "00:30", { gameDate: YESTERDAY })];
    expect(active(logs, "01:00")).toMatchObject([{ effect: "FOCUSED_MIND", endsAt: at("04:30") }]);
  });

  it("counts a refresh from either side of midnight", () => {
    const logs = [log("HLT_MEDITATE_L", 10, "23:00", { date: YESTERDAY }), log("HLT_MEDITATE_L", 10, "00:30")];
    expect(active(logs, "03:30")).toMatchObject([{ effect: "FOCUSED_MIND", endsAt: at("04:30") }]);
  });
});

describe("when things were done (B-083)", () => {
  const study = log("EDU_STUDY_L", 45, "10:00");
  const code = log("CAR_CODE_L", 60, "13:00");
  const breath = log("HLT_BREATH_L", 5, "08:00", { loggedAt: at("21:00") });

  it("TC-BUFF-009: a buff logged in the evening covers the hours after it was done", () => {
    const logs = inDoneOrder([study, code, breath]);
    expect(names(forLog(logs, study.id))).toEqual(["Centered"]);
    expect(masteryXp("EDU_STUDY_M", forLog(logs, study.id))).toBe(11);
    expect(forLog(logs, code.id)).toEqual([]);
    expect(masteryXp("CAR_CODE_M", forLog(logs, code.id))).toBe(10);
    expect(active(logs, "21:00")).toEqual([]);
  });

  it("orders logs by when they were done, then by when they were logged", () => {
    const sameTime = log("EDU_STUDY_L", 45, "08:00", { id: "a", loggedAt: at("22:00") });
    expect(inDoneOrder([study, sameTime, breath]).map((l) => l.id)).toEqual([breath.id, sameTime.id, study.id]);
  });

  it("starts Hydrated with whichever cup was the sixth, in the order they were drunk", () => {
    const water = [log("HLT_WATER_L", 4, "12:00"), log("HLT_WATER_L", 2, "09:00", { loggedAt: at("20:00") })];
    const logs = inDoneOrder([...water, study]);
    expect(forLog(logs, study.id)).toEqual([]); // Only 2 cups by 10:00 AM.
    expect(names(active(logs, "12:30"))).toEqual(["Hydrated"]);
  });

  it("gives back the logs as they were before one was added, moved or deleted", () => {
    const moved = { ...breath, doneAt: at("11:00") };
    const ids = (logs: EffectLog[]) => logs.map((l) => l.id);
    expect(ids(logsBeforeChange([breath, study], [breath.id], null))).toEqual([study.id]);
    expect(logsBeforeChange([study, moved], [breath.id], breath)).toEqual([breath, study]);
    expect(ids(logsBeforeChange([study], [breath.id], breath))).toEqual([breath.id, study.id]);
  });
});

describe("strength", () => {
  it("TC-BUFF-001: Well Rested from a Good night turns a 20 XP quest into 22", () => {
    const effects = active([], "10:00", { rating: "GOOD" });
    expect(effectMultiplier(effects, "CHARACTER")).toBe(1.1);
    expect(reducedXp(20, effectMultiplier(effects, "CHARACTER"))).toBe(22);
  });

  it("TC-BUFF-006: buffs stop at +25%, and Overtrained comes off after that", () => {
    const today = [log("HLT_MEAL_M", 3, "08:00"), log("FIT_RUN_L", 30, "09:00"), log("FIT_RUN_L", 60, "10:00")];
    const buffed = forLog(today, today[2].id, "GREAT");
    expect(names(buffed)).toEqual(["Well Rested", "Nourished", "Energized"]);
    expect(masteryXp("FIT_RUN_H", buffed)).toBe(25);

    const gym = log("FIT_GYM_L", 90, "18:00", { date: YESTERDAY });
    const tired = forLog([gym, ...today], today[2].id, "GREAT");
    expect(names(tired)).toEqual(["Well Rested", "Nourished", "Energized", "Overtrained"]);
    expect(masteryXp("FIT_RUN_H", tired)).toBe(23);
    // Character XP gets only Well Rested.
    expect(effectMultiplier(tired, "CHARACTER")).toBe(1.15);
  });

  it("TC-BUFF-007: deleting the meditation takes Focused Mind back, unless another log earned it", () => {
    const [first, second] = [log("HLT_MEDITATE_L", 10, "10:00"), log("HLT_MEDITATE_L", 10, "10:15")];
    const study = log("EDU_STUDY_L", 45, "10:30");
    expect(masteryXp("EDU_STUDY_M", forLog([first, study], study.id))).toBe(11);
    expect(masteryXp("EDU_STUDY_M", forLog([study], study.id))).toBe(10);
    expect(masteryXp("EDU_STUDY_M", forLog([second, study], study.id))).toBe(11);
  });
});

describe("debuffs", () => {
  it("TC-BUFF-002: 600 minutes of Deep work give Burnout Warning for the whole next day", () => {
    const work = [
      log("CAR_FOCUS_L", 300, "08:00", { date: YESTERDAY }),
      log("CAR_FOCUS_L", 50, "14:00", { date: YESTERDAY }),
      log("CAR_FOCUS_L", 250, "15:00", { date: YESTERDAY }),
    ];
    // Not on the day itself, nor for a late-night log that counts for it.
    const sameDay = { gameDate: YESTERDAY, dayBefore: "2026-12-27" };
    expect(names(active(work, "20:00", { ...sameDay, date: YESTERDAY }))).toEqual(["In the Zone"]);
    expect(names(active(work, "01:00", sameDay))).toEqual(["In the Zone"]);

    for (const time of ["00:00", "23:59"]) {
      const effects = active(work, time);
      expect(effects).toEqual([
        { effect: "BURNOUT_WARNING", percent: 10, endsAt: null, earnedBy: work.map((l) => l.id), strained: [] },
      ]);
      expect(masteryXp("CAR_FOCUS_M", effects)).toBe(9);
      expect(effectMultiplier(effects, "CHARACTER")).toBe(1);
    }
    expect(active(work, "00:00", { date: "2026-12-30", gameDate: "2026-12-30", dayBefore: TODAY })).toEqual([]);
  });

  it("counts only Deep work toward Burnout Warning, and needs all 600 minutes", () => {
    const deepWork = log("CAR_FOCUS_L", 599, "08:00", { date: YESTERDAY });
    expect(active([deepWork, log("CAR_CODE_L", 300, "20:00", { date: YESTERDAY })], "09:00")).toEqual([]);
  });

  it("TC-BUFF-008: a beginner's 90-minute Heavy gym session makes the next day Overtrained", () => {
    const gym = log("FIT_GYM_L", 90, "18:00", { date: YESTERDAY });
    expect(logStrain(gym)).toBeCloseTo(7.2);
    const strength = log("FIT_GYM_L", 60, "18:00");
    // Still loading Strength on the day itself: nothing yet.
    expect(names(active([gym], "19:00", { date: YESTERDAY, gameDate: YESTERDAY, dayBefore: "2026-12-27" }))).toEqual([
      "Energized",
    ]);
    const effects = forLog([gym, strength], strength.id);
    expect(effects).toEqual([
      { effect: "OVERTRAINED", percent: 10, endsAt: null, earnedBy: [gym.id], strained: ["STR"] },
    ]);
    expect(masteryXp("FIT_GYM_H", effects)).toBe(18);
    expect(masteryXp("FIT_GYM_H", effects, 0.5)).toBe(9);
    expect(strainedCredit(1.75)).toBe(1.3125);
  });

  it("leaves a beginner's 60-minute walk alone, with a strain of 2.4", () => {
    const walk = log("FIT_WALK_L", 60, "18:00", { date: YESTERDAY });
    expect(logStrain(walk)).toBeCloseTo(2.4);
    expect(active([walk], "09:00", { date: TODAY })).toEqual([]);
  });

  it("adds up each attribute's strain on its own, and triggers at exactly the limit", () => {
    const part = (attribute: EffectLog["attribute"], load: number, intensityScore = 5) => ({ attribute, load, intensityScore });
    expect(strainedAttributes([part("STR", 2), part("END", 2)], LIMITS)).toEqual([]);
    expect(strainedAttributes([part("STR", 3), part("END", 2.99), part("DEX", 1.5, 10)], LIMITS)).toEqual(["STR", "DEX"]);
    // Thirty tenths add up to a hair off 3 in floating point.
    expect(strainedAttributes(Array.from({ length: 30 }, () => part("END", 0.1)), LIMITS)).toEqual(["END"]);
    expect(strainedAttributes([part("KNO", 50), part("FOC", 50), part("VIT", 50)], LIMITS)).toEqual([]);
  });

  it("measures strain against the player's own optimal load", () => {
    const profile: TrainingProfile = { birthYear: 1970, strengthFrequency: "THREE_PLUS", cardioFrequency: "RARELY" };
    expect(LIMITS).toEqual({ STR: 3, END: 3, DEX: 3 });
    // 56 that year: 0.8 of the optimal load. Strength starts at 3 from the intake.
    expect(strainLimits(LEVEL_1, profile, YESTERDAY)).toEqual({ STR: 7.2, END: 2.4, DEX: 2.4 });
    expect(strainLimits({ ...LEVEL_1, DEX: 10 }, null, YESTERDAY).DEX).toBe(9);
  });

  it("refuses a log that isn't among those given", () => {
    expect(() => active([], "09:00", { logId: "missing" })).toThrow(/isn't one of the logs/);
  });
});

describe("what the player is told", () => {
  /** The buffs a log started. */
  const started = (logs: EffectLog[], logId: string, time: string) =>
    startedBuffs(logId, forLog(logs, logId), active(logs, time)).map((e) => [EFFECTS[e.effect].name, e.again]);

  it("says when a log starts a buff, or starts its hours over", () => {
    const logs = [log("HLT_MEDITATE_L", 10, "10:00"), log("HLT_MEDITATE_L", 10, "11:00"), log("HLT_MEDITATE_L", 10, "16:00")];
    expect(started(logs.slice(0, 1), logs[0].id, "10:00")).toEqual([["Focused Mind", false]]);
    expect(started(logs.slice(0, 2), logs[1].id, "11:00")).toEqual([["Focused Mind", true]]);
    expect(started(logs, logs[2].id, "16:00")).toEqual([["Focused Mind", false]]); // It had run out at 3:00 PM.
  });

  it("doesn't announce a rest-of-day buff twice, or one another log earned", () => {
    const logs = [log("HLT_WATER_L", 6, "10:00"), log("HLT_WATER_L", 2, "11:00"), log("EDU_STUDY_L", 20, "12:00")];
    expect(started(logs.slice(0, 1), logs[0].id, "10:00")).toEqual([["Hydrated", false]]);
    expect(started(logs.slice(0, 2), logs[1].id, "11:00")).toEqual([]);
    expect(started(logs, logs[2].id, "12:00")).toEqual([]);
  });

  it("lists everything a day earned, debuffs and expired buffs included", () => {
    const logs = [
      log("HLT_MEDITATE_L", 10, "20:00", { date: YESTERDAY }),
      log("HLT_MEDITATE_L", 10, "06:00"),
      log("FIT_GYM_L", 90, "07:00"),
      log("CAR_FOCUS_L", 600, "08:00"),
    ];
    expect(earnedEffects({ gameDate: TODAY, logs, limits: LIMITS, sleepRating: "GOOD" }).map((e) => EFFECTS[e.effect].name)).toEqual([
      "Well Rested",
      "Energized",
      "Focused Mind",
      "In the Zone",
      "Burnout Warning",
      "Overtrained",
    ]);
    const yesterday = (sleepRating: SleepRating | null) =>
      earnedEffects({ gameDate: YESTERDAY, logs, limits: LIMITS, sleepRating });
    expect(yesterday(null)).toHaveLength(1);
    expect(yesterday("ROUGH")).toHaveLength(1);
    expect(yesterday("DECENT")).toMatchObject([{ effect: "WELL_RESTED", percent: 5 }, {}]);
  });

  it("sums up what an effect does", () => {
    const summary = (effect: ActiveEffect["effect"], percent: number, strained: ActiveEffect["strained"] = []) =>
      effectSummary({ effect, percent, strained });
    expect(summary("WELL_RESTED", 15)).toBe("+15% XP from everything");
    expect(summary("FOCUSED_MIND", 10)).toBe("+10% Education and Career mastery XP");
    expect(summary("CONNECTED", 10)).toBe("+10% Leadership, Communication and Career Development mastery XP");
    expect(summary("OVERTRAINED", 10, ["STR", "END"])).toBe("-10% Fitness mastery XP, and 25% fewer Strength and Endurance points");
  });
});
