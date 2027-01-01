// The guild hall (docs/IMPLEMENTATION_SPEC.md, R13.6; docs/ATTRIBUTES.md, How Attributes Are Shown;
// docs/ACHIEVEMENT_SYSTEM.md, Display). Pure rules. The hall only shows what's saved: it earns nothing.

import type { AttributeStep, OrbAttribute, Trophy } from "@/lib/guildHall";
import { BUILT_ATTRIBUTES, GUILD_HALL, type AchievementCategory, type AchievementKind } from "./config";
import { calendarDateIn, shiftGameDate, type GameDate } from "./gameDay";

const CATEGORY_TROPHIES: Record<AchievementCategory, Trophy> = {
  FITNESS: "fitness",
  HEALTH: "health",
  CAREER: "career",
  EDUCATION: "education",
  HOBBIES: "hobbies",
};

/** The trophy an achievement stands as: one for its kind, or for its life category. */
export function trophyOf({ kind, category }: { kind: AchievementKind; category: AchievementCategory | null }): Trophy {
  if (category) return CATEGORY_TROPHIES[category];
  switch (kind) {
    case "CHARACTER_LEVEL":
      return "level";
    case "STREAK":
    case "STREAK_COMEBACK":
      return "streak";
    case "BOTH_QUEST_PATHS":
      return "two-roads";
    default:
      return "quest";
  }
}

/** The first of the days the orbs count. `through` is the last: today, or the day being ended. */
export const orbsCountFrom = (through: GameDate): GameDate => shiftGameDate(through, 1 - GUILD_HALL.orbDays);

/** An orb's step, from resting glass (1) to a full blaze (7), for the days its attribute was trained. */
export function orbStep(daysTrained: number): AttributeStep {
  return GUILD_HALL.orbStepsFrom.filter((days) => daysTrained >= days).length as AttributeStep;
}

export type Orb = { attribute: OrbAttribute; days: number; step: AttributeStep };

/**
 * One orb for each attribute, and whether all of them are bright enough for the hearth to burn
 * white-gold. `trained` is the saved credit of each attribute's days. A day counts once it earned any
 * points, however many logs it had.
 */
export function hallOrbs(
  trained: readonly { attribute: string; gameDate: GameDate; points: number }[],
  through: GameDate,
): { orbs: Orb[]; balanced: boolean } {
  const from = orbsCountFrom(through);
  const orbs = BUILT_ATTRIBUTES.map((attribute) => {
    const counted = trained.filter((t) => t.attribute === attribute && t.points > 0 && t.gameDate >= from && t.gameDate <= through);
    const days = new Set(counted.map((t) => t.gameDate)).size;
    return { attribute, days, step: orbStep(days) };
  });
  return { orbs, balanced: orbs.every((orb) => orb.step >= GUILD_HALL.balancedFromStep) };
}

/**
 * Whether an achievement was earned on the day the hall is shown for, by the player's calendar. That day
 * can have ended at midnight, and after a move west the calendar can be a day behind it.
 */
export function earnedToday(unlockedAt: Date, day: { through: GameDate; now: Date; timeZone: string }): boolean {
  const date = calendarDateIn(day.now, day.timeZone);
  return calendarDateIn(unlockedAt, day.timeZone) >= (date < day.through ? date : day.through);
}
