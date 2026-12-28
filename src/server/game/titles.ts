// The identity title, for what the player does most (docs/LEVEL_UNLOCKS.md, Identity Titles;
// R10.2 of docs/IMPLEMENTATION_SPEC.md).

import { TITLES, TITLE_RULES } from "./config";
import { shiftGameDate, type GameDate } from "./gameDay";

/** The level a character's title tier comes from: 10, 20 or 30, or null below Level 10. */
export function titleTierLevel(level: number): number | null {
  return TITLE_RULES.tierLevels.findLast((from) => level >= from) ?? null;
}

/** The title a specialization gives at a tier, or null when there's none. */
export function titleName(specialization: string | null, tierLevel: number | null): string | null {
  if (specialization === null) return null;
  const tier = TITLE_RULES.tierLevels.findIndex((from) => from === tierLevel);
  return TITLES[specialization]?.[tier] ?? null;
}

/** Whether to check the title now: once a game day, and when the level brings a new tier. */
export function isTitleCheckDue(params: {
  level: number;
  today: GameDate;
  checkedOn: GameDate | null;
  /** The tier at the last check. */
  checkedTier: number | null;
}): boolean {
  const tier = titleTierLevel(params.level);
  return tier !== null && (params.checkedOn !== params.today || params.checkedTier !== tier);
}

/** The first game date whose logs count toward the title. */
export function titleLogsFrom(today: GameDate): GameDate {
  return shiftGameDate(today, -TITLE_RULES.fromDays);
}

/** Mastery XP a specialization earned from logs, for a skill in a slot. Several entries add up. */
export type SpecializationXp = { specialization: string; masteryXp: number; lastLoggedAt: Date };

/** The specializations with the most mastery XP: one, several on a tie, or none. */
function topSpecializations(earned: readonly SpecializationXp[]): { specialization: string; last: number }[] {
  const sums = new Map<string, { xp: number; last: number }>();
  for (const { specialization, masteryXp, lastLoggedAt } of earned) {
    if (!(specialization in TITLES)) continue;
    const sum = sums.get(specialization) ?? { xp: 0, last: 0 };
    sums.set(specialization, { xp: sum.xp + masteryXp, last: Math.max(sum.last, lastLoggedAt.getTime()) });
  }
  const most = Math.max(0, ...[...sums.values()].map((s) => s.xp));
  return [...sums].filter(([, { xp }]) => xp > 0 && xp === most).map(([specialization, { last }]) => ({ specialization, last }));
}

/**
 * The specialization a title follows. On a tie, or with nothing logged lately, the player keeps
 * the one they have. Without one yet, a tie goes to the one logged last, and with nothing logged
 * lately every log counts.
 */
export function titleSpecialization(params: {
  current: string | null;
  recent: readonly SpecializationXp[];
  /** Every log, read only while there's no title yet. */
  allTime: readonly SpecializationXp[];
}): string | null {
  const { current, recent, allTime } = params;
  const top = topSpecializations(recent);
  if (current !== null) return top.length === 1 ? top[0].specialization : current;
  const first = top.length > 0 ? top : topSpecializations(allTime);
  return first.sort((a, b) => b.last - a.last || (a.specialization < b.specialization ? -1 : 1))[0]?.specialization ?? null;
}

/** What a new title is to the player: their first, the next tier of the same one, or another. */
export function titleChange(
  before: { specialization: string | null; title: string | null },
  after: { specialization: string | null; title: string | null },
): "FIRST" | "HIGHER" | "NEW" | null {
  if (after.title === null || after.title === before.title) return null;
  if (before.title === null) return "FIRST";
  return after.specialization === before.specialization ? "HIGHER" : "NEW";
}
