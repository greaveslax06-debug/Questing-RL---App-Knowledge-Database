// Quest upgrades and rarity (docs/QUEST_SYSTEM.md, Upgrades; docs/LEVEL_UNLOCKS.md, Quest Upgrades).
// What each rarity asks for and pays is RARITY_RULES in config.ts.

import { QUEST_RARITIES, RARITY_RULES, UPGRADE_ODDS, type QuestRarity } from "./config";
import { eliteObjective, type EliteActivity, type EliteObjective } from "./elite";
import { canBeDealt, isSealed, type QuestActivity, type Rng } from "./quests";
import { INTENSITY_RANK, type Intensity } from "./versions";
import type { ExerciseLimitation } from "@/lib/intake";

/** What a roll can give. A Common quest is one without an upgrade. */
export type UpgradeRarity = Exclude<QuestRarity, "COMMON">;

const UPGRADE_RARITIES = QUEST_RARITIES.filter((r): r is UpgradeRarity => r !== "COMMON");
const VERSIONS: readonly Intensity[] = ["LIGHT", "MODERATE", "HEAVY"];

const rankOf = (rarity: QuestRarity) => QUEST_RARITIES.indexOf(rarity);

// ---------------------------------------------------------------------------
// The roll and the slot's cap
// ---------------------------------------------------------------------------

/**
 * The one roll right after a pick, or null for no upgrade. A modified quest gets no roll. The
 * roll still has to go through standardUpgrade or eliteUpgrade, which can lower it.
 */
export function rollUpgrade(params: { level: number; modified: boolean; rng: Rng }): UpgradeRarity | null {
  if (params.modified) return null;
  const odds = UPGRADE_ODDS.filter((step) => params.level >= step.fromLevel).at(-1);
  if (!odds) return null;
  let roll = params.rng() * 100;
  for (const rarity of UPGRADE_RARITIES) {
    if (roll < odds[rarity]) return rarity;
    roll -= odds[rarity];
  }
  return null;
}

/**
 * The highest rarity a slot can roll, or null for no cap. A dropped or swapped quest caps its
 * slot at its own rarity until a quest there is completed. Pass every quest that ended in the
 * slot. One that ran out of time neither sets a cap nor lifts one, and one a log edit undid is
 * no longer completed, so the cap from before it is back.
 */
export function slotRarityCap(
  endedInSlot: readonly {
    status: "COMPLETED" | "DROPPED" | "SWAPPED" | "EXPIRED";
    endedAt: Date;
    rarity: QuestRarity;
  }[],
): QuestRarity | null {
  const completedAt = endedInSlot.filter((q) => q.status === "COMPLETED").map((q) => q.endedAt.getTime());
  const lastCompleted = Math.max(-Infinity, ...completedAt);
  return endedInSlot
    .filter((q) => (q.status === "DROPPED" || q.status === "SWAPPED") && q.endedAt.getTime() > lastCompleted)
    .reduce<QuestRarity | null>((cap, q) => (cap === null || rankOf(q.rarity) < rankOf(cap) ? q.rarity : cap), null);
}

// ---------------------------------------------------------------------------
// What an upgrade asks for
// ---------------------------------------------------------------------------

/** What decides how high an upgrade can go. Checked for the offer, and again when it's accepted. */
type UpgradeLimits = {
  /** What was rolled, or what was offered when the player accepts. */
  rarity: UpgradeRarity;
  /** From slotRarityCap. */
  cap: QuestRarity | null;
  exerciseLimitation: ExerciseLimitation | null;
};

/**
 * The highest rarity, from the one rolled down, that the cap allows and that needs no sealed
 * version. Null when there's none, so there's nothing to offer.
 */
function highestAllowed<T>(
  { rarity, cap, exerciseLimitation }: UpgradeLimits,
  build: (rarity: UpgradeRarity) => { upgrade: T; activities: readonly QuestActivity[] },
): (T & { rarity: UpgradeRarity }) | null {
  const top = Math.min(rankOf(rarity), cap === null ? Infinity : rankOf(cap));
  for (const candidate of UPGRADE_RARITIES.filter((r) => rankOf(r) <= top).reverse()) {
    const { upgrade, activities } = build(candidate);
    if (!activities.some((a) => isSealed(a, exerciseLimitation))) return { ...upgrade, rarity: candidate };
  }
  return null;
}

/** An activity's version at an intensity, from the catalog. */
function versionAt<A extends QuestActivity>(catalog: readonly A[], activityGroup: string, intensity: Intensity): A {
  const version = catalog.find((a) => a.active && a.activityGroup === activityGroup && a.intensity === intensity);
  if (!version) throw new Error(`No active ${intensity} version of ${activityGroup}`);
  return version;
}

/** One version heavier. Heavy stays Heavy. */
function heavier(intensity: Intensity): Intensity {
  return VERSIONS[Math.min(INTENSITY_RANK[intensity] + 1, VERSIONS.length - 1)];
}

/**
 * What a Standard quest asks for with the best upgrade it can be offered, or null for none:
 * Uncommon is the Moderate version, Rare the Heavy one, and Epic the Heavy one with twice the
 * target. A card that's already as heavy keeps its version and target, so an upgrade never makes
 * a quest lighter.
 */
export function standardUpgrade(
  params: UpgradeLimits & {
    quest: { activity: QuestActivity; targetAmount: number };
    catalog: readonly QuestActivity[];
  },
): { rarity: UpgradeRarity; activity: QuestActivity; targetAmount: number } | null {
  const { quest, catalog } = params;
  return highestAllowed(params, (rarity) => {
    const { version, targetMultiplier } = RARITY_RULES[rarity].standard;
    const asHeavy = INTENSITY_RANK[quest.activity.intensity] >= INTENSITY_RANK[version];
    const activity = asHeavy ? quest.activity : versionAt(catalog, quest.activity.activityGroup, version);
    const targetAmount = (asHeavy ? quest.targetAmount : activity.defaultAmount) * targetMultiplier;
    return { upgrade: { activity, targetAmount }, activities: [activity] };
  });
}

/**
 * Picks the activities an Elite upgrade adds, at random from the list the catalog gives the
 * quest's activity. Ones the player can already be dealt come first, and ones that wait to be
 * chosen only fill in. Save them in this order with the offer: eliteUpgrade takes as many as the
 * rarity adds, so an offer that steps down when it's accepted keeps the ones it showed.
 */
export function pickRelatedActivities(params: {
  activity: EliteActivity;
  rarity: UpgradeRarity;
  catalog: readonly QuestActivity[];
  /** Activities the player has chosen (chosenGroups). */
  chosen: ReadonlySet<string>;
  rng: Rng;
}): string[] {
  const { activity, rarity, catalog, chosen, rng } = params;
  const listed = activity.relatedActivities.map((group) => versionAt(catalog, group, "LIGHT"));
  const known = listed.filter((a) => canBeDealt(a, chosen));
  const waiting = listed.filter((a) => !canBeDealt(a, chosen));
  const picked: string[] = [];
  while (picked.length < RARITY_RULES[rarity].elite.relatedActivities) {
    const from = known.length > 0 ? known : waiting;
    if (from.length === 0) break;
    picked.push(from.splice(Math.floor(rng() * from.length), 1)[0].activityGroup);
  }
  return picked;
}

/**
 * What an Elite quest asks for with the best upgrade it can be offered, its own activity first,
 * or null for none: Uncommon adds 1 related activity and Rare adds 2, each one session of its
 * Light version. Epic adds 2 and makes everything one version heavier, the quest's own activity
 * included: 3 gym sessions of 30 minutes become 3 of 45.
 */
export function eliteUpgrade(
  params: UpgradeLimits & {
    activity: EliteActivity;
    /** From pickRelatedActivities. */
    related: readonly string[];
    catalog: readonly QuestActivity[];
  },
): { rarity: UpgradeRarity; objectives: EliteObjective[] } | null {
  const { catalog } = params;
  const base = eliteObjective(params.activity);
  return highestAllowed(params, (rarity) => {
    const rules = RARITY_RULES[rarity].elite;
    const related = params.related
      .slice(0, rules.relatedActivities)
      .map((group): EliteObjective => {
        const activity = versionAt(catalog, group, "LIGHT");
        return { activity, amount: activity.defaultAmount, target: { kind: "SESSIONS", sessions: 1 } };
      });
    const objectives = [base, ...related].map((objective): EliteObjective => {
      const { activityGroup, intensity } = objective.activity;
      if (!rules.heavier || heavier(intensity) === intensity) return objective;
      const activity = versionAt(catalog, activityGroup, heavier(intensity));
      return { ...objective, activity, amount: activity.defaultAmount };
    });
    return { upgrade: { objectives }, activities: objectives.map((o) => o.activity) };
  });
}
