import { describe, expect, it } from "vitest";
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
    loggable: true,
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
  it("finds activities by alias, keeping catalog order", () => {
    expect(searchActivities(CATALOG, "stairs").map((a) => a.name)).toEqual(["Stair climbing session", "Take the stairs"]);
  });

  it("stops at the limit and ignores an empty query", () => {
    expect(searchActivities(CATALOG, "stairs", 1)).toHaveLength(1);
    expect(searchActivities(CATALOG, " ")).toEqual([]);
  });
});
