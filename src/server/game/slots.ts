// Slot counts and unlocks from character level (docs/LEVEL_UNLOCKS.md).

import { avatarLook } from "./avatars";
import { CARDS_PER_OFFER, CODEX_ENTRIES, DAILY_FOCUS, EFFECT_RULES, LEVEL_TIERS, RECAP_RULES, SKILL_UPKEEP, SLOTS, STANDARD_QUESTS, TITLE_RULES, UPGRADE_ODDS, type CodexEntry } from "./config";

/** 1 at Level 1, one more every 3 levels (11 at Level 30). */
export function standardQuestSlots(level: number): number {
  return SLOTS.standardQuestBase + Math.floor(level / SLOTS.standardQuestEveryLevels);
}

/** None at first, 1 from Level 5 and 2 from Level 20. */
export function eliteQuestSlots(level: number): number {
  return SLOTS.eliteQuestFromLevels.filter((from) => level >= from).length;
}

/** Cards a new offer deals, Standard or Elite: 3, and 4 from Level 11. */
export function cardsPerOffer(level: number): number {
  return Math.max(...CARDS_PER_OFFER.filter((step) => level >= step.fromLevel).map((step) => step.cards));
}

/** 5 at Level 1, one more every 4 levels, at most 12. */
export function skillSlots(level: number): number {
  return Math.min(SLOTS.skillMax, SLOTS.skillBase + Math.floor(level / SLOTS.skillEveryLevels));
}

/** Whether a character can modify quest cards and create quests from an attribute or a skill. */
export function canModifyQuests(level: number): boolean {
  return level >= STANDARD_QUESTS.modifyFromLevel;
}

/** Whether a character can earn buffs and debuffs. */
export function hasStatusEffects(level: number): boolean {
  return level >= EFFECT_RULES.fromLevel;
}

/** Whether a character can choose a day's focus. */
export function hasDailyFocus(level: number): boolean {
  return level >= DAILY_FOCUS.fromLevel;
}

/** Whether a character's skills and attributes can fade. */
export function hasSkillUpkeep(level: number): boolean {
  return level >= SKILL_UPKEEP.fromLevel;
}

/** The Codex entries open at a level. */
export function openCodexEntries(level: number): CodexEntry[] {
  return CODEX_ENTRIES.filter((entry) => level >= entry.level);
}

export type LevelUnlocks = {
  questSlots: number;
  eliteSlots: number;
  skillSlots: number;
  /** How many cards every new offer deals from now on, or null when that doesn't change. */
  offerCards: number | null;
  /** Modifying cards, and creating quests from an attribute or a skill. */
  modifyQuests: boolean;
  /** Buffs and debuffs. */
  statusEffects: boolean;
  /** Choosing a few quests as the day's focus. */
  dailyFocus: boolean;
  /** Skills and attributes fade when they go unused. */
  skillUpkeep: boolean;
  /** Quest upgrades: offered from now on (Level 10), offered more often (20 and 30), or null. */
  questUpgrades: "NEW" | "BETTER" | null;
  /** The identity title: the first one (Level 10), a higher tier (20), the last tier (30), or null. */
  title: "FIRST" | "HIGHER" | "FINAL" | null;
  /** A new look for the avatar (Levels 10, 20 and 30). */
  avatarLook: boolean;
  /** A recap of the journey so far (Levels 10 and 20). */
  recap: boolean;
  /** The Codex entries that open, or null. The first one opens the Codex itself. */
  codex: CodexEntry[] | null;
};

/** How many of `levels` a level has reached. */
const reached = (levels: readonly number[], level: number) => levels.filter((from) => level >= from).length;

function titleUnlock(fromLevel: number, toLevel: number): LevelUnlocks["title"] {
  const { tierLevels } = TITLE_RULES;
  const tiers = reached(tierLevels, toLevel);
  if (tiers <= reached(tierLevels, fromLevel)) return null;
  if (reached(tierLevels, fromLevel) === 0) return "FIRST";
  return tiers === tierLevels.length ? "FINAL" : "HIGHER";
}

/** How far along UPGRADE_ODDS a level is. The first step has no upgrades. */
const upgradeStep = (level: number) => UPGRADE_ODDS.filter((step) => level >= step.fromLevel).length - 1;

/** What going from one level to a higher one unlocks (shown on the level-up moment). */
export function levelUnlocks(fromLevel: number, toLevel: number): LevelUnlocks {
  const offerCards = cardsPerOffer(toLevel);
  const codex = openCodexEntries(toLevel).filter((entry) => entry.level > fromLevel);
  return {
    modifyQuests: !canModifyQuests(fromLevel) && canModifyQuests(toLevel),
    statusEffects: !hasStatusEffects(fromLevel) && hasStatusEffects(toLevel),
    dailyFocus: !hasDailyFocus(fromLevel) && hasDailyFocus(toLevel),
    skillUpkeep: !hasSkillUpkeep(fromLevel) && hasSkillUpkeep(toLevel),
    questSlots: Math.max(0, standardQuestSlots(toLevel) - standardQuestSlots(fromLevel)),
    eliteSlots: Math.max(0, eliteQuestSlots(toLevel) - eliteQuestSlots(fromLevel)),
    skillSlots: Math.max(0, skillSlots(toLevel) - skillSlots(fromLevel)),
    offerCards: offerCards > cardsPerOffer(fromLevel) ? offerCards : null,
    questUpgrades: upgradeStep(toLevel) <= upgradeStep(fromLevel) ? null : upgradeStep(fromLevel) === 0 ? "NEW" : "BETTER",
    title: titleUnlock(fromLevel, toLevel),
    avatarLook: avatarLook(toLevel) !== avatarLook(fromLevel),
    codex: codex.length > 0 ? codex : null,
    recap: reached(RECAP_RULES.levels, toLevel) > reached(RECAP_RULES.levels, fromLevel),
  };
}

/** What the character is called from a major level on, when it was just reached. Null otherwise. */
export function tierReached(fromLevel: number, toLevel: number): string | null {
  return LEVEL_TIERS.findLast(({ level }) => fromLevel < level && level <= toLevel)?.name ?? null;
}

/**
 * The next level that unlocks something, or null past the last one. The character sheet
 * shows it so there's always something to look forward to (docs/LEVEL_UNLOCKS.md, Unlock
 * Rules). It names only the unlocks that are built.
 */
export function nextLevelUnlock(level: number, maxLevel: number): ({ level: number } & LevelUnlocks) | null {
  for (let next = level + 1; next <= maxLevel; next++) {
    const unlocks = levelUnlocks(next - 1, next);
    if (Object.values(unlocks).some(Boolean)) return { level: next, ...unlocks };
  }
  return null;
}
