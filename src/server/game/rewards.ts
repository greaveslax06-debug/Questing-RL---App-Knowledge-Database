// What a change to a game day's logs does to XP and levels (docs/ACTIVITY_CATALOG.md:
// What a Logged Activity Gives, Log corrections; docs/XP_TABLES.md).
//
// Every log action (new log, amount change, delete) recalculates the whole game day
// from scratch, compares the result with what was stored, and applies the difference.
// That keeps the daily limits right after any correction: deleting the first walk of
// the day lets the third walk into the rewarded two.

import type { GameEvent } from "@/lib/types";
import { LOGGING } from "./config";
import { characterProgress, skillProgress } from "./levels";
import { dayLogRewards, type DayLog, type LogReward } from "./logging";
import { slotsUnlocked } from "./slots";

export type StoredDayLog = DayLog & {
  skillId: string;
  deleted: boolean;
  /** What the log was given last time the day was worked out. */
  stored: LogReward;
};

const NO_REWARD: LogReward = { rewarded: false, characterXpAwarded: 0, skillXpAwarded: 0 };

export type DayRecalculation = {
  /** Logs whose reward changed, with their new reward. */
  updates: { id: string; reward: LogReward }[];
  characterXpDelta: number;
  /** Skill XP change per skill id (only skills that changed). */
  skillXpDelta: Map<string, number>;
};

/** Recalculates a game day's logs, given in the order they were made. Deleted logs earn nothing. */
export function recalculateDay(logsInOrder: readonly StoredDayLog[]): DayRecalculation {
  const live = logsInOrder.filter((l) => !l.deleted);
  const computed = dayLogRewards(live);

  const updates: DayRecalculation["updates"] = [];
  let characterXpDelta = 0;
  const skillXpDelta = new Map<string, number>();

  for (const log of logsInOrder) {
    const next = log.deleted ? NO_REWARD : (computed.get(log.id) ?? NO_REWARD);
    const prev = log.stored;
    if (
      next.rewarded === prev.rewarded &&
      next.characterXpAwarded === prev.characterXpAwarded &&
      next.skillXpAwarded === prev.skillXpAwarded
    ) {
      continue;
    }
    updates.push({ id: log.id, reward: next });
    characterXpDelta += next.characterXpAwarded - prev.characterXpAwarded;
    const skillChange = next.skillXpAwarded - prev.skillXpAwarded;
    if (skillChange !== 0) {
      skillXpDelta.set(log.skillId, (skillXpDelta.get(log.skillId) ?? 0) + skillChange);
    }
  }
  for (const [skillId, delta] of skillXpDelta) {
    if (delta === 0) skillXpDelta.delete(skillId);
  }
  return { updates, characterXpDelta, skillXpDelta };
}

export type SkillChange = {
  skillId: string;
  skillName: string;
  xpBefore: number;
  xpAfter: number;
  /** Level 1 reached (first log while in a slot) before and after. */
  unlockedBefore: boolean;
  unlockedAfter: boolean;
};

export type LevelLoss = {
  character: { from: number; to: number } | null;
  skills: { skillId: string; skillName: string; from: number; to: number }[];
};

/**
 * The moments to show for an XP change (XP gained, level up, new skill, skill level up),
 * and any levels lost, which the player is warned about before a correction is saved.
 */
export function progressEvents(params: {
  characterXpBefore: number;
  characterXpAfter: number;
  skills: readonly SkillChange[];
}): { events: GameEvent[]; levelLoss: LevelLoss | null } {
  const events: GameEvent[] = [];
  const loss: LevelLoss = { character: null, skills: [] };

  const gained = params.characterXpAfter - params.characterXpBefore;
  if (gained > 0) events.push({ type: "XP_GAINED", amount: gained });

  const from = characterProgress(params.characterXpBefore).level;
  const to = characterProgress(params.characterXpAfter).level;
  if (to > from) events.push({ type: "LEVEL_UP", from, to, unlocks: slotsUnlocked(from, to) });
  if (to < from) loss.character = { from, to };

  for (const s of params.skills) {
    const before = skillProgress(s.xpBefore, s.unlockedBefore).level;
    const after = skillProgress(s.xpAfter, s.unlockedAfter).level;
    if (!s.unlockedBefore && s.unlockedAfter) {
      events.push({ type: "NEW_SKILL", skillId: s.skillId, skillName: s.skillName });
    }
    // Reaching Level 1 is the "New skill" moment; level-ups are counted from there.
    const levelUpFrom = Math.max(before, 1);
    if (s.unlockedAfter && after > levelUpFrom) {
      events.push({ type: "SKILL_LEVEL_UP", skillId: s.skillId, skillName: s.skillName, from: levelUpFrom, to: after });
    }
    if (after < before) loss.skills.push({ skillId: s.skillId, skillName: s.skillName, from: before, to: after });
  }

  const lost = loss.character !== null || loss.skills.length > 0;
  return { events, levelLoss: lost ? loss : null };
}

/**
 * Quick picks for the log screen: the player's most-logged activities (ties: most
 * recent first), then the catalog's default quick picks to fill the row.
 */
export function quickPicks(
  history: readonly { code: string; loggedAt: Date }[],
  defaults: readonly string[],
  count: number = LOGGING.quickPickCount,
): string[] {
  const stats = new Map<string, { uses: number; last: number }>();
  for (const h of history) {
    const s = stats.get(h.code) ?? { uses: 0, last: 0 };
    s.uses += 1;
    s.last = Math.max(s.last, h.loggedAt.getTime());
    stats.set(h.code, s);
  }
  const used = [...stats.entries()]
    .sort(([, a], [, b]) => b.uses - a.uses || b.last - a.last)
    .map(([code]) => code);
  const picks = used.slice(0, count);
  for (const code of defaults) {
    if (picks.length >= count) break;
    if (!picks.includes(code)) picks.push(code);
  }
  return picks;
}
