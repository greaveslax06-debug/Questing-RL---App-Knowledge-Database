import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseActivities } from "../server/catalog/catalog";
import { parseCsv } from "../server/catalog/csv";
import { searchActivities, searchSkillsByActivity } from "./search";
import type { ActivityOption } from "./types";

function act(name: string, skillName: string, aliases: string[] = [], specialization = "Sports"): ActivityOption {
  return {
    code: name,
    activityGroup: name,
    name,
    aliases,
    intensity: "LIGHT",
    category: "HOBBIES",
    specialization,
    skillId: skillName.toLowerCase(),
    skillName,
    unit: "MINUTES",
    defaultAmount: 10,
    maxAmountPerLog: 240,
    startsAt: null,
    safetyNote: null,
    loggable: true,
    attribute: "DEX",
    canBeQuest: true,
    elite: null,
  };
}

const CATALOG = [
  act("Bouldering warm-up", "Climbing", ["climbing", "bouldering", "rock climbing"]),
  act("Stair climbing session", "Endurance", ["stairs", "stair climber"], "Cardio"),
  act("Take the stairs", "Endurance", ["stairs"], "Cardio"),
  act("Short practice", "Guitar", ["guitar"], "Music"),
];

describe("searchSkillsByActivity", () => {
  it("finds a skill through an activity alias", () => {
    expect(searchSkillsByActivity(CATALOG, "rock climbing")).toEqual([
      { skillId: "climbing", skillName: "Climbing", activities: ["Bouldering warm-up"] },
    ]);
  });

  it("returns every skill with a match, once each, with the matching activities", () => {
    const result = searchSkillsByActivity(CATALOG, "climb");
    expect(result.map((m) => m.skillName)).toEqual(["Climbing", "Endurance"]);
    expect(result[1].activities).toEqual(["Stair climbing session"]);
  });

  it("ignores case and punctuation, and needs every word", () => {
    expect(searchSkillsByActivity(CATALOG, "  STAIRS!! ")[0].activities).toEqual(["Stair climbing session", "Take the stairs"]);
    expect(searchSkillsByActivity(CATALOG, "stairs guitar")).toEqual([]);
  });

  it("matches skill and specialization names too", () => {
    expect(searchSkillsByActivity(CATALOG, "music").map((m) => m.skillName)).toEqual(["Guitar"]);
  });

  it("returns nothing for an empty query", () => {
    expect(searchSkillsByActivity(CATALOG, "   ")).toEqual([]);
  });
});

describe("searchActivities", () => {
  const names = (query: string, limit?: number) => searchActivities(CATALOG, query, limit).map((m) => m.activity.name);

  it("lists exact aliases first, then names, then parts of an alias", () => {
    const list = [
      act("Rowing - Workout", "Endurance", ["concept2"]),
      act("Elliptical - Easy", "Endurance", ["elliptical machine"]),
      act("Physical therapy - Session", "Recovery", ["rehab", "PT"]),
    ];
    expect(searchActivities(list, "pt").map((m) => [m.activity.name, m.by, m.alias])).toEqual([
      ["Physical therapy - Session", "ALIAS", "PT"],
      ["Elliptical - Easy", "NAME", null],
      ["Rowing - Workout", "ALSO_KNOWN_AS", "concept2"],
    ]);
  });

  it("finds activities by alias, keeping catalog order", () => {
    expect(names("stairs")).toEqual(["Stair climbing session", "Take the stairs"]);
  });

  it("needs every word, from an alias and the name together at most", () => {
    const gym = [act("Gym - Heavy session", "Strength", ["lifting", "weights"])];
    expect(searchActivities(gym, "heavy lifting").map((m) => m.alias)).toEqual(["lifting"]);
    expect(searchActivities(gym, "heavy yoga")).toEqual([]);
  });

  it("stops at the limit and ignores an empty query", () => {
    expect(names("stairs", 1)).toHaveLength(1);
    expect(names(" ")).toEqual([]);
  });

  it("lists Physical therapy first for PT in the real catalog, then Elliptical", () => {
    const rows = parseActivities(parseCsv(readFileSync(join(process.cwd(), "prisma", "data", "activities.csv"), "utf8")));
    const catalog = rows.filter((a) => a.active).map((a) => ({ ...a, skillId: a.skillName, startsAt: null, loggable: true, canBeQuest: true, elite: null }));
    const groups = [...new Set(searchActivities(catalog, "PT").map((m) => m.activity.activityGroup))];
    expect(groups.slice(0, 2)).toEqual(["HLT_PT", "FIT_ELLIPTICAL"]);
  });
});
