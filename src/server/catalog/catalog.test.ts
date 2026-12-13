import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { deriveSkills, parseActivities, parseMentorLines, type ActivitySeed } from "./catalog";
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
    quest_types: "STANDARD, ELITE",
    versions_differ_by: "AMOUNT",
    default_quick_pick: "TRUE",
    active: "TRUE",
    ...overrides,
  };
}

function activity(overrides: Partial<ActivitySeed>): ActivitySeed {
  return { ...parseActivities([activityRow()])[0], ...overrides };
}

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
      questKinds: ["STANDARD", "ELITE"],
      versionsDifferBy: "AMOUNT",
      defaultQuickPick: true,
      active: true,
    });
  });

  it("trims quest_types and treats an empty one as never a quest", () => {
    expect(parseActivities([activityRow({ quest_types: " ELITE " })])[0].questKinds).toEqual([
      "ELITE",
    ]);
    expect(parseActivities([activityRow({ quest_types: "" })])[0].questKinds).toEqual([]);
  });

  it("keeps fractional amounts", () => {
    const [a] = parseActivities([activityRow({ unit: "LITERS", default_amount: "0.5", max_amount_per_log: "3" })]);
    expect(a.defaultAmount).toBe(0.5);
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

  it("has 375 valid activities, 3 versions per group", () => {
    expect(activities).toHaveLength(375);
    const groups = new Map<string, string[]>();
    for (const a of activities) {
      groups.set(a.activityGroup, [...(groups.get(a.activityGroup) ?? []), a.intensity]);
    }
    expect(groups.size).toBe(125);
    for (const intensities of groups.values()) {
      expect(intensities.sort()).toEqual(["HEAVY", "LIGHT", "MODERATE"]);
    }
  });

  it("derives one skill per primary skill without errors", () => {
    expect(deriveSkills(activities).length).toBeGreaterThan(0);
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
