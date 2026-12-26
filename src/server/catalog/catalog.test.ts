import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { deriveSkills, parseActivities, parseMentorLines, type ActivitySeed } from "./catalog";
import { EFFECTS } from "../game/config";
import { parseCsv, type CsvRow } from "./csv";

function activityRow(overrides: Partial<CsvRow> = {}): CsvRow {
  return {
    code: "FIT_GYM_L",
    activity_group: "FIT_GYM",
    name: "Light gym session",
    intensity: "LIGHT",
    category: "FITNESS",
    specialization: "Strength Training",
    primary_skill: "Strength",
    unit: "MINUTES",
    default_amount: "30",
    max_amount_per_log: "180",
    aliases: "gym; lifting; weights",
    character_xp: "2",
    skill_xp: "5",
    intensity_score: "6",
    attribute: "STR",
    attribute_points: "1",
    quest_types: "STANDARD",
    elite_target: "",
    related_activities: "",
    versions_differ_by: "AMOUNT",
    random_pool: "EVERYONE",
    safety_note: "",
    default_quick_pick: "TRUE",
    active: "TRUE",
    effect_rule: "",
    ...overrides,
  };
}

function activity(overrides: Partial<ActivitySeed>): ActivitySeed {
  return { ...parseActivities([activityRow()])[0], ...overrides };
}

describe("effect_rule", () => {
  const rules = (effect_rule: string, active = "TRUE") =>
    parseActivities([activityRow({ effect_rule, active })])[0].effectRules;

  it("reads min, dailyMin and no condition", () => {
    expect(
      rules('[{"buff": "Energized"}, {"buff": "Fresh Air", "min": 60}, {"debuff": "Burnout Warning", "dailyMin": 600}]'),
    ).toEqual([
      { effect: "ENERGIZED", min: null, dailyMin: null },
      { effect: "FRESH_AIR", min: 60, dailyMin: null },
      { effect: "BURNOUT_WARNING", min: null, dailyMin: 600 },
    ]);
    expect(rules(" ")).toEqual([]);
  });

  it("stops the seed on an effect that doesn't exist, or that an activity can't earn", () => {
    for (const rule of [
      '[{"buff": "Invincible"}]',
      '[{"debuff": "Sleep Deprived"}]',
      '[{"debuff": "Energized"}]', // a buff, not a debuff
      '[{"buff": "Well Rested"}]', // only from the check-in
      '[{"debuff": "Overtrained"}]', // only from strain
    ]) {
      expect(() => rules(rule), rule).toThrow(/effect_rule.*that an activity can earn/);
    }
  });

  it("stops the seed on a rule it can't read", () => {
    for (const rule of [
      "Energized",
      '{"buff": "Energized"}',
      "[{}]",
      '[{"buff": "Energized", "below": 5}]',
      '[{"buff": "Energized", "min": "10"}]',
      '[{"buff": "Energized", "min": 0}]',
      '[{"buff": "Energized", "min": 10, "dailyMin": 20}]',
      '[{"buff": "Energized", "debuff": "Burnout Warning"}]',
    ]) {
      expect(() => rules(rule), rule).toThrow(/effect_rule/);
    }
  });

  it("skips a retired activity's rules, whatever they say", () => {
    expect(rules('[{"debuff": "Sleep Deprived", "below": 5}]', "FALSE")).toEqual([]);
    expect(rules("not even JSON", " false ")).toEqual([]);
  });
});

describe("elite_target and related_activities", () => {
  const core = activityRow({ code: "FIT_CORE_L", activity_group: "FIT_CORE" });
  const stretch = activityRow({ code: "FIT_STRETCH_L", activity_group: "FIT_STRETCH" });
  const gym = (overrides: Partial<CsvRow> = {}) =>
    activityRow({
      quest_types: "STANDARD, ELITE",
      elite_target: "3 sessions",
      related_activities: "FIT_CORE; FIT_STRETCH",
      ...overrides,
    });
  const parse = (row: CsvRow) => parseActivities([row, core, stretch])[0];

  it("reads one session, one project and a number of sessions", () => {
    expect(parse(gym())).toMatchObject({
      questKinds: ["STANDARD", "ELITE"],
      eliteTarget: { kind: "SESSIONS", sessions: 3 },
      relatedActivities: ["FIT_CORE", "FIT_STRETCH"],
    });
    expect(parse(gym({ elite_target: "1 session" })).eliteTarget).toEqual({ kind: "SESSIONS", sessions: 1 });
    expect(parse(gym({ elite_target: " 1 project " })).eliteTarget).toEqual({ kind: "PROJECT" });
  });

  it("stops the seed on an Elite activity without a valid target", () => {
    for (const elite_target of ["", "3", "0 sessions", "8 sessions", "2.5 sessions", "2 projects", "three sessions"]) {
      expect(() => parse(gym({ elite_target })), elite_target).toThrow(/elite_target/);
    }
  });

  it("stops the seed on fewer than 2 related activities, counting neither repeats nor itself", () => {
    for (const related_activities of ["", "FIT_CORE", "FIT_CORE;FIT_CORE", "FIT_CORE;FIT_GYM"]) {
      expect(() => parse(gym({ related_activities })), related_activities).toThrow(/related_activities.*at least 2/);
    }
  });

  it("stops the seed on a related activity that doesn't exist or is retired", () => {
    expect(() => parse(gym({ related_activities: "FIT_CORE;FIT_STRETCH;HOB_CAMPFIRE" }))).toThrow(
      /FIT_GYM_L.*no active activity called HOB_CAMPFIRE/,
    );
    expect(() => parseActivities([gym(), core, { ...stretch, active: "FALSE" }])).toThrow(/no active activity called FIT_STRETCH/);
  });

  it("asks nothing of a retired activity", () => {
    expect(parse(gym({ active: "FALSE", elite_target: "", related_activities: "" })).eliteTarget).toBeNull();
  });
});

describe("parseActivities", () => {
  it("maps a row to a seed record", () => {
    expect(parseActivities([activityRow()])[0]).toEqual({
      code: "FIT_GYM_L",
      activityGroup: "FIT_GYM",
      name: "Light gym session",
      intensity: "LIGHT",
      category: "FITNESS",
      specialization: "Strength Training",
      skillName: "Strength",
      unit: "MINUTES",
      defaultAmount: 30,
      maxAmountPerLog: 180,
      aliases: ["gym", "lifting", "weights"],
      characterXp: 2,
      skillXp: 5,
      intensityScore: 6,
      attribute: "STR",
      attributePoints: 1,
      questKinds: ["STANDARD"],
      eliteTarget: null,
      relatedActivities: [],
      versionsDifferBy: "AMOUNT",
      randomPool: "EVERYONE",
      safetyNote: null,
      defaultQuickPick: true,
      active: true,
      effectRules: [],
    });
  });

  it("trims quest_types and treats an empty one as never a quest", () => {
    expect(parseActivities([activityRow({ quest_types: " STANDARD " })])[0].questKinds).toEqual([
      "STANDARD",
    ]);
    expect(parseActivities([activityRow({ quest_types: "" })])[0].questKinds).toEqual([]);
  });

  it("keeps fractional amounts", () => {
    const [a] = parseActivities([activityRow({ unit: "CUPS", default_amount: "0.5", max_amount_per_log: "3" })]);
    expect(a.defaultAmount).toBe(0.5);
  });

  it("reads the safety note and who a Random card can deal it to", () => {
    const [a] = parseActivities([activityRow({ safety_note: " Listen to your body. ", random_pool: "CHOSEN" })]);
    expect(a.safetyNote).toBe("Listen to your body.");
    expect(a.randomPool).toBe("CHOSEN");
  });

  it("refuses an export that left out the new columns", () => {
    for (const column of ["safety_note", "random_pool"]) {
      const row = activityRow();
      delete row[column];
      expect(() => parseActivities([row]), column).toThrow(new RegExp(column));
    }
  });

  it("rejects unknown enum values, bad numbers and a default above the max", () => {
    const bad = [
      activityRow({ code: "A", category: "MAGIC" }),
      activityRow({ code: "B", unit: "MILES" }),
      activityRow({ code: "C", intensity_score: "11" }),
      activityRow({ code: "D", character_xp: "two" }),
      activityRow({ code: "E", quest_types: "STANDARD, DAILY" }),
      activityRow({ code: "F", default_amount: "200" }),
      activityRow({ code: "G", active: "yes" }),
      activityRow({ code: "H", attribute: "LUCK" }),
      activityRow({ code: "I", attribute_points: "0" }),
      activityRow({ code: "J", unit: "LITERS" }), // Replaced by CUPS.
      activityRow({ code: "K", random_pool: "SOME" }),
    ];
    for (const row of bad) {
      expect(() => parseActivities([row]), row.code).toThrow(/bad row/);
    }
  });

  it("rejects duplicate codes", () => {
    expect(() => parseActivities([activityRow(), activityRow()])).toThrow(/duplicate code/);
  });

  it("lists every bad row in one error", () => {
    expect(() =>
      parseActivities([activityRow({ code: "A", unit: "X" }), activityRow({ code: "B", unit: "Y" })]),
    ).toThrow(/2 bad row\(s\)/);
  });
});

describe("deriveSkills", () => {
  it("creates one skill per primary skill with its category and specialization", () => {
    const skills = deriveSkills([
      activity({ code: "1", skillName: "Strength" }),
      activity({ code: "2", skillName: "Strength" }),
    ]);
    expect(skills).toEqual([
      { name: "Strength", category: "FITNESS", specialization: "Strength Training", otherSpecializations: [] },
    ]);
  });

  it("uses the specialization most of the skill's activities have", () => {
    const [skill] = deriveSkills([
      activity({ code: "1", skillName: "Endurance", specialization: "Outdoor Training" }),
      activity({ code: "2", skillName: "Endurance", specialization: "Cardio" }),
      activity({ code: "3", skillName: "Endurance", specialization: "Cardio" }),
    ]);
    expect(skill.specialization).toBe("Cardio");
    expect(skill.otherSpecializations).toEqual(["Outdoor Training"]);
  });

  it("breaks a tie with the specialization listed first", () => {
    const [skill] = deriveSkills([
      activity({ code: "1", skillName: "Endurance", specialization: "Outdoor Training" }),
      activity({ code: "2", skillName: "Endurance", specialization: "Cardio" }),
    ]);
    expect(skill.specialization).toBe("Outdoor Training");
  });

  it("rejects a skill that spans categories", () => {
    expect(() =>
      deriveSkills([
        activity({ code: "1", skillName: "Focus", category: "HEALTH" }),
        activity({ code: "2", skillName: "Focus", category: "CAREER" }),
      ]),
    ).toThrow(/more than one category/);
  });
});

describe("parseMentorLines", () => {
  const row = { line_id: "FIT_01", category: "FITNESS", speaker: "Ranger Vale", line: "Onward.", status: "PLACEHOLDER" };

  it("maps a row to a seed record", () => {
    expect(parseMentorLines([row])).toEqual([
      { id: "FIT_01", category: "FITNESS", speaker: "Ranger Vale", line: "Onward.", status: "PLACEHOLDER" },
    ]);
  });

  it("rejects an empty line and duplicate ids", () => {
    expect(() => parseMentorLines([{ ...row, line: " " }])).toThrow(/bad row/);
    expect(() => parseMentorLines([row, row])).toThrow(/duplicate line_id/);
  });

  it("accepts only FINAL or PLACEHOLDER as a status", () => {
    expect(parseMentorLines([{ ...row, status: "FINAL" }])[0].status).toBe("FINAL");
    expect(() => parseMentorLines([{ ...row, status: "DRAFT" }])).toThrow(/bad row/);
  });
});

// The real exports, so a bad re-export from the sheet fails the tests.
describe("catalog exports in prisma/data", () => {
  const dataDir = join(process.cwd(), "prisma", "data");
  const activities = parseActivities(parseCsv(readFileSync(join(dataDir, "activities.csv"), "utf8")));
  const mentorLines = parseMentorLines(parseCsv(readFileSync(join(dataDir, "mentor_lines.csv"), "utf8")));

  it("has 408 valid activities, 384 of them active, 3 versions per group", () => {
    expect(activities).toHaveLength(408);
    expect(activities.filter((a) => a.active)).toHaveLength(384);
    const groups = new Map<string, string[]>();
    for (const a of activities) {
      groups.set(a.activityGroup, [...(groups.get(a.activityGroup) ?? []), a.intensity]);
    }
    expect(groups.size).toBe(136);
    for (const intensities of groups.values()) {
      expect(intensities.sort()).toEqual(["HEAVY", "LIGHT", "MODERATE"]);
    }
  });

  it("derives 41 skills, one per primary skill", () => {
    expect(deriveSkills(activities)).toHaveLength(41);
  });

  it("retires Sleep, Water on waking and the trimmed foods", () => {
    const retired = new Set(activities.filter((a) => !a.active).map((a) => a.activityGroup));
    expect(retired).toEqual(new Set([
        "HLT_SLEEP",
        "HLT_MORNINGWATER",
        "HLT_VEG",
        "HLT_FRUIT",
        "HLT_PROTEIN",
        "HLT_FIBER",
        "HLT_NOSUGAR",
        "HLT_MINDFULEAT",
      ]));
  });

  it("reads every active activity's effects, and none from the retired Sleep rows", () => {
    const rules = (code: string) => activities.find((a) => a.code === code)!.effectRules;
    expect(rules("CAR_FOCUS_H")).toEqual([
      { effect: "IN_THE_ZONE", min: 90, dailyMin: null },
      { effect: "BURNOUT_WARNING", min: null, dailyMin: 600 },
    ]);
    expect(rules("EDU_STUDY_L")).toEqual([{ effect: "SCHOLARS_MOMENTUM", min: 60, dailyMin: null }]);
    expect(rules("HLT_SLEEP_L")).toEqual([]);
    // Every effect an activity can earn is earned by at least one, and Physical therapy earns none.
    const used = new Set(activities.flatMap((a) => a.effectRules.map((r) => r.effect)));
    const fromActivities = Object.entries(EFFECTS).filter(([, e]) => e.earnedBy === "ACTIVITY").map(([code]) => code);
    expect([...used].sort()).toEqual(fromActivities.sort());
    const therapy = activities.filter((a) => /physical therapy/i.test(a.name));
    expect(therapy).toHaveLength(3);
    expect(therapy.flatMap((a) => a.effectRules)).toEqual([]);
  });

  it("moves stretching, yoga and foam rolling to Recovery", () => {
    const moved = activities.filter((a) => ["FIT_STRETCH", "FIT_YOGA", "FIT_FOAMROLL"].includes(a.activityGroup));
    expect(moved).toHaveLength(9);
    expect(new Set(moved.map((a) => a.attribute))).toEqual(new Set(["VIT"]));
  });

  it("has 113 Elite activities in one version each: 19 single sessions, 11 projects and 83 with 2 to 5 sessions", () => {
    // docs/IMPLEMENTATION_SPEC.md, R7.1.
    const elite = activities.filter((a) => a.active && a.questKinds.includes("ELITE"));
    expect(elite).toHaveLength(113);
    expect(new Set(elite.map((a) => a.activityGroup)).size).toBe(113);
    const sessions = elite.flatMap((a) => (a.eliteTarget?.kind === "SESSIONS" ? [a.eliteTarget.sessions] : []));
    expect(sessions.filter((n) => n === 1)).toHaveLength(19);
    expect(sessions.filter((n) => n >= 2 && n <= 5)).toHaveLength(83);
    expect(elite.filter((a) => a.eliteTarget?.kind === "PROJECT")).toHaveLength(11);
    expect(elite.some((a) => a.skillName === "Sleep" || a.skillName === "Recovery")).toBe(false);
  });

  it("has safety notes, and holds 65 active activities back until they're chosen", () => {
    expect(activities.find((a) => a.code === "FIT_SWIM_L")?.safetyNote).toMatch(/^Listen to your body, adventurer\./);
    expect(activities.find((a) => a.code === "FIT_WALK_L")?.safetyNote).toBeNull();
    const chosen = activities.filter((a) => a.active && a.randomPool === "CHOSEN");
    expect(new Set(chosen.map((a) => a.activityGroup)).size).toBe(65);
  });

  it("has 10 final mentor lines per category, plus the retired placeholders", () => {
    // The MentorLines tab as of the 2026-12-05 sync (R2.5 of docs/IMPLEMENTATION_SPEC.md).
    expect(mentorLines).toHaveLength(60);
    for (const category of ["FITNESS", "HEALTH", "CAREER", "EDUCATION", "HOBBIES"]) {
      expect(mentorLines.filter((l) => l.category === category && l.status === "FINAL")).toHaveLength(10);
    }
  });

  it("gives each category's final lines to its mentor, with Bard Wren for Hobbies", () => {
    // docs/LIFE_CATEGORIES.md, the mentor of each category.
    const mentors: Record<string, string> = {
      FITNESS: "Ranger Vale",
      HEALTH: "Keeper Elowen",
      CAREER: "Quartermaster Thorne",
      EDUCATION: "Master Arcanist Sol",
      HOBBIES: "Bard Wren",
    };
    for (const line of mentorLines.filter((l) => l.status === "FINAL")) {
      expect(line.speaker, line.id).toBe(mentors[line.category]);
    }
  });
});
