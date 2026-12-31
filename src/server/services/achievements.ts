import "server-only";
import {
  achievementBoard,
  comebackStreak,
  madeUntrue,
  settleAchievements,
  type AchievementFacts,
} from "@/server/game/achievements";
import { ACHIEVEMENTS, MAIN_STREAK, type AchievementCategory, type AchievementDefinition } from "@/server/game/config";
import { characterProgress } from "@/server/game/levels";
import type { Rng } from "@/server/game/quests";
import { progressEvents } from "@/server/game/rewards";
import { countedMastery } from "@/server/game/skillSwaps";
import { dealMissingOffers } from "@/server/services/offers";
import type { Tx } from "@/server/services/tx";
import { loadMastery } from "@/server/services/upkeep";
import type { AchievementsView, GameEvent } from "@/lib/types";

/** A transaction, or the plain client for read-only work. */
type Db = Pick<
  Tx,
  | "activityLog"
  | "character"
  | "characterAchievement"
  | "characterSkill"
  | "characterStreak"
  | "quest"
  | "questObjective"
  | "sleepCheckIn"
>;

// Unlocking achievements (docs/ACHIEVEMENT_SYSTEM.md, R3.3). The rules are in
// game/achievements.ts; this loads a character's facts, saves what they earn and builds
// the events. It always runs inside the caller's transaction, with the character row
// locked, after the event's other changes are saved (so the facts include them) and
// before the character's XP is written (so achievement XP joins the level-up check).
//
// Checked after every log action (logs, quests completed, mastery, level) and at the day
// change (streak days judged), plus once per character for the backfill as R3 goes live.

/** What the character has done, as the achievement rules read it, and what it already holds. */
async function loadState(tx: Db, characterId: string) {
  const [mastery, streak, questsCompleted, modifiedQuestsCompleted, questCategories, skills, unlocks] = await Promise.all([
    loadMastery(tx, characterId),
    tx.characterStreak.findFirst({
      where: { characterId, streak: { code: MAIN_STREAK.code } },
      select: { count: true, best: true, periods: { select: { result: true }, orderBy: { periodDate: "asc" } } },
    }),
    tx.quest.count({ where: { characterId, status: "COMPLETED" } }),
    tx.quest.count({ where: { characterId, status: "COMPLETED", card: { changedActivityId: { not: null } } } }),
    tx.questObjective.findMany({
      // A quest is its own activity's, not that of the ones an upgrade added.
      where: { position: 0, quest: { characterId, status: "COMPLETED" } },
      select: { activity: { select: { category: true } } },
      distinct: ["activityId"],
    }),
    // Even one that has since left its slot, with what it had then, but not one whose mastery was
    // never shown.
    tx.characterSkill.findMany({
      where: { characterId, firstSlottedAt: { not: null } },
      select: { skillId: true, firstLoggedAt: true, skill: { select: { category: true } } },
    }),
    tx.characterAchievement.findMany({
      where: { characterId },
      select: { unlockedAt: true, achievement: { select: { code: true } } },
    }),
  ]);

  const bestMastery: Partial<Record<AchievementCategory, number>> = {};
  for (const s of skills) {
    // A skill's best counts, so fading never takes an achievement back.
    const { best, whenItLeft } = mastery.of(s.skillId);
    const counted = countedMastery({ totalXp: best, started: s.firstLoggedAt !== null, xpWhenItLeft: whenItLeft && whenItLeft.best });
    bestMastery[s.skill.category] = Math.max(bestMastery[s.skill.category] ?? 0, counted);
  }

  const facts: Omit<AchievementFacts, "level"> = {
    streak: { count: streak?.count ?? 0, best: streak?.best ?? 0 },
    comeback: comebackStreak((streak?.periods ?? []).map((p) => p.result)),
    questsCompleted,
    modifiedQuestsCompleted,
    categoriesWithQuest: new Set(questCategories.map((o) => o.activity.category)),
    bestMastery,
  };
  return {
    facts,
    unlocked: new Set(unlocks.map((u) => u.achievement.code)),
    unlocks: unlocks.map((u) => ({ code: u.achievement.code, unlockedAt: u.unlockedAt })),
  };
}

/**
 * The Achievements tab (R3.4): what's in progress and what's earned, from the same facts
 * the unlocking reads. `level` is the character level the sheet shows. Read-only, so it
 * runs outside a transaction.
 */
export async function loadAchievementsView(db: Db, characterId: string, level: number): Promise<AchievementsView> {
  const { facts, unlocks } = await loadState(db, characterId);
  const board = achievementBoard(ACHIEVEMENTS, { ...facts, level }, unlocks);
  return {
    inProgress: board.inProgress.map((p) => ({
      code: p.code,
      title: p.title,
      description: p.description,
      xpReward: p.xpReward,
      progressKind: p.progressKind,
      category: p.category,
      current: p.current,
      target: p.target,
    })),
    earned: board.earned.map((e) => ({
      code: e.code,
      title: e.title,
      description: e.description,
      xpReward: e.xpReward,
      unlockedAt: e.unlockedAt.toISOString(),
    })),
  };
}

/** The facts achievements are judged by, without the level. */
export async function loadAchievementFacts(tx: Tx, characterId: string): Promise<Omit<AchievementFacts, "level">> {
  return (await loadState(tx, characterId)).facts;
}

/**
 * Takes back the achievements a log edit made untrue, once its other changes are saved
 * (docs/ACHIEVEMENT_SYSTEM.md, How Achievements Work): the unlock goes, and an XpLog entry takes
 * back its XP, dated to the day it was earned on. Earning it again is a new unlock. `before` is
 * what was true before the edit. The caller takes the XP off the character.
 */
export async function takeBackAchievements(
  tx: Tx,
  params: { characterId: string; correctionId: string; before: Omit<AchievementFacts, "level"> },
): Promise<{ code: string; title: string; xpTakenBack: number }[]> {
  const { characterId, correctionId, before } = params;
  const { facts, unlocked } = await loadState(tx, characterId);
  const takenBack: { code: string; title: string; xpTakenBack: number }[] = [];
  for (const { code, title } of madeUntrue(ACHIEVEMENTS, before, facts, unlocked)) {
    const unlock = await tx.characterAchievement.findFirstOrThrow({ where: { characterId, achievement: { code } } });
    const paid = await tx.xpLog.findFirst({ where: { characterId, sourceType: "ACHIEVEMENT", sourceId: unlock.id } });
    await tx.characterAchievement.delete({ where: { id: unlock.id } });
    if (paid) {
      await tx.xpLog.create({
        data: {
          characterId,
          sourceType: "ACHIEVEMENT_TAKEN_BACK",
          sourceId: unlock.id,
          amount: -paid.amount,
          gameDate: paid.gameDate,
        },
      });
    }
    const xpTakenBack = paid?.amount ?? 0;
    await tx.correctionUndo.create({ data: { correctionId, achievementId: unlock.achievementId, xpTakenBack } });
    takenBack.push({ code, title, xpTakenBack });
  }
  return takenBack;
}

export type AchievementPlan = {
  earned: AchievementDefinition[];
  /** The character's XP once the achievements' XP is added. */
  characterXpAfter: number;
};

/**
 * Works out what the character newly earns. `characterXp` is its XP after the event's
 * other XP; `levelReached` its stored highest level. Writes nothing.
 */
export async function planAchievements(
  tx: Tx,
  params: { characterId: string; characterXp: number; levelReached: number },
): Promise<AchievementPlan> {
  const { facts, unlocked } = await loadState(tx, params.characterId);
  const result = settleAchievements({
    catalog: ACHIEVEMENTS,
    facts,
    unlocked,
    characterXp: params.characterXp,
    levelReached: params.levelReached,
  });
  return { earned: result.earned, characterXpAfter: result.characterXpAfter };
}

/**
 * Saves each unlock with an XpLog entry for its XP. The unique (character, achievement)
 * pair and the XpLog's unique source make a second unlock or payout fail (TC-ACH-005).
 * Returns one ACHIEVEMENT_UNLOCKED event per unlock, in the order given.
 */
export async function saveAchievements(
  tx: Tx,
  params: { characterId: string; earned: readonly AchievementDefinition[]; gameDate: Date; now: Date },
): Promise<Extract<GameEvent, { type: "ACHIEVEMENT_UNLOCKED" }>[]> {
  if (params.earned.length === 0) return [];
  const rows = await tx.achievement.findMany({
    where: { code: { in: params.earned.map((a) => a.code) } },
    select: { id: true, code: true },
  });
  const idByCode = new Map(rows.map((r) => [r.code, r.id]));

  const events: Extract<GameEvent, { type: "ACHIEVEMENT_UNLOCKED" }>[] = [];
  for (const a of params.earned) {
    const achievementId = idByCode.get(a.code);
    if (!achievementId) throw new Error(`Achievement ${a.code} isn't in the database: run the seed`);
    const unlock = await tx.characterAchievement.create({
      data: { characterId: params.characterId, achievementId, unlockedAt: params.now },
      select: { id: true },
    });
    if (a.xpReward > 0) {
      await tx.xpLog.create({
        data: {
          characterId: params.characterId,
          sourceType: "ACHIEVEMENT",
          sourceId: unlock.id,
          amount: a.xpReward,
          gameDate: params.gameDate,
        },
      });
    }
    events.push({ type: "ACHIEVEMENT_UNLOCKED", code: a.code, title: a.title, description: a.description, xpReward: a.xpReward });
  }
  return events;
}

/** Splits unlock events so level achievements can follow the level-up moment. */
export function splitLevelEvents<E extends { code: string }>(events: readonly E[]): { first: E[]; afterLevelUp: E[] } {
  const isLevel = new Set(ACHIEVEMENTS.filter((a) => a.kind === "CHARACTER_LEVEL").map((a) => a.code));
  return { first: events.filter((e) => !isLevel.has(e.code)), afterLevelUp: events.filter((e) => isLevel.has(e.code)) };
}

/**
 * Unlocks whatever the character newly qualifies for outside a log action: saves the
 * achievements, their XP, any level-up and the offers for quest slots it opens. Null when
 * there's nothing new.
 */
async function awardNow(tx: Tx, params: { characterId: string; gameDate: Date; now: Date; rng: Rng }) {
  const { characterId } = params;
  const character = await tx.character.findUniqueOrThrow({
    where: { id: characterId },
    select: { totalXp: true, levelReached: true },
  });
  const levelBefore = characterProgress(character.totalXp, character.levelReached).level;
  const plan = await planAchievements(tx, { characterId, characterXp: character.totalXp, levelReached: levelBefore });
  if (plan.earned.length === 0) return null;

  const progress = progressEvents({
    characterXpBefore: character.totalXp,
    characterXpAfter: plan.characterXpAfter,
    levelReached: character.levelReached,
    skills: [],
  });
  await tx.character.update({
    where: { id: characterId },
    data: { totalXp: plan.characterXpAfter, levelReached: progress.levelReached },
  });
  const unlocks = await saveAchievements(tx, { characterId, earned: plan.earned, gameDate: params.gameDate, now: params.now });
  // A level-up can open a quest slot, which needs its offer.
  const offers = await dealMissingOffers(tx, { characterId, level: progress.levelReached, now: params.now, rng: params.rng });
  return { unlocks, progressEvents: progress.events, offers, xpTotal: plan.characterXpAfter - character.totalXp };
}

/**
 * Shows skills' hidden mastery (services/mastery.ts) and unlocks what it earns. The mastery
 * achievements are part of the same moment; anything else, such as a level-up, follows it.
 */
export async function awardWithMastery(
  tx: Tx,
  params: {
    characterId: string;
    gameDate: Date;
    now: Date;
    rng: Rng;
    skills: Extract<GameEvent, { type: "MASTERY_REVEALED" }>["skills"];
    /** The skill is back in a slot after leaving one. */
    returning?: boolean;
  },
): Promise<GameEvent[]> {
  const award = await awardNow(tx, params);
  const isMastery = new Set(ACHIEVEMENTS.filter((a) => a.kind === "CATEGORY_MASTERY").map((a) => a.code));
  const unlocks = award?.unlocks ?? [];
  const revealed: GameEvent = {
    type: "MASTERY_REVEALED",
    skills: params.skills,
    returning: params.returning ?? false,
    achievements: unlocks.filter((u) => isMastery.has(u.code)).map(({ code, title, xpReward }) => ({ code, title, xpReward })),
  };
  if (!award) return [revealed];
  const { first, afterLevelUp } = splitLevelEvents(unlocks.filter((u) => !isMastery.has(u.code)));
  return [revealed, ...first, ...award.progressEvents, ...afterLevelUp, ...award.offers];
}

/**
 * The achievement check at the day change, after the main streak's days are judged
 * (streak achievements), and the one-time backfill for characters that existed before
 * R3 went live. Saves the achievements, their XP, any level-up and the offers for quest
 * slots it opens. The backfill's achievements come back as one ACHIEVEMENTS_BACKFILLED
 * event, so they show together in one moment.
 */
export async function awardAtDayChange(
  tx: Tx,
  params: { characterId: string; gameDate: Date; now: Date; backfill: boolean; rng: Rng },
): Promise<GameEvent[]> {
  if (params.backfill) {
    await tx.character.update({ where: { id: params.characterId }, data: { achievementsBackfilledAt: params.now } });
  }
  const award = await awardNow(tx, params);
  if (!award) return [];
  const { unlocks, offers } = award;

  if (params.backfill) {
    const backfilled: GameEvent = {
      type: "ACHIEVEMENTS_BACKFILLED",
      achievements: unlocks.map(({ code, title, xpReward }) => ({ code, title, xpReward })),
      xpTotal: award.xpTotal,
    };
    return [backfilled, ...award.progressEvents, ...offers];
  }
  const { first, afterLevelUp } = splitLevelEvents(unlocks);
  return [...first, ...award.progressEvents, ...afterLevelUp, ...offers];
}
