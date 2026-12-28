// What a change to a game day's logs does to XP and levels (docs/ACTIVITY_CATALOG.md:
// What a Logged Activity Gives, Log corrections; docs/XP_TABLES.md).
//
// A log's XP sticks (decided 12/14/2026). A new log works out only its own XP, after the
// logs the day already has. A correction (amount change, delete) works out the corrected
// log and the day's later ones again, and applies the difference: deleting the first walk
// of the day lets the third walk into the rewarded two. Earlier logs always keep theirs.
//
// Buffs go by when things were done instead (docs/BUFFS_DEBUFFS.md, Edited logs). A log added
// with an earlier time, or a changed time, can change the buffs of logs already paid. Their XP
// then follows the buffs, and nothing else about them changes.

import type { GameEvent } from "@/lib/types";
import { LOGGING } from "./config";
import { characterProgress, skillProgress } from "./levels";
import { reducedXp } from "./attributes";
import { dayLogRewards, type DayLog, type LogReward } from "./logging";
import { avatarLook } from "./avatars";
import { levelUnlocks, tierReached } from "./slots";

export type StoredDayLog = DayLog & {
  skillId: string;
  /** The skill `stored` was paid to, when an edit has just changed the log's activity to another skill's. */
  paidSkillId?: string;
  deleted: boolean;
  /** What the log has been given so far. */
  stored: LogReward;
  /** What diminishing returns left when it was paid. Null or left out for one paid before that was kept. */
  paidMultiplier?: number | null;
  /**
   * What buffs and debuffs multiplied it by when it was paid, given only when the change alters
   * them. A log that isn't paid again then has its XP follow `characterEffect` and
   * `masteryEffect`.
   */
  paidEffects?: LogEffects;
};

/** What buffs and debuffs multiply a log's character and mastery XP by. */
export type LogEffects = { character: number; mastery: number };

/** The effects a new log leaves another one with: adding a log never lowers another's XP. */
export function raisedEffects(paid: LogEffects, now: LogEffects): LogEffects {
  return { character: Math.max(paid.character, now.character), mastery: Math.max(paid.mastery, now.mastery) };
}

const NO_REWARD: LogReward = { rewarded: false, characterXpAwarded: 0, skillXpAwarded: 0 };

/**
 * What happened to a game day's logs: some were just made, or one was corrected. EFFECTS_ONLY
 * pays no log again: a changed time, or a change to the day before, only alters buffs.
 */
export type DayChange = { newLogIds: readonly string[] } | { correctedLogId: string } | "EFFECTS_ONLY";

/**
 * A day's logs, given in the order they were made, in the order their XP counts: new logs
 * come after every log already saved. That's the same order, except when two requests at
 * once save the later-made log first; the log saved second then takes what's left.
 */
export function payOrder<T extends { id: string }>(logsInOrder: readonly T[], change: DayChange): T[] {
  if (change === "EFFECTS_ONLY" || "correctedLogId" in change) return [...logsInOrder];
  const isNew = (log: T) => change.newLogIds.includes(log.id);
  return [...logsInOrder.filter((l) => !isNew(l)), ...logsInOrder.filter(isNew)];
}

/**
 * A day's logs in the order their XP counts, split into those that keep theirs and those worked
 * out now: the new logs, or the corrected log and every one after it.
 */
export function logsToPay<T extends { id: string }>(logsInOrder: readonly T[], change: DayChange): { kept: T[]; toPay: T[] } {
  const ordered = payOrder(logsInOrder, change);
  if (change === "EFFECTS_ONLY") return { kept: ordered, toPay: [] };
  const firstToPay =
    "correctedLogId" in change
      ? ordered.findIndex((l) => l.id === change.correctedLogId)
      : ordered.length - change.newLogIds.length;
  if (firstToPay < 0) throw new Error("The changed log isn't one of the day's logs");
  return { kept: ordered.slice(0, firstToPay), toPay: ordered.slice(firstToPay) };
}

export type DayRecalculation = {
  /** Logs whose reward changed, with their new reward. */
  updates: { id: string; reward: LogReward }[];
  characterXpDelta: number;
  /** Skill XP change per skill id (only skills that changed). */
  skillXpDelta: Map<string, number>;
};

/**
 * Works out the XP a change to a game day's logs calls for: the new logs, or the corrected
 * log and the ones made after it. The rest keep theirs, unless the change alters their buffs.
 * Takes all of the day's logs, in the order they were made. Deleted logs earn nothing.
 *
 * XP that buffs add to a kept log fits in what the day's cap has left once everything else is
 * paid, so it never takes any from another log. XP they take away frees room, which goes to a
 * kept log the cap had cut short.
 */
export function recalculateDay(logsInOrder: readonly StoredDayLog[], change: DayChange): DayRecalculation {
  const { kept, toPay } = logsToPay(logsInOrder, change);
  const keptRewards = new Map(kept.map((l) => [l.id, followEffects(l)]));
  const computed = dayLogRewards(
    toPay.filter((l) => !l.deleted),
    kept.map((l) => ({ activityGroup: l.activityGroup, ...keptRewards.get(l.id)! })),
  );
  const paidToday = [...keptRewards.values(), ...computed.values()].reduce((sum, r) => sum + r.characterXpAwarded, 0);
  let capLeft = Math.max(0, LOGGING.dailyCharacterXpCap - paidToday);
  for (const log of kept) {
    const reward = keptRewards.get(log.id)!;
    // Nothing says what the cap cut from a log paid before its multiplier was kept.
    if (log.deleted || !reward.rewarded || (!log.paidEffects && log.paidMultiplier == null)) continue;
    const more = Math.min(capLeft, keptXp(log, log.characterXp, log.characterEffect) - reward.characterXpAwarded);
    if (more <= 0) continue;
    reward.characterXpAwarded += more;
    capLeft -= more;
  }

  const updates: DayRecalculation["updates"] = [];
  let characterXpDelta = 0;
  const skillXpDelta = new Map<string, number>();

  const addSkillXp = (skillId: string, xp: number) => {
    if (xp !== 0) skillXpDelta.set(skillId, (skillXpDelta.get(skillId) ?? 0) + xp);
  };

  for (const log of [...kept, ...toPay]) {
    const next = keptRewards.get(log.id) ?? (log.deleted ? NO_REWARD : (computed.get(log.id) ?? NO_REWARD));
    const prev = log.stored;
    const paidSkillId = log.paidSkillId ?? log.skillId;
    addSkillXp(paidSkillId, -prev.skillXpAwarded);
    addSkillXp(log.skillId, next.skillXpAwarded);
    if (
      next.rewarded === prev.rewarded &&
      next.characterXpAwarded === prev.characterXpAwarded &&
      next.skillXpAwarded === prev.skillXpAwarded
    ) {
      continue;
    }
    updates.push({ id: log.id, reward: next });
    characterXpDelta += next.characterXpAwarded - prev.characterXpAwarded;
  }
  for (const [skillId, delta] of skillXpDelta) {
    if (delta === 0) skillXpDelta.delete(skillId);
  }
  return { updates, characterXpDelta, skillXpDelta };
}

/** What a kept log's XP comes to with an effect: diminishing returns stay as they were when it was paid. */
const keptXp = (log: StoredDayLog, xp: number, effect = 1) => reducedXp(xp, (log.paidMultiplier ?? log.multiplier) * effect);

/**
 * A kept log's reward once its buffs have changed, apart from the character XP they add, which
 * has to fit in the day's cap first. It only ever moves the way its buffs did.
 */
function followEffects(log: StoredDayLog): LogReward {
  const { stored, paidEffects, characterEffect = 1, masteryEffect = 1 } = log;
  if (!paidEffects || log.deleted || !stored.rewarded) return { ...stored };
  const mastery = keptXp(log, log.skillXp, masteryEffect);
  return {
    rewarded: true,
    characterXpAwarded:
      characterEffect < paidEffects.character
        ? Math.min(stored.characterXpAwarded, keptXp(log, log.characterXp, characterEffect))
        : stored.characterXpAwarded,
    skillXpAwarded:
      masteryEffect === paidEffects.mastery
        ? stored.skillXpAwarded
        : masteryEffect < paidEffects.mastery
          ? Math.min(stored.skillXpAwarded, mastery)
          : Math.max(stored.skillXpAwarded, mastery),
  };
}

/**
 * The mastery XP owed to past logs made while their skill wasn't in a slot, before every log
 * earned it (Q7). `multiplier` is what diminishing returns leave on the log's own day. The
 * day's limit of 2 rewarded logs was already applied when it was logged, so a log past it
 * still gets nothing, and one already paid is never paid again.
 */
export function unpaidMastery(
  logs: readonly {
    id: string;
    skillId: string;
    skillXp: number;
    skillSlotted: boolean;
    rewarded: boolean;
    skillXpAwarded: number;
    multiplier: number;
  }[],
): { updates: { id: string; skillXpAwarded: number }[]; xpBySkill: Map<string, number> } {
  const updates: { id: string; skillXpAwarded: number }[] = [];
  const xpBySkill = new Map<string, number>();
  for (const log of logs) {
    if (log.skillSlotted || !log.rewarded || log.skillXpAwarded > 0) continue;
    const skillXpAwarded = reducedXp(log.skillXp, log.multiplier);
    if (skillXpAwarded === 0) continue;
    updates.push({ id: log.id, skillXpAwarded });
    xpBySkill.set(log.skillId, (xpBySkill.get(log.skillId) ?? 0) + skillXpAwarded);
  }
  return { updates, xpBySkill };
}

export type SkillChange = {
  skillId: string;
  skillName: string;
  xpBefore: number;
  xpAfter: number;
  /** Its best before, when it has faded below it. */
  bestBefore?: number;
  /** Level 1 reached (its first log) before and after. */
  unlockedBefore: boolean;
  unlockedAfter: boolean;
};

/** How a skill's mastery went up: its first log, a new best, or back to one it had before it faded. */
export type MasteryRise = { kind: "NEW" | "UP" | "RESTORED"; from: number; to: number };

/** Null when the mastery didn't go up. */
export function masteryRise(s: Pick<SkillChange, "xpBefore" | "xpAfter" | "bestBefore" | "unlockedBefore">): MasteryRise | null {
  const to = skillProgress(s.xpAfter, true).level;
  // Reaching Level 1 is the "New skill" moment; level-ups are counted from there.
  const from = Math.max(skillProgress(s.xpBefore, s.unlockedBefore).level, 1);
  // Only a new best is a level-up. One that had faded is back to a level it had before.
  const best = Math.max(from, skillProgress(s.bestBefore ?? s.xpBefore, s.unlockedBefore).level);
  if (to > best) return { kind: "UP", from: best, to };
  if (to > from) return { kind: "RESTORED", from, to };
  return s.unlockedBefore ? null : { kind: "NEW", from: 0, to };
}

/** Skill levels (mastery) a correction would take away. The character level never drops. */
export type MasteryLoss = {
  skills: { skillId: string; skillName: string; from: number; to: number }[];
};

/**
 * The moments to show for an XP change (XP gained, level up, new skill, skill level up),
 * the character level afterwards, and any mastery lost, which the player is warned about
 * before a correction is saved. The character level is the higher of `levelReached` and
 * the level the XP gives, so a correction never lowers it (docs/CHARACTER_AND_MASTERY.md);
 * XP it takes back becomes XP owed. Pass only skills in a slot: hidden mastery has no moments
 * and no warning.
 */
export function progressEvents(params: {
  characterXpBefore: number;
  characterXpAfter: number;
  levelReached: number;
  skills: readonly SkillChange[];
}): { events: GameEvent[]; levelReached: number; masteryLoss: MasteryLoss | null } {
  const events: GameEvent[] = [];
  const loss: MasteryLoss = { skills: [] };

  const gained = params.characterXpAfter - params.characterXpBefore;
  if (gained > 0) events.push({ type: "XP_GAINED", amount: gained });

  const from = characterProgress(params.characterXpBefore, params.levelReached).level;
  const to = characterProgress(params.characterXpAfter, from).level;
  if (to > from) {
    events.push({ type: "LEVEL_UP", from, to, tier: tierReached(from, to), lookBefore: avatarLook(from), unlocks: levelUnlocks(from, to) });
  }

  for (const s of params.skills) {
    const before = skillProgress(s.xpBefore, s.unlockedBefore).level;
    const after = skillProgress(s.xpAfter, s.unlockedAfter).level;
    if (!s.unlockedBefore && s.unlockedAfter) {
      events.push({ type: "NEW_SKILL", skillId: s.skillId, skillName: s.skillName });
    }
    const rise = s.unlockedAfter ? masteryRise(s) : null;
    if (rise?.kind === "UP") {
      events.push({ type: "SKILL_LEVEL_UP", skillId: s.skillId, skillName: s.skillName, from: rise.from, to: rise.to });
    } else if (rise?.kind === "RESTORED") {
      events.push({ type: "MASTERY_RESTORED", skillName: s.skillName, to: rise.to });
    }
    if (after < before) loss.skills.push({ skillId: s.skillId, skillName: s.skillName, from: before, to: after });
  }

  return { events, levelReached: to, masteryLoss: loss.skills.length > 0 ? loss : null };
}

/**
 * Quick picks for the log screen (ACTIVITY_CATALOG, Logging Flows, decided 12/03/2026):
 * first the activities of the player's open quests (in the order given), then their
 * most-logged activities (ties: most recent first), then the catalog's default quick
 * picks to fill the row. Everything is by activity, so each shows once however many of its
 * versions were done (decided 12/26/2026).
 */
export function quickPicks(params: {
  questGroups: readonly string[];
  history: readonly { activityGroup: string; loggedAt: Date }[];
  defaults: readonly string[];
  count?: number;
}): string[] {
  const { questGroups, history, defaults, count = LOGGING.quickPickCount } = params;
  const stats = new Map<string, { uses: number; last: number }>();
  for (const h of history) {
    const s = stats.get(h.activityGroup) ?? { uses: 0, last: 0 };
    s.uses += 1;
    s.last = Math.max(s.last, h.loggedAt.getTime());
    stats.set(h.activityGroup, s);
  }
  const used = [...stats.entries()]
    .sort(([, a], [, b]) => b.uses - a.uses || b.last - a.last)
    .map(([group]) => group);
  const picks: string[] = [];
  for (const group of [...questGroups, ...used, ...defaults]) {
    if (picks.length >= count) break;
    if (!picks.includes(group)) picks.push(group);
  }
  return picks;
}
