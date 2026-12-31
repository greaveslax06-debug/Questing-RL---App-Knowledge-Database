import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ownActivityInput, skillsOf, OWN_NAME_MAX_LENGTH } from "@/lib/ownActivities";
import { catalogOptions } from "@/lib/catalogOptions.fixture";
import { shownActivity } from "@/lib/format";
import { deriveSkills, parseActivities, parseMentorLines } from "../catalog/catalog";
import { parseCsv } from "../catalog/csv";
import { logLoad } from "./attributes";
import { LOGGING, OWN_ACTIVITIES, STANDARD_QUESTS } from "./config";
import { eliteCardCandidates, isEliteQuestActivity, type EliteActivity } from "./elite";
import { checkLogAmount, dayLogRewards } from "./logging";
import {
  copyAmounts,
  hasRoomForOwn,
  nameProblem,
  planOwnActivity,
  renamedVersion,
  rewardGroup,
  type OwnPlan,
  skillArt,
} from "./ownActivities";
import { canChangeInto, cardCandidates, changeCard, dealOffer, logCountsToward, skillHasQuests, type CardSource } from "./quests";
import { activeDates, isPhysical } from "./streaks";
import { nextVersion, versionForAmount, versionsByAmount } from "./versions";
import type { OwnDifficulty } from "@/lib/ownActivities";

const readCsv = (file: string) => parseCsv(readFileSync(join(process.cwd(), "prisma", "data", file), "utf8"));
const parsed = parseActivities(readCsv("activities.csv"));
// The skill's name stands in for its id.
const CATALOG = parsed.filter((a) => a.active).map((a) => ({ ...a, skillId: a.skillName }));
const SKILLS = deriveSkills(parsed).map((s) => ({ ...s, id: s.name }));
const MENTOR_LINES = parseMentorLines(readCsv("mentor_lines.csv"));
const groupsOf = [...new Set(CATALOG.map((a) => a.activityGroup))];

function plan(input: { name?: string; like?: string; difficulty?: OwnDifficulty; skill?: string }) {
  const like = input.like ? CATALOG.filter((a) => a.activityGroup === input.like) : null;
  return planOwnActivity({
    name: input.name ?? "My way",
    like,
    difficulty: input.difficulty ?? "SAME",
    skill: SKILLS.find((s) => s.name === (input.skill ?? like?.[0].skillName))!,
    skillActivities: CATALOG,
  });
}

/** An activity as its saved rows are read back. */
function made(id: string, input: Parameters<typeof plan>[0], edition = 1): (EliteActivity & OwnPlan["versions"][number])[] {
  const result = plan(input);
  if (!result.ok) throw new Error(result.reason);
  return result.plan.versions.map((v) => ({
    ...v,
    code: `OWN_${id}_${edition}_${v.intensity[0]}`,
    activityGroup: `OWN_${id}_${edition}`,
    unit: v.unit as EliteActivity["unit"],
    skillName: v.skillId,
    questKinds: [],
    versionsDifferBy: "AMOUNT",
    randomPool: "EVERYONE",
    active: true,
    eliteTarget: null,
    relatedActivities: [],
    ownActivityId: id,
    likeGroup: result.plan.likeGroup,
  }));
}

const defaults = (versions: readonly { defaultAmount: number }[]) => versions.map((v) => v.defaultAmount);
const catalogVersions = (group: string) => CATALOG.filter((a) => a.activityGroup === group);

/** The day's rewards for logs of these versions, in order. */
function rewards(logs: { characterXp: number; skillXp: number; activityGroup: string; skillId: string; ownActivityId?: string | null; likeGroup?: string | null }[]) {
  const day = logs.map((l, i) => ({
    id: String(i),
    activityGroup: rewardGroup({ ...l, ownActivityId: l.ownActivityId ?? null, likeGroup: l.likeGroup ?? null }),
    characterXp: l.characterXp,
    skillXp: l.skillXp,
    multiplier: 1,
  }));
  return [...dayLogRewards(day).values()];
}

describe("TC-OWN-001: a harder copy of Run", () => {
  const jog = made("JOG", { like: "FIT_RUN", difficulty: "HARDER" });
  const run = catalogVersions("FIT_RUN");

  it("starts its versions at 10, 25 and 45 minutes, so 45 minutes is Heavy", () => {
    expect(defaults(run)).toEqual([15, 30, 60]);
    expect(defaults(jog)).toEqual([10, 25, 45]);
    expect(versionForAmount(jog[0], jog, 45).intensity).toBe("HEAVY");
    expect(versionForAmount(jog[0], jog, 44).intensity).toBe("MODERATE");
  });

  it("keeps everything else", () => {
    jog.forEach((v, i) => {
      const { characterXp, skillXp, attribute, attributePoints, intensityScore, safetyNote, maxAmountPerLog, unit, category, specialization } = run[i];
      expect(v).toMatchObject({ characterXp, skillXp, attribute, attributePoints, intensityScore, safetyNote, maxAmountPerLog, unit, category, specialization, copiedFrom: run[i].code });
    });
  });

  it("shares the 2 rewarded logs a day with Run, so the third log gives nothing", () => {
    expect(rewards([jog[2], run[0], run[0]]).map((r) => r.rewarded)).toEqual([true, true, false]);
  });

  it("counts an hour as a third more load", () => {
    const load = (versions: readonly (EliteActivity & { attributePoints: number })[]) => {
      const v = versionForAmount(versions[0], versions, 60);
      return logLoad({ amount: 60, attributePoints: v.attributePoints, defaultAmount: v.defaultAmount, next: nextVersion(v.code, versions) });
    };
    expect(load(jog) / load(run)).toBeCloseTo(4 / 3);
  });
});

describe("Copy amounts", () => {
  it("rounds minutes to the nearest 5, halves up, and other units to a whole number", () => {
    expect(copyAmounts([15, 30, 60], "MINUTES", "EASIER")).toEqual([20, 40, 75]);
    expect(copyAmounts([10, 30, 75], "REPS", "HARDER")).toEqual([8, 23, 56]);
    expect(copyAmounts([10, 30, 75], "REPS", "SAME")).toEqual([10, 30, 75]);
  });

  it("keeps the original's amount where rounding would give 0 or the same as the version before", () => {
    expect(copyAmounts([1, 2, 3], "COUNT", "HARDER")).toEqual([1, 2, 3]);
    expect(copyAmounts([3, 10, 20], "MINUTES", "HARDER")).toEqual([3, 10, 15]);
  });

  it("gives every activity in the catalog rising amounts within its longest log", () => {
    for (const group of groupsOf) {
      const versions = versionsByAmount(catalogVersions(group));
      if (!versions) continue;
      for (const difficulty of ["EASIER", "HARDER"] as const) {
        const amounts = copyAmounts(defaults(versions), versions[0].unit, difficulty);
        expect(amounts[0], group).toBeGreaterThan(0);
        expect(amounts[1], group).toBeGreaterThan(amounts[0]);
        expect(amounts[2], group).toBeGreaterThan(amounts[1]);
        expect(amounts[2], group).toBeLessThanOrEqual(versions[2].maxAmountPerLog);
      }
    }
  });
});

describe("TC-OWN-002: an activity like nothing in the catalog", () => {
  const strength = made("KETTLE", { skill: "Strength" });
  const second = made("SANDBAG", { skill: "Strength" });
  const guitar = made("LUTE", { skill: "Guitar" });

  it("needs 15, 30 and 60 minutes, with the XP every activity pays", () => {
    for (const versions of [strength, guitar]) {
      expect(defaults(versions)).toEqual([15, 30, 60]);
      expect(versions.map((v) => v.skillXp)).toEqual([5, 10, 20]);
    }
    for (const { intensity, characterXp, skillXp, attributePoints } of OWN_ACTIVITIES.standard.versions) {
      const same = CATALOG.filter((a) => a.intensity === intensity);
      expect(same.every((a) => a.characterXp === characterXp && a.skillXp === skillXp && a.attributePoints === attributePoints)).toBe(true);
    }
  });

  it("gives no buffs and holds up to 240 minutes a log", () => {
    expect(strength.map((v) => v.copiedFrom)).toEqual([null, null, null]);
    expect(checkLogAmount(240, strength[0].maxAmountPerLog)).toEqual({ ok: true });
    expect(checkLogAmount(241, strength[0].maxAmountPerLog)).toEqual({ ok: false, reason: "ABOVE_MAX" });
  });

  it("rewards only the first 2 logs a day of all the player's activities for the skill", () => {
    expect(rewards([strength[0], strength[0], second[0], guitar[0]]).map((r) => r.rewarded)).toEqual([true, true, false, true]);
  });

  it("makes an active day with Strength, and not with Guitar", () => {
    expect(isPhysical(strength[0])).toBe(true);
    expect(isPhysical(guitar[0])).toBe(false);
    const day = { gameDate: "2026-12-07", amount: 15, activityGroup: strength[0].activityGroup, smallest: null };
    expect(activeDates([day])).toEqual(["2026-12-07"]);
  });

  it("trains what most of the skill's activities train, at their average intensity", () => {
    expect(strength[0]).toMatchObject({ attribute: "STR", category: "FITNESS", specialization: "Strength Training" });
    expect(strength.map((v) => v.intensityScore)).toEqual([5, 6, 7]);
    const attributeOf = (skill: string) => made("X", { skill })[0].attribute;
    expect(["Mindfulness", "Career Development", "Languages", "Mobility", "Guitar"].map(attributeOf)).toEqual(["FOC", "CHA", "KNO", "VIT", "DEX"]);
    // Fishing's two are tied, so Fishing itself decides.
    expect(attributeOf("Fishing")).toBe("FOC");
  });

  it("works for every skill except Sleep", () => {
    for (const { name } of SKILLS) expect(plan({ skill: name }).ok, name).toBe(name !== "Sleep");
    expect(skillsOf(catalogOptions())).toHaveLength(SKILLS.length);
  });
});

describe("Your own activities: what they're like", () => {
  it("gives standard amounts when the closest activity has separate actions", () => {
    const result = plan({ like: "HOB_GOLF", difficulty: "HARDER" });
    expect(result).toMatchObject({ ok: true, plan: { likeGroup: null, difficulty: "SAME", skillId: "Golf" } });
    expect(plan({ like: "HOB_GOLF", skill: "Tennis" })).toEqual({ ok: false, reason: "SKILL_NOT_ALLOWED" });
    // Sleep has its check-in, so nothing with standard amounts can train it.
    expect(plan({ like: "HLT_BEDTIME" }).ok).toBe(false);
  });

  it("lets only the skill change, within the category", () => {
    const [light] = made("X", { like: "FIT_RUN", skill: "Strength" });
    expect(light).toMatchObject({ skillId: "Strength", attribute: "END", specialization: "Cardio", likeGroup: "FIT_RUN" });
    expect(plan({ like: "FIT_RUN", skill: "Guitar" })).toEqual({ ok: false, reason: "SKILL_NOT_ALLOWED" });
  });

  it("counts a copy as physical when its original is, whatever its skill", () => {
    expect(isPhysical(made("X", { like: "HOB_GARDEN" })[0])).toBe(true);
    expect(isPhysical(made("X", { like: "HOB_FISHING", skill: "Tennis" })[0])).toBe(false);
    for (const skill of ["Camping", "Gardening", "Paddling", "Tennis", "Golf", "Mobility"]) {
      expect(isPhysical(made("X", { skill })[0]), skill).toBe(true);
    }
    expect(isPhysical(made("X", { skill: "Fishing" })[0])).toBe(false);
  });

  it("counts in the original's word, and keeps it when renamed", () => {
    const [light] = made("X", { name: "Smoothie bowl", like: "HLT_MEAL", difficulty: "HARDER" });
    expect(shownActivity(light)).toEqual({ activityName: "Smoothie bowl", unit: "MEALS" });
    expect(shownActivity({ ...light, name: renamedVersion(light.name, "Berry bowl") })).toEqual({ activityName: "Berry bowl", unit: "MEALS" });
    expect(renamedVersion("Trail jog", "Hill jog")).toBe("Hill jog");
  });
});

describe("TC-OWN-003: quests for an own activity", () => {
  const jog = made("JOG", { like: "FIT_RUN", difficulty: "HARDER" });
  const run = catalogVersions("FIT_RUN");
  const catalog = [...CATALOG, ...jog];
  const everySkill = new Set(SKILLS.map((s) => s.id));
  const cardsFrom = (source: CardSource, taken: typeof jog = []) =>
    cardCandidates(source, {
      catalog,
      slottedSkillIds: everySkill,
      chosen: new Set(groupsOf),
      activeQuests: taken,
      openCards: [],
      justCompleted: [],
      fullPools: new Set(),
    });

  it("pays a flat 10 XP for its Light amount", () => {
    const cards = dealOffer({ ...cardsFrom({ kind: "OWN", ownActivityId: "JOG" }), mentorLines: MENTOR_LINES, rng: () => 0.9, count: 3 });
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ activityCode: jog[0].code, targetAmount: 10, xpReward: STANDARD_QUESTS.flatXp });
    expect(cardsFrom({ kind: "OWN", ownActivityId: "OTHER" }).eligible).toEqual([]);
  });

  it("is never dealt any other way, or as an Elite quest", () => {
    const sources: CardSource[] = [{ kind: "RANDOM" }, { kind: "ATTRIBUTE", attribute: "END" }, { kind: "SKILL", skillId: "Endurance" }];
    const isOwn = (a: { ownActivityId?: string | null }) => a.ownActivityId != null;
    for (const source of sources) {
      const standard = cardsFrom(source);
      expect([standard.eligible, ...(standard.fallbacks ?? []), ...(standard.otherVersions ?? [])].flat().some(isOwn)).toBe(false);
      const elite = eliteCardCandidates(source, {
        catalog,
        slottedSkillIds: everySkill,
        chosen: new Set(),
        activeQuests: [],
        openCards: { standard: [], elite: [] },
        justCompleted: [],
      });
      expect([elite.eligible, ...(elite.fallbacks ?? []), ...(elite.otherVersions ?? [])].flat().some(isOwn)).toBe(false);
    }
    expect(jog.some(isEliteQuestActivity)).toBe(false);
    expect(skillHasQuests(jog, "Endurance")).toBe(false);
  });

  it("moves only its own quest, and a run only the run quest", () => {
    const [ownQuest, runQuest] = [jog[0], run[0]];
    expect([logCountsToward(ownQuest, jog[2]), logCountsToward(ownQuest, run[2])]).toEqual([true, false]);
    expect([logCountsToward(runQuest, run[2]), logCountsToward(runQuest, jog[2])]).toEqual([true, false]);
    // Nor a quest for its skill, or another of the player's activities.
    expect(logCountsToward(catalogVersions("FIT_BIKE")[0] ?? run[0], jog[2])).toBe(false);
    expect(logCountsToward(ownQuest, made("HILLS", { like: "FIT_RUN" })[2])).toBe(false);
  });

  it("still counts its logs after a change, in the same unit", () => {
    expect(logCountsToward(jog[0], made("JOG", { like: "FIT_WALK" }, 2)[0])).toBe(true);
    expect(logCountsToward(jog[0], made("JOG", { like: "FIT_PUSHUPS" }, 2)[0])).toBe(false);
  });

  it("lets a card be changed into it from Level 2, but never into a copy of a nap", () => {
    const dealt = { activityCode: "FIT_WALK_L", targetAmount: 10, xpReward: 20 };
    const change = (level: number) =>
      changeCard({ dealt, change: { activityCode: jog[0].code }, catalog, level, activeQuests: [], otherCards: [], modifiedToday: new Set() });
    expect(change(1)).toEqual({ ok: false, reason: "LEVEL_TOO_LOW" });
    expect(change(2)).toMatchObject({ ok: true, xpReward: STANDARD_QUESTS.flatXp, quest: { targetAmount: 10 } });
    expect(canChangeInto(made("X", { like: "HLT_NAP" })[0])).toBe(false);
  });
});

describe("TC-OWN-004: names and places", () => {
  const catalog = CATALOG.map((a) => a.name);

  it("holds 10 at a time", () => {
    expect([9, 10].map(hasRoomForOwn)).toEqual([true, false]);
  });

  it("refuses a name that's already used", () => {
    expect(nameProblem("tennis", { own: [], catalog })).toBe("IN_CATALOG");
    expect(nameProblem("Golf – Driving range", { own: [], catalog })).toBe("IN_CATALOG");
    expect(nameProblem("trail JOG", { own: ["Trail jog"], catalog })).toBe("TAKEN_BY_OWN");
    expect(nameProblem("Trail jog", { own: [], catalog })).toBeNull();
  });
});

describe("EX-ACT-006: farming made-up activities", () => {
  it("gives five copies of Run 2 rewarded logs a day in all", () => {
    const logs = Array.from({ length: 5 }, (_, i) => made(`RUN${i}`, { like: "FIT_RUN" })[2]).flatMap((v) => [v, v]);
    expect(rewards(logs).filter((r) => r.rewarded)).toHaveLength(2);
  });

  it("gives five activities for one skill 2 in all, changed or made again", () => {
    const logs = Array.from({ length: 5 }, (_, i) => made(`GYM${i}`, { skill: "Strength" }, i + 1)[2]).flatMap((v) => [v, v]);
    expect(rewards(logs).filter((r) => r.rewarded)).toHaveLength(2);
  });

  it("keeps the daily cap on log XP across skills", () => {
    const logs = ["Strength", "Guitar", "Chess", "Writing"].map((skill, i) => made(`X${i}`, { skill })[2]);
    expect(rewards(logs).reduce((sum, r) => sum + r.characterXpAwarded, 0)).toBe(LOGGING.dailyCharacterXpCap);
  });
});

describe("EX-ACT-007: tampering with a created activity", () => {
  it("drops everything but the choices", () => {
    const tampered = { name: "Trail jog", like: "FIT_RUN", difficulty: "HARDER", characterXp: 500, versions: [{ intensity: "HEAVY", defaultAmount: 1 }] };
    expect(ownActivityInput.parse(tampered)).toEqual({ name: "Trail jog", like: "FIT_RUN", difficulty: "HARDER" });
    expect(ownActivityInput.parse({ name: "Lute", skillId: "s1", difficulty: "HARDER", unit: "HOURS" })).toEqual({ name: "Lute", skillId: "s1" });
    expect(ownActivityInput.safeParse({ name: "X", like: "FIT_RUN", difficulty: "TRIVIAL" }).success).toBe(false);
    expect(ownActivityInput.safeParse({ name: "X" }).success).toBe(false);
  });

  it("keeps a name as plain text on one line", () => {
    const nameOf = (name: string) => ownActivityInput.parse({ name, skillId: "s1" }).name;
    expect(nameOf("<script>alert(1)</script>")).toBe("<script>alert(1)</script>");
    expect(nameOf("  Trail \n\t jog ")).toBe("Trail jog");
    expect(nameOf("Couch - 5k")).toBe("Couch – 5k");
  });

  it("refuses a name that's empty, too long or only marks", () => {
    const message = (name: unknown) => ownActivityInput.safeParse({ name, skillId: "s1" }).error?.issues[0].message;
    expect(message("   ")).toBe("Give your activity a name.");
    expect(message("...")).toBe("Give your activity a name.");
    expect(message(undefined)).toBe("Give your activity a name.");
    expect(message("a".repeat(OWN_NAME_MAX_LENGTH + 1))).toBeTruthy();
    expect(ownActivityInput.safeParse({ name: "a".repeat(OWN_NAME_MAX_LENGTH), skillId: "s1" }).success).toBe(true);
  });
});

describe("TC-BOOK-001: a skill's icon", () => {
  const activity = (activityGroup: string, attribute: "STR" | "END" | "DEX") => ({
    activityGroup,
    attribute,
    name: activityGroup,
    intensity: "LIGHT" as const,
  });

  it("is its only activity's own, on the stone of the attribute it trains", () => {
    expect(skillArt({ name: "Guitar", specialization: "Music" }, [activity("HOB_GUITAR", "DEX")])).toEqual({
      activityGroup: "HOB_GUITAR",
      specialization: "Music",
      attribute: "DEX",
    });
  });

  it("is its specialization's when it has several, on the stone most of them train", () => {
    const several = [activity("A", "END"), activity("B", "STR"), activity("C", "END")];
    expect(skillArt({ name: "Endurance", specialization: "Cardio" }, several)).toEqual({
      activityGroup: "",
      specialization: "Cardio",
      attribute: "END",
    });
  });

  it("is grey for a skill with no active activity", () => {
    expect(skillArt({ name: "Lost art", specialization: "Music" }, []).attribute).toBe("");
  });
});
