import { describe, expect, it } from "vitest";
import { openingVersion } from "./activities";
import { catalogOptions } from "./catalogOptions.fixture";
import { closeMatches, searchActivities, searchSkillsByActivity } from "./search";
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
    own: false,
    art: { activityGroup: name, specialization, attribute: "DEX" },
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
  const names = (query: string, limit?: number) => searchActivities(CATALOG, query, limit).map((m) => m.activity.label);

  it("lists exact aliases first, then names, then parts of an alias", () => {
    const list = [
      act("Rowing - Workout", "Endurance", ["concept2"]),
      act("Elliptical - Easy", "Endurance", ["elliptical machine"]),
      act("Physical therapy - Session", "Recovery", ["rehab", "PT"]),
    ];
    expect(searchActivities(list, "pt").map((m) => [m.activity.label, m.by, m.alias])).toEqual([
      ["Physical therapy", "ALIAS", "PT"],
      ["Elliptical", "NAME", null],
      ["Rowing", "ALSO_KNOWN_AS", "concept2"],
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

  describe("in the real catalog", () => {
    const catalog = catalogOptions();
    const search = (query: string) => searchActivities(catalog, query);

    it("TC-LOG-006: lists Physical therapy once for PT, then Elliptical", () => {
      const found = search("PT").map((m) => m.activity.label);
      expect(found.slice(0, 2)).toEqual(["Physical therapy", "Elliptical"]);
      expect(new Set(found).size).toBe(found.length);
    });

    it("TC-LOG-006: finds Golf once for driving range, and opens on that action even if another was logged last", () => {
      const golf = search("driving range").filter((m) => m.activity.group === "HOB_GOLF");
      expect(golf).toHaveLength(1);
      expect(openingVersion(golf[0].versions, [{ activityCode: "HOB_GOLF_L", amount: 20 }]).name).toBe("Golf - Driving range");
    });

    it("opens on the action logged last when the search fits every one", () => {
      const [golf] = search("golf");
      expect(golf.versions).toHaveLength(3);
      expect(openingVersion(golf.versions, [{ activityCode: "HOB_GOLF_H", amount: 240 }]).code).toBe("HOB_GOLF_H");
    });

    it("never lists an activity twice, whatever is searched", () => {
      for (const query of ["session", "light", "walk", "run", "practice", "a"]) {
        const groups = searchActivities(catalog, query, 500).map((m) => m.activity.group);
        expect(new Set(groups).size, query).toBe(groups.length);
      }
    });
  });
});

describe("TC-STREAK-014: Gym is now Weight training (R12.1)", () => {
  it('is found by "gym" and by its old names', () => {
    for (const words of ["gym", "gym session", "gym workout", "light gym session", "heavy gym session"]) {
      expect(searchActivities(catalogOptions(), words)[0].activity.label, words).toBe("Weight training");
    }
  });
});

describe("TC-OWN-001: close matches come first (R12.2)", () => {
  const close = (name: string) => closeMatches(catalogOptions(), name).map((m) => m.activity.label);

  it("finds activities by a word in the name, however it ends", () => {
    expect(close("Trail jogging")).toContain("Run");
    expect(close("Morning swim club")).toContain("Swim");
    expect(close("tennis")[0]).toBe("Tennis");
  });

  it("lists each activity once, and a few at most", () => {
    const labels = close("strength workout and light stretching walk");
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels.length).toBeLessThanOrEqual(6);
  });

  it("finds nothing for a name that's like nothing, or empty", () => {
    expect(close("Zzyzx")).toEqual([]);
    expect(close("")).toEqual([]);
  });

  it("finds an own activity in any language, with or without its accents", () => {
    const own = { ...act("Pétanque", "Golf"), own: true };
    const katana = { ...act("居合道", "Golf"), own: true };
    expect(searchActivities([own, katana], "petanque")).toHaveLength(1);
    expect(searchActivities([own, katana], "居合")).toHaveLength(1);
  });
});
