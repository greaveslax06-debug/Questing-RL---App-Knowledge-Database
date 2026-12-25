import { CHARACTER_LEVELS, SKILL_LEVELS, type AchievementDefinition } from "../game/config";

// Checks the achievement catalog (ACHIEVEMENTS in config.ts) before the seed writes it,
// the same way the CSV parsers check the activity and mentor line exports.

const CATEGORY_KINDS: ReadonlySet<string> = new Set(["CATEGORY_FIRST_QUEST", "CATEGORY_MASTERY"]);

/** Throws one error listing every problem in the catalog. */
export function validateAchievements(achievements: readonly AchievementDefinition[]): void {
  const errors: string[] = [];
  const codes = new Set<string>();
  const sortOrders = new Set<number>();

  for (const a of achievements) {
    const label = `achievement ${a.code || "(no code)"}`;
    if (!/^[A-Z0-9]+(_[A-Z0-9]+)*$/.test(a.code)) errors.push(`${label}: code must be UPPER_SNAKE_CASE`);
    if (codes.has(a.code)) errors.push(`${label}: duplicate code`);
    codes.add(a.code);
    if (sortOrders.has(a.sortOrder)) errors.push(`${label}: duplicate sortOrder ${a.sortOrder}`);
    sortOrders.add(a.sortOrder);
    if (!a.title.trim() || !a.description.trim()) errors.push(`${label}: title and description are required`);
    if (!Number.isInteger(a.xpReward) || a.xpReward < 0) errors.push(`${label}: xpReward must be a whole number, 0 or more`);
    if (!Number.isInteger(a.target) || a.target < 1) errors.push(`${label}: target must be a whole number, 1 or more`);

    const needsCategory = CATEGORY_KINDS.has(a.kind);
    if (needsCategory && !a.category) errors.push(`${label}: ${a.kind} needs a category`);
    if (!needsCategory && a.category) errors.push(`${label}: ${a.kind} takes no category`);

    if (a.kind === "CHARACTER_LEVEL") {
      if (a.target > CHARACTER_LEVELS.maxLevel) errors.push(`${label}: target is above the level cap`);
      if (a.xpReward !== 0) errors.push(`${label}: level achievements give no XP`);
    }
    if (a.kind === "CATEGORY_MASTERY" && a.target > SKILL_LEVELS.maxLevel) {
      errors.push(`${label}: target is above the mastery cap`);
    }
    if (a.kind === "CATEGORY_FIRST_QUEST" && a.target !== 1) errors.push(`${label}: target must be 1`);
    if (a.kind === "BOTH_QUEST_PATHS" && a.target !== 2) errors.push(`${label}: target must be 2`);
  }

  if (errors.length > 0) {
    throw new Error(`Achievement catalog has ${errors.length} problem(s):\n${errors.join("\n")}`);
  }
}
