import "server-only";
import type { Activity, Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { attributeProgress, creditsEndingAt, logMultipliers, poolOf, type LogCredit } from "@/server/game/attributes";
import { changeableUntil, endOfPastDay, pastTimeProblem } from "@/server/game/anotherDay";
import { checkLogAmount, correctionBlock, isLoggableActivity, rewardLimits } from "@/server/game/logging";
import { rewardGroup } from "@/server/game/ownActivities";
import { versionForAmount } from "@/server/game/versions";
import { visibleTo } from "@/server/services/catalog";
import { loadLastLogs } from "@/server/services/activities";
import { characterProgress } from "@/server/game/levels";
import {
  logsToPay,
  masteryRise,
  payOrder,
  progressEvents,
  raisedEffects,
  recalculateDay,
  type DayChange,
  type LogEffects,
} from "@/server/game/rewards";
import { xpWhenItLeftNow } from "@/server/game/skillSwaps";
import {
  dayTimes,
  doneAtGameDate,
  logGameDate,
  nextGameDate,
  type DayState,
  type GameDate,
  type LateNightAnswer,
} from "@/server/game/gameDay";
import type { Rng } from "@/server/game/quests";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { dealMissingOffers } from "@/server/services/offers";
import {
  applyQuestProgress,
  effortPool,
  planQuestProgress,
  repayQuests,
  undoShortQuests,
  type QuestPay,
} from "@/server/services/questProgress";
import {
  effectMultiplier,
  effectSummary,
  logEarnsEffects,
  logsBeforeChange,
  startedBuffs,
  type EffectLog,
} from "@/server/game/effects";
import { ANOTHER_DAY, ATTRIBUTE_INFO, EFFECTS } from "@/server/game/config";
import { effectsAfterLog, effectsForLog, loadEffectDay, loadEffectLog, type EffectDay } from "@/server/services/effects";
import {
  allPassedOverDates,
  creditAttributes,
  loadAttributeUpkeep,
  loadDayPools,
  loadLogCredits,
} from "@/server/services/attributes";
import {
  loadAchievementFacts,
  planAchievements,
  saveAchievements,
  splitLevelEvents,
  takeBackAchievements,
} from "@/server/services/achievements";
import {
  DAY_CLOCK_SELECT,
  dayClock,
  dayState,
  gameDateFromDb,
  gameDateToDb,
  pastDayId,
  pastDays,
  settleYesterdayQuestion,
  type DayClockRow,
} from "@/server/services/day";
import { loadDayRecaps } from "@/server/services/dayRecap";
import { withCharacterGains, withLogGains } from "@/server/services/questGains";
import { firstTrainedAt } from "@/server/services/mastery";
import {
  isForgedWeek,
  judgingDay,
  markedDayJustNow,
  recountDay,
  streakRows,
  type StreakLoss,
} from "@/server/services/streaks";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse, type Tx } from "@/server/services/tx";
import { loadMastery, masteryNow, type Mastery, type SkillMastery } from "@/server/services/upkeep";
import { artOf } from "@/lib/activityArt";
import { formatGameDate, shownActivity } from "@/lib/format";
import type {
  EditWarningDetails,
  GameEvent,
  LateNightDetails,
  LogActionResponse,
  LogAttributeView,
  LateDay,
  LogView,
  OpenDay,
  TodayLogs,
} from "@/lib/types";

// Logging activities and correcting the logs of the days still open (docs/ACTIVITY_CATALOG.md: What a
// Logged Activity Gives, Proposed Reward Values, Log corrections; M4 of
// docs/IMPLEMENTATION_SPEC.md). Every action runs in one transaction that locks the
// character row, works out the XP it changes from the day's other logs and applies the
// difference, so two requests at once can't both slip under the daily limits. A new log
// only decides its own XP; a correction also works the day's later logs out again.
//
// Buffs, debuffs and quest progress go by when an activity was done, which the player can set
// to earlier in an open day (docs/ACTIVITY_CATALOG.md, Logging Flows). The daily limits and
// diminishing returns go by when it was logged.
//
// Each action also recalculates quest progress (services/questProgress.ts): reaching a
// target completes the quest, pays its XP and deals a new offer for the slot, all in the same
// transaction. A correction can also undo a completed quest and take back achievements, each
// with its XP. The player confirms that first.
//
// In the late-night window (docs/DAYS_AND_TIME_ZONES.md, The Game Day) a log needs the
// player's yes or no: yes counts it for the day that just ended. A time before midnight
// answers it. That day's logs stay open to corrections until the window ends.
//
// A log can also be added to one of the 3 days before today (docs/LOGOUT_RITUAL.md, Logging for
// Another Day). It gets that day's date and limits, and the streaks are judged again from there.
// It can be changed for 2 hours after it was saved.

type Result =
  | { ok: true; response: LogActionResponse }
  | (ServiceError & { details?: EditWarningDetails | LateNightDetails });

/** A log in the late-night window without an answer: ask about `askAbout` first. */
class LateNightQuestion extends Error {
  constructor(readonly askAbout: GameDate) {
    super("LATE_NIGHT_ANSWER_NEEDED");
  }
}

/** Rolls back an edit that would take something away, until the player confirms it. */
class EditWarning extends Error {
  constructor(readonly details: EditWarningDetails) {
    super("EDIT_WARNING");
  }
}

/** A correction being saved, with what it changed. */
type Correction = {
  correctedLogId: string;
  correctionId: string;
  /** The skill the log trained before it. */
  previousSkillId: string;
  /** The log as its buffs and debuffs saw it before. */
  before: EffectLog;
  timeChanged: boolean;
  /** What achievements could see before it, so only the ones it makes untrue are taken back. */
  facts: Awaited<ReturnType<typeof loadAchievementFacts>>;
  /** Only the time changed, so no log is paid again. Only what buffs did can change. */
  timeOnly: boolean;
  /** What it cost the streaks, when the log's day had already closed. */
  streakLosses: StreakLoss[];
};

/**
 * One game day's logs after a change: which are paid now, the buffs each gets, and the XP that
 * changes. A log already paid gets new buffs only when the change alters them.
 */
async function settleLogs(
  tx: Tx,
  params: {
    characterId: string;
    gameDate: GameDate;
    change: DayChange;
    correction: Correction | null;
    /** The logs just made, on whichever day. */
    newLogIds: readonly string[];
  },
) {
  const { characterId, gameDate, change, correction, newLogIds } = params;
  const dayLogs = await tx.activityLog.findMany({
    where: { characterId, gameDate: gameDateToDb(gameDate) },
    orderBy: [{ loggedAt: "asc" }, { id: "asc" }],
    include: {
      activity: {
        select: {
          activityGroup: true,
          ownActivityId: true,
          likeGroup: true,
          category: true,
          characterXp: true,
          skillXp: true,
          skillId: true,
          skill: { select: { name: true } },
        },
      },
    },
  });

  // How full each load pool got as the day went on decides what its logs and quests pay.
  const pools = await loadDayPools(tx, characterId, gameDate);
  const multipliers = logMultipliers(payOrder(pools.logs, change), pools.optimal);

  // Buffs and debuffs go by when each log was done. One added to an older day isn't changed by any.
  const effectDay = await loadEffectDay(tx, characterId, gameDate);
  const dayBeforeChange = {
    ...effectDay,
    logs: logsBeforeChange(effectDay.logs, correction ? [correction.correctedLogId] : newLogIds, correction && correction.before),
  };
  const effectsIn = (day: EffectDay, l: (typeof dayLogs)[number]): LogEffects | null => {
    const log = day.logs.find((e) => e.id === l.id);
    if (!log?.takesEffects) return null;
    const active = effectsForLog(day, log);
    const skill = { skillName: l.activity.skill.name, category: l.activity.category };
    return { character: effectMultiplier(active, "CHARACTER"), mastery: effectMultiplier(active, skill) };
  };
  const paidNow = new Set(logsToPay(dayLogs, change).toPay.map((l) => l.id));
  /** The effects each log is paid with, for those that are paid now or whose effects changed. */
  const effects = new Map<string, LogEffects>();
  for (const l of dayLogs) {
    const now = effectsIn(effectDay, l);
    if (now === null) continue;
    if (paidNow.has(l.id)) {
      effects.set(l.id, now);
      continue;
    }
    const before = effectsIn(dayBeforeChange, l);
    if (before && before.character === now.character && before.mastery === now.mastery) continue;
    const paid = { character: l.characterEffect, mastery: l.masteryEffect };
    effects.set(l.id, correction ? now : raisedEffects(paid, now));
  }

  const recalc = recalculateDay(
    dayLogs.map((l) => ({
      id: l.id,
      activityGroup: rewardGroup(l.activity),
      characterXp: l.activity.characterXp,
      skillXp: l.activity.skillXp,
      skillId: l.activity.skillId,
      paidSkillId: l.id === correction?.correctedLogId ? correction.previousSkillId : undefined,
      multiplier: multipliers.get(l.id) ?? 1, // A deleted log has none, and earns nothing.
      paidMultiplier: l.paidMultiplier,
      characterEffect: effects.get(l.id)?.character ?? (paidNow.has(l.id) ? 1 : l.characterEffect),
      masteryEffect: effects.get(l.id)?.mastery ?? (paidNow.has(l.id) ? 1 : l.masteryEffect),
      paidEffects:
        effects.has(l.id) && !paidNow.has(l.id) ? { character: l.characterEffect, mastery: l.masteryEffect } : undefined,
      deleted: l.deletedAt !== null,
      stored: {
        rewarded: l.rewarded,
        characterXpAwarded: l.characterXpAwarded,
        skillXpAwarded: l.skillXpAwarded,
      },
    })),
    change,
  );

  /** Saves what the logs are paid, and what they were paid with. */
  async function save() {
    for (const u of recalc.updates) {
      await tx.activityLog.update({ where: { id: u.id }, data: u.reward });
    }
    for (const l of dayLogs) {
      const paidWith = effects.get(l.id);
      const characterEffect = paidWith?.character ?? l.characterEffect;
      const masteryEffect = paidWith?.mastery ?? l.masteryEffect;
      const paidMultiplier = paidNow.has(l.id) && l.deletedAt === null ? (multipliers.get(l.id) ?? 1) : l.paidMultiplier;
      if (
        characterEffect !== l.characterEffect ||
        masteryEffect !== l.masteryEffect ||
        paidMultiplier !== l.paidMultiplier
      ) {
        await tx.activityLog.update({ where: { id: l.id }, data: { characterEffect, masteryEffect, paidMultiplier } });
      }
    }
  }

  return {
    gameDate,
    pools,
    effectDay,
    recalc,
    skillIds: dayLogs.map((l) => l.activity.skillId),
    /** How much each log's character XP changed, with the effects it now has. */
    xpChanges: recalc.updates.map(({ id, reward }) => ({
      logId: id,
      paidNow: paidNow.has(id),
      amount: reward.characterXpAwarded - dayLogs.find((l) => l.id === id)!.characterXpAwarded,
      effectMultiplier: effects.get(id)?.character ?? 1,
    })),
    save,
  };
}

/**
 * Settles one game day after a change to its logs and saves the difference: the rewards of
 * the new logs (or of the corrected log and those after it), character XP, skill XP (hidden
 * until the skill is in a slot), which skills have reached Level 1, quest progress and the
 * achievements all of that earns, and the day's attribute credit. Logs and completed quests
 * whose buffs the change altered have their XP follow, those of later days included. Writes
 * an XpLog entry for the XP of each new log (or one for a correction's change), plus one per
 * quest or achievement reward given or taken back.
 * The character level never drops (XP taken back becomes XP owed). A correction that lowers
 * mastery the player can see or what a quest paid, undoes a completed quest, takes back an
 * achievement or costs a streak is refused (rolled back) until the player has confirmed it.
 */
async function settleDay(
  tx: Tx,
  params: {
    character: { id: string; totalXp: number; levelReached: number };
    /** The day of the log. */
    gameDate: GameDate;
    /** The logs just made, or the correction. */
    change: { newLogIds: readonly string[] } | Correction;
    /** Every skill's mastery before the change was saved (masteryNow). */
    mastery: Mastery;
    /** The player has seen what the correction takes away. */
    confirmed: boolean;
    now: Date;
    rng: Rng;
  },
): Promise<GameEvent[]> {
  const { character, gameDate, mastery } = params;
  const correction = "correctionId" in params.change ? params.change : null;
  const newLogIds = "newLogIds" in params.change ? params.change.newLogIds : [];
  const dbDate = gameDateToDb(gameDate);

  const change: DayChange = correction
    ? correction.timeOnly
      ? "EFFECTS_ONLY"
      : { correctedLogId: correction.correctedLogId }
    : { newLogIds };
  const inDay = { characterId: character.id, correction, newLogIds };
  const day = await settleLogs(tx, { ...inDay, gameDate, change });
  const days = [day];
  // The days since then, up to today: the buffs and debuffs the change alters can reach the next
  // day's logs, and one of these days' logs can be what finishes a quest now.
  const { settledThrough } = mastery;
  const today = mastery.today ?? gameDate;
  const passedOver = gameDate < today ? await allPassedOverDates(tx, character.id) : [];
  for (let date = nextGameDate(gameDate, passedOver); date <= today; date = nextGameDate(date, passedOver)) {
    days.push(await settleLogs(tx, { ...inDay, gameDate: date, change: "EFFECTS_ONLY" }));
  }
  const characterXpDelta = days.reduce((sum, d) => sum + d.recalc.characterXpDelta, 0);
  const skillXpDelta = (skillId: string) => days.reduce((sum, d) => sum + (d.recalc.skillXpDelta.get(skillId) ?? 0), 0);

  /** What completed quests are paid by: the pools and buffs of these days, as they are now. */
  const questPay: QuestPay = {
    poolsOn: (date) => (days.find((d) => d.gameDate === date) ?? day).pools,
    effectFor: (logId) => {
      for (const { gameDate: date, effectDay } of days) {
        const log = effectDay.logs.find((l) => l.id === logId && l.gameDate === date);
        if (log) return log.takesEffects ? effectMultiplier(effectsForLog(effectDay, log), "CHARACTER") : null;
      }
      return null;
    },
  };

  // Skills whose XP or Level 1 status could have changed: any skill logged on these days,
  // slotted or not. A skill's first log gives it its row.
  const skillIds = [
    ...new Set([...days.flatMap((d) => d.skillIds), ...(correction ? [correction.previousSkillId] : [])]),
  ];
  await tx.characterSkill.createMany({
    data: skillIds.map((skillId) => ({ characterId: character.id, skillId })),
    skipDuplicates: true,
  });
  const slots = await tx.skillSlot.findMany({ where: { characterId: character.id }, select: { skillId: true } });
  const slotted = new Set(slots.map((s) => s.skillId));
  const ownedSkills = await tx.characterSkill.findMany({
    where: { characterId: character.id, skillId: { in: skillIds } },
    include: { skill: { select: { name: true } } },
  });
  const skillChanges = await Promise.all(
    ownedSkills.map(async (s) => {
      const firstLoggedAt = await firstTrainedAt(tx, character.id, { id: s.skillId, name: s.skill.name });
      return {
        row: s,
        firstLoggedAt,
        earnedAfter: s.totalXp + skillXpDelta(s.skillId),
      };
    }),
  );

  // Completed quests an edit leaves short are undone first: one that returns to its slot is
  // active again for what follows.
  const undoneQuests = correction
    ? await undoShortQuests(tx, {
        characterId: character.id,
        logId: correction.correctedLogId,
        correctionId: correction.correctionId,
        timeChanged: correction.timeChanged,
        now: params.now,
      })
    : [];
  const repaidQuests = await repayQuests(tx, {
    characterId: character.id,
    dates: days.map((d) => d.gameDate),
    pay: questPay,
    neverLower: correction === null,
  });
  const loweredQuests = repaidQuests.filter((q) => q.to < q.from);

  // Quest progress from the logs, and any quest this action completes. Log XP, quest XP
  // and achievement XP are added together before the level-up check.
  const questPlan = await planQuestProgress(tx, character.id, questPay);

  for (const d of days) await d.save();
  for (const s of skillChanges) {
    const firstChanged = (s.row.firstLoggedAt?.getTime() ?? null) !== (s.firstLoggedAt?.getTime() ?? null);
    if (s.earnedAfter !== s.row.totalXp || firstChanged) {
      await tx.characterSkill.update({
        where: { id: s.row.id },
        data: {
          totalXp: s.earnedAfter,
          firstLoggedAt: s.firstLoggedAt,
          xpWhenItLeft: xpWhenItLeftNow(s.row.xpWhenItLeft, s.earnedAfter),
        },
      });
    }
  }
  // What each skill stands at now, from the same moment as before: a log can undo fading, and
  // deleting one can bring it back. Hidden mastery shows no moments, and losing some gives no warning.
  const masteryAfter = await loadMastery(tx, character.id, mastery);
  const skills = skillChanges
    .filter((s) => slotted.has(s.row.skillId))
    .map(({ row, firstLoggedAt }) => ({
      skillId: row.skillId,
      skillName: row.skill.name,
      xpBefore: mastery.of(row.skillId).total,
      xpAfter: masteryAfter.of(row.skillId).total,
      bestBefore: mastery.of(row.skillId).best,
      unlockedBefore: row.firstLoggedAt !== null,
      unlockedAfter: firstLoggedAt !== null,
    }));

  const completions = await applyQuestProgress(tx, {
    characterId: character.id,
    plan: questPlan,
    now: params.now,
  });

  // Achievements read what was just saved (quests completed, mastery). Their XP joins the
  // rest before the one level-up check; the level never goes down (XP owed instead).
  const takenBack =
    correction
      ? await takeBackAchievements(tx, {
          characterId: character.id,
          correctionId: correction.correctionId,
          before: correction.facts,
        })
      : [];
  const xpTakenBack = [...undoneQuests, ...takenBack].reduce((sum, r) => sum + r.xpTakenBack, 0);
  const repaidXp = repaidQuests.reduce((sum, q) => sum + q.to - q.from, 0);
  const xpBeforeAchievements =
    character.totalXp + characterXpDelta + questPlan.settlement.totalXp + repaidXp - xpTakenBack;
  const questEvents = await withCharacterGains(tx, completions, {
    xpAfter: xpBeforeAchievements,
    levelReached: characterProgress(character.totalXp, character.levelReached).level,
  });
  const achievements = await planAchievements(tx, {
    characterId: character.id,
    characterXp: xpBeforeAchievements,
    levelReached: characterProgress(character.totalXp, character.levelReached).level,
  });
  const characterXpAfter = achievements.characterXpAfter;
  const { events, levelReached, masteryLoss } = progressEvents({
    characterXpBefore: character.totalXp,
    characterXpAfter,
    levelReached: character.levelReached,
    skills,
  });
  // Everything above rolls back unless the player has confirmed what the edit takes away.
  const streakLosses = correction?.streakLosses ?? [];
  const losses = undoneQuests.length + loweredQuests.length + takenBack.length + streakLosses.length;
  if (!params.confirmed && (masteryLoss || losses > 0)) {
    throw new EditWarning({
      skills: (masteryLoss?.skills ?? []).map(({ skillName, from, to }) => ({ skillName, from, to })),
      quests: undoneQuests.map(({ activityName, xpTakenBack, outcome }) => ({ activityName, xpTakenBack, outcome })),
      lowered: loweredQuests.map(({ activityName, from, to }) => ({ activityName, xpTakenBack: from - to })),
      achievements: takenBack.map(({ title, xpTakenBack }) => ({ title, xpTakenBack })),
      streaks: streakLosses,
    });
  }
  if (characterXpAfter !== character.totalXp || levelReached !== character.levelReached) {
    await tx.character.update({ where: { id: character.id }, data: { totalXp: characterXpAfter, levelReached } });
  }
  // A correction's entry covers the logs it paid again. A new log's is its own XP.
  const corrected = day.xpChanges.filter((c) => c.paidNow || c.logId === correction?.correctedLogId);
  const correctedXp = corrected.reduce((sum, c) => sum + c.amount, 0);
  if (correction && correctedXp !== 0) {
    await tx.xpLog.create({
      data: {
        characterId: character.id,
        sourceType: "LOG_CORRECTION",
        sourceId: correction.correctionId,
        amount: correctedXp,
        effectMultiplier: corrected.find((c) => c.logId === correction.correctedLogId)?.effectMultiplier ?? 1,
        gameDate: dbDate,
      },
    });
  }
  // A log whose buffs changed has its own entry follow, so it still pays once.
  for (const d of days) {
    for (const { logId, amount, effectMultiplier: effect } of d.xpChanges) {
      if (amount === 0 || (correction && corrected.some((c) => c.logId === logId))) continue;
      const source = { sourceType: "ACTIVITY_LOG" as const, sourceId: logId, payout: 1 };
      await tx.xpLog.upsert({
        where: { sourceType_sourceId_payout: source },
        create: { ...source, characterId: character.id, amount, effectMultiplier: effect, gameDate: gameDateToDb(d.gameDate) },
        update: { amount: { increment: amount }, effectMultiplier: effect },
      });
    }
  }
  const unlocks = splitLevelEvents(
    await saveAchievements(tx, { characterId: character.id, earned: achievements.earned, gameDate: dbDate, now: params.now }),
  );

  const attributeEvents = await creditAttributes(tx, character.id, gameDate, { today, settledThrough });

  // A completed Standard quest's slot gets a new offer, and so does any slot a level-up unlocked.
  // A completed Elite quest's slot waits (nextCardsOn).
  const offerEvents = await dealMissingOffers(tx, {
    characterId: character.id,
    level: levelReached,
    alsoSlots: questPlan.settlement.completed.filter((q) => q.kind === "STANDARD").map((q) => q.slotIndex),
    now: params.now,
    rng: params.rng,
  });
  // A buff this new log started. It helps with whatever was done after it.
  const newLog = day.effectDay.logs.find((l) => l.id === newLogIds[newLogIds.length - 1] && l.earnsEffects);
  const buffEvents = newLog
    ? startedBuffs(newLog.id, effectsForLog(day.effectDay, newLog), effectsAfterLog(day.effectDay, newLog)).map(
        (e): GameEvent => ({
          type: "BUFF_STARTED",
          name: EFFECTS[e.effect].name,
          does: effectSummary(e),
          again: e.again,
          since: newLog.doneAt < newLog.loggedAt ? newLog.doneAt.toISOString() : null,
          endsAt: e.endsAt && e.endsAt.toISOString(),
        }),
      )
    : [];
  // Moments in order: quests, their achievements, the level-up and mastery, any
  // level achievement the level-up brought, then attributes.
  const undoneEvents = undoneQuests.map(
    ({ questId, activityName, outcome }): GameEvent => ({ type: "QUEST_UNDONE", questId, activityName, outcome }),
  );
  const repaidEvents = repaidQuests.map((q): GameEvent => ({ type: "QUEST_XP_CHANGED", ...q }));
  return [
    ...undoneEvents,
    ...repaidEvents,
    ...questEvents,
    ...unlocks.first,
    ...events,
    ...unlocks.afterLevelUp,
    ...attributeEvents,
    ...buffEvents,
    ...offerEvents,
  ];
}

/** Runs a log action and turns refusals, warnings and questions into service errors. */
async function runLogAction(
  userId: string,
  now: Date,
  action: (tx: Tx) => Promise<{ events: GameEvent[]; logId: string | null }>,
): Promise<Result> {
  let outcome: { events: GameEvent[]; logId: string | null };
  try {
    outcome = await prisma.$transaction(action, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    if (error instanceof EditWarning) {
      return {
        ok: false,
        status: 409,
        code: "EDIT_WARNING",
        message: "This change would take back something you've earned. Confirm to save it anyway.",
        details: error.details,
      };
    }
    if (error instanceof LateNightQuestion) {
      return {
        ok: false,
        status: 409,
        code: "LATE_NIGHT_ANSWER_NEEDED",
        message: `It's late. Did this happen on ${formatGameDate(error.askAbout)}?`,
        details: { gameDate: error.askAbout },
      };
    }
    throw error;
  }

  const [character, today] = await Promise.all([
    getCharacterSheet(userId, now, outcome.events),
    getTodayLogs(userId, now),
  ]);
  if (!character || !today) throw new Error("Character missing after a log action");
  return {
    ok: true,
    response: {
      character,
      today,
      events: await withLogGains(outcome.events, now),
      log: [today, today.lateNight, ...today.late].flatMap((d) => d?.logs ?? []).find((l) => l.id === outcome.logId) ?? null,
    },
  };
}

/** Refuses a time an activity can't have been done at. */
function refuseTime(reason: "IN_FUTURE" | "DAY_NOT_OPEN" | "OTHER_DAY", gameDate?: GameDate): never {
  if (reason === "IN_FUTURE") refuse(400, "TIME_IN_FUTURE", "That time hasn't come yet. Pick one that has passed.");
  if (reason === "DAY_NOT_OPEN") {
    refuse(400, "TIME_NOT_OPEN", "That day is already written in your chronicle. Pick a time from today.");
  }
  refuse(400, "TIME_NOT_OPEN", `This log counts for ${formatGameDate(gameDate!)}. Pick a time on that day.`);
}

/**
 * Logs an activity. The client sends only the activity, the amount (which picks the version
 * when the versions add up), the time it was done if that isn't now, which of the listed days it
 * was if that isn't today and, in the late-night window, yes or no; the server decides the rest,
 * the date included (EX-STREAK-003, EX-ACT-004).
 */
export async function createLog(
  userId: string,
  input: { activityCode: string; amount: number; dayId?: string; doneAt?: Date; lateNight?: LateNightAnswer },
  now: Date,
  rng: Rng,
) {
  // Loaded before the transaction, which may be using the only database connection.
  const streaks = await streakRows();
  return runLogAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);

    const [activity] = await activitiesToLog(tx, character.id, [input]);

    const { gameDate, doneAt } = input.dayId
      ? await onAnotherDay(tx, character, { dayId: input.dayId, doneAt: input.doneAt }, now)
      : onOpenDay(character, input, now);
    const day = dayState(character, now);
    const { listed, yesterday } = await pastDays(tx, character.id, now);
    const mastery = await masteryNow(tx, character.id, now);
    const closed = hasClosed(gameDate, day);
    const weekBefore = closed && (await isForgedWeek(tx, character.id, gameDate));

    const log = await tx.activityLog.create({
      data: {
        characterId: character.id,
        activityId: activity.id,
        amount: input.amount,
        attribute: activity.attribute,
        gameDate: gameDateToDb(gameDate),
        loggedAt: now,
        doneAt,
        // Before the log: the one that reaches Level 2 earns nothing yet.
        earnsEffects: logEarnsEffects({
          level: characterProgress(character.totalXp, character.levelReached).level,
          olderDay: listed.includes(gameDate) && gameDate !== yesterday && gameDate !== day.lateNightDate,
        }),
      },
      select: { id: true },
    });

    // The streaks first: achievements read them when the day is settled.
    let streakEvents: GameEvent[] = [];
    if (closed) {
      await settleYesterdayQuestion(tx, character.id, gameDate, now);
      const counted = { characterId: character.id, streaks, gameDate, day: await judgingDay(tx, character, now), weekBefore };
      streakEvents = (await recountDay(tx, counted)).events;
    }
    const events = await settleDay(tx, {
      character,
      gameDate,
      change: { newLogIds: [log.id] },
      mastery,
      confirmed: true, // A new log never takes anything away.
      now,
      rng,
    });
    // A day's first log means the day counts toward the main streak, once it's judged. The news
    // of a streak that came back says so already.
    const mainIsBack = streakEvents.some(
      (e) => (e.type === "STREAK_RESTORED" || e.type === "STREAK_GRACE_RETURNED") && e.streak.name === null,
    );
    if (!mainIsBack && (await markedDayJustNow(tx, character.id, gameDate))) {
      events.push({ type: "STREAK_DAY_MARKED", gameDate, today: gameDate === day.gameDate });
    }
    return { events: [...streakEvents, ...events], logId: log.id };
  });
}

type PlayerDay = Awaited<ReturnType<typeof lockCharacter>>;

/** Whether a day before today is past its late-night window. */
const hasClosed = (gameDate: GameDate, day: DayState) => gameDate !== day.gameDate && gameDate !== day.lateNightDate;

/** Which open day a new log is for, and when it was done. In the late-night window it can take an answer. */
function onOpenDay(character: PlayerDay, input: { doneAt?: Date; lateNight?: LateNightAnswer }, now: Date) {
  const date = input.doneAt
    ? doneAtGameDate(input.doneAt, now, dayClock(character))
    : logGameDate(now, dayClock(character), input.lateNight ?? null);
  if (!date.ok) {
    if (date.reason === "LATE_NIGHT_ANSWER_NEEDED") throw new LateNightQuestion(date.askAbout);
    refuseTime(date.reason);
  }
  return { gameDate: date.gameDate, doneAt: input.doneAt ?? now };
}

/**
 * The listed day a new log is for, and when it was done: the end of that day, after every quest
 * picked then, unless the player picked a time on it. Refuses a day that isn't listed any more.
 */
async function onAnotherDay(tx: Tx, character: PlayerDay, input: { dayId: string; doneAt?: Date }, now: Date) {
  const { listed } = await pastDays(tx, character.id, now);
  const gameDate = listed.find((date) => pastDayId(character.id, date) === input.dayId);
  if (gameDate === undefined) refuse(409, "DAY_NOT_OPEN", "That day can't be added to any more. Pick another.");
  const clock = dayClock(character);
  if (input.doneAt) {
    const problem = pastTimeProblem({ doneAt: input.doneAt, gameDate, now, clock });
    if (problem) refuseTime(problem, gameDate);
    return { gameDate, doneAt: input.doneAt };
  }
  const quests = await tx.quest.findMany({
    where: { characterId: character.id, status: "ACTIVE", upgradeOffer: null },
    select: { pickedAt: true, pickedOn: true },
  });
  const picks = quests.map((q) => ({ pickedAt: q.pickedAt, pickedOn: gameDateFromDb(q.pickedOn) }));
  return { gameDate, doneAt: endOfPastDay({ gameDate, now, clock, picks }) };
}

/**
 * Changes the activity, version, amount or time of one of today's logs, or deletes it. The day
 * that just ended is open too, while its late-night window lasts, and so is a log added to an
 * earlier day, for 2 hours after it was saved. The log keeps its game date,
 * and its time unless a new one is sent. When the amount picks the version, it picks it again.
 * Works out that log and the day's later ones again (only what buffs did, when only the time
 * changed), keeps what changed in the log's history, and asks for confirmation (409
 * EDIT_WARNING) before taking back mastery, quest XP, a completed quest, an achievement or streak
 * days.
 */
export async function correctLog(
  userId: string,
  logId: string,
  change: { amount: number; activityCode?: string; doneAt?: Date } | { delete: true },
  confirmed: boolean,
  now: Date,
  rng: Rng,
) {
  const streaks = await streakRows();
  return runLogAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);

    // Scoped to the player's own character: someone else's log is "not found".
    const log = await tx.activityLog.findFirst({
      where: { id: logId, characterId: character.id },
      include: { activity: true },
    });
    if (!log) refuse(404, "LOG_NOT_FOUND", "That log wasn't found.");

    const gameDate = gameDateFromDb(log.gameDate);
    const day = dayState(character, now);
    const block = correctionBlock({ ...log, gameDate }, day, now);
    if (block === "DELETED") refuse(404, "LOG_NOT_FOUND", "That log wasn't found.");
    if (block === "CLOSED") refuse(409, "LOG_CLOSED", "That log can't be changed any more.");
    const closed = hasClosed(gameDate, day);

    const edit = "amount" in change ? change : null;
    let version = log.activity;
    if (edit && !(await isOwnVersion(tx, log.activity, edit.activityCode))) {
      [version] = await activitiesToLog(tx, character.id, [{ activityCode: edit.activityCode!, amount: edit.amount }]);
    } else if (edit) {
      // Its own activity is fine even if it has been retired since it was logged.
      const check = checkLogAmount(edit.amount, log.activity.maxAmountPerLog);
      if (!check.ok) refuse(400, "INVALID_AMOUNT", amountMessage(check.reason, log.activity.maxAmountPerLog));
      if (edit.amount !== log.amount) {
        const versions = await tx.activity.findMany({ where: { activityGroup: log.activity.activityGroup } });
        version = versionForAmount(log.activity, versions, edit.amount);
      }
    }
    const newVersion = version.id !== log.activityId;
    const doneAt = edit?.doneAt && edit.doneAt.getTime() !== log.doneAt.getTime() ? edit.doneAt : null;
    if (doneAt && closed) {
      const problem = pastTimeProblem({ doneAt, gameDate, now, clock: dayClock(character) });
      if (problem) refuseTime(problem, gameDate);
    } else if (doneAt) {
      const time = doneAtGameDate(doneAt, now, dayClock(character));
      if (!time.ok) refuseTime(time.reason);
      if (time.gameDate !== gameDate) refuseTime("OTHER_DAY", gameDate);
    }
    const timeOnly = edit !== null && !newVersion && edit.amount === log.amount;
    if (timeOnly && !doneAt) return { events: [], logId: log.id };
    const before = await loadEffectLog(tx, log.id);
    const weekBefore = closed && (await isForgedWeek(tx, character.id, gameDate));
    /** Judges the streaks from the log's day on, as its logs are now. */
    const recount = async () =>
      recountDay(tx, { characterId: character.id, streaks, gameDate, day: await judgingDay(tx, character, now), weekBefore });
    // A day logged on in its last hours may not be judged yet. It is first, so what the change costs shows.
    const judged = closed ? (await recount()).events : [];
    const mastery = await masteryNow(tx, character.id, now);
    const facts = await loadAchievementFacts(tx, character.id);

    const correction = await tx.logCorrection.create({
      data: {
        logId: log.id,
        oldAmount: log.amount,
        newAmount: edit && edit.amount,
        oldActivityId: newVersion ? log.activityId : null,
        newActivityId: newVersion ? version.id : null,
        oldDoneAt: doneAt && log.doneAt,
        newDoneAt: doneAt,
        changedAt: now,
      },
      select: { id: true },
    });
    await tx.activityLog.update({
      where: { id: log.id },
      data: edit
        ? {
            amount: edit.amount,
            activityId: version.id,
            doneAt: doneAt ?? log.doneAt,
            // The same activity keeps what it built when it was logged (docs/ATTRIBUTES.md).
            attribute: version.activityGroup === log.activity.activityGroup ? log.attribute : version.attribute,
          }
        : { deletedAt: now },
    });
    // Deleting the day's only log doesn't bring the question about it back.
    if (closed) await settleYesterdayQuestion(tx, character.id, gameDate, now);
    const recounted = closed ? await recount() : { events: [], losses: [] };

    const events = await settleDay(tx, {
      character,
      gameDate,
      change: {
        correctedLogId: log.id,
        correctionId: correction.id,
        previousSkillId: log.activity.skillId,
        before,
        timeChanged: doneAt !== null,
        facts,
        timeOnly,
        streakLosses: recounted.losses,
      },
      mastery,
      confirmed,
      now,
      rng,
    });
    return { events: [...judged, ...recounted.events, ...events], logId: edit ? log.id : null };
  });
}

/**
 * The activity version each entry is saved as, in the order given. Refuses the whole list if
 * one activity can't be logged or has a bad amount. The amount decides the version when an
 * activity's versions add up, whatever version the app sent.
 */
async function activitiesToLog(
  tx: Tx,
  characterId: string,
  entries: readonly { activityCode: string; amount: number }[],
): Promise<Activity[]> {
  // Another player's own activity isn't in this one's catalog (EX-ACT-007).
  const chosen = await tx.activity.findMany({
    where: { code: { in: entries.map((e) => e.activityCode) }, ...visibleTo(characterId) },
  });
  const versions = await tx.activity.findMany({
    where: { activityGroup: { in: chosen.map((a) => a.activityGroup) }, active: true },
  });
  return entries.map(({ activityCode, amount }) => {
    const activity = chosen.find((a) => a.code === activityCode);
    checkLoggable(activity, amount);
    return versionForAmount(
      activity,
      versions.filter((v) => v.activityGroup === activity.activityGroup),
      amount,
    );
  });
}

/**
 * Whether an edit keeps the log's activity as it is: the same version, or another version of one that has
 * been retired since, such as the player's own before they changed it. The amount picks between those.
 */
async function isOwnVersion(tx: Tx, activity: Activity, asked: string | undefined): Promise<boolean> {
  if (asked === undefined || asked === activity.code) return true;
  if (activity.active) return false;
  const { activityGroup } = activity;
  return (await tx.activity.count({ where: { code: asked, activityGroup, versionsDifferBy: "AMOUNT" } })) > 0;
}

/** Refuses an activity that can't be logged, or an amount outside what one log can hold. */
function checkLoggable(activity: Activity | null | undefined, amount: number): asserts activity is Activity {
  if (!activity || !activity.active) refuse(404, "ACTIVITY_NOT_FOUND", "That activity isn't in the catalog.");
  if (!isLoggableActivity(activity.activityGroup)) {
    refuse(400, "NOT_LOGGABLE", "A night's sleep isn't logged here.");
  }
  const check = checkLogAmount(amount, activity.maxAmountPerLog);
  if (!check.ok) refuse(400, "INVALID_AMOUNT", amountMessage(check.reason, activity.maxAmountPerLog));
}

function amountMessage(reason: "NOT_POSITIVE" | "ABOVE_MAX", max: number): string {
  return reason === "ABOVE_MAX"
    ? `One log holds up to ${max}. Split longer sessions.`
    : "Enter an amount above zero.";
}

/**
 * Today's logs (deleted ones left out), in the order they were done, with the day's recap, plus those of
 * the day that just ended while its late-night window is open, the days that can be added to and
 * the logs added to them that can still be changed. Null if there's no character.
 */
export async function getTodayLogs(userId: string, now: Date): Promise<TodayLogs | null> {
  const character = await prisma.character.findUnique({
    where: { userId },
    select: { id: true, ...DAY_CLOCK_SELECT },
  });
  if (!character) return null;
  const day = dayState(character, now);
  const openDates = day.lateNightDate === null ? [day.gameDate] : [day.gameDate, day.lateNightDate];
  const [today, lateNight = null] = await dayViews(character, openDates, now);
  const activeQuests = await prisma.quest.findMany({
    where: { characterId: character.id, status: "ACTIVE", upgradeOffer: null },
    select: { pickedAt: true, objectives: { select: { activity: { select: { activityGroup: true } } } } },
  });

  const { listed } = await pastDays(prisma, character.id, now);
  const logged = await prisma.activityLog.findMany({
    where: { characterId: character.id, deletedAt: null, gameDate: { in: listed.map(gameDateToDb) } },
    select: { gameDate: true, activity: { select: { activityGroup: true } } },
  });

  return {
    ...today,
    lateNight,
    otherDays: listed.map((gameDate) => ({
      id: pastDayId(character.id, gameDate),
      gameDate,
      logged: logged.filter((l) => gameDateFromDb(l.gameDate) === gameDate).map((l) => l.activity.activityGroup),
      times: isoTimes(dayTimes(gameDate, now, dayClock(character))),
    })),
    late: await lateDays(character, openDates, now),
    questPicks: activeQuests.flatMap((q) =>
      q.objectives.map((o) => ({ activityGroup: o.activity.activityGroup, pickedAt: q.pickedAt.toISOString() })),
    ),
    lastLogs: await loadLastLogs(prisma, character.id),
  };
}

/** The logs added to closed days that can still be changed, by day, newest first. */
async function lateDays(
  character: DayClockRow & { id: string },
  openDates: readonly GameDate[],
  now: Date,
): Promise<LateDay[]> {
  const logs = await prisma.activityLog.findMany({
    where: {
      characterId: character.id,
      deletedAt: null,
      missedDayEntry: false,
      loggedAt: { gt: new Date(now.getTime() - ANOTHER_DAY.changeableMinutes * 60_000) },
      gameDate: { notIn: openDates.map(gameDateToDb) },
    },
    orderBy: [{ doneAt: "asc" }, { loggedAt: "asc" }, { id: "asc" }],
    include: LOG_VIEW_INCLUDE,
  });
  const views = await logViews(logs, dayState(character, now), now, { addedLate: true });
  const dates = [...new Set(views.map((l) => l.gameDate))].sort().reverse();
  return dates.map((gameDate) => ({
    gameDate,
    times: isoTimes(dayTimes(gameDate, now, dayClock(character))),
    ...logsWithXp(views.filter((l) => l.gameDate === gameDate)),
  }));
}

/** Days with their logs, in the order they were done, and their recaps, in the order given. */
async function dayViews(
  character: DayClockRow & { id: string },
  dates: readonly GameDate[],
  now: Date,
): Promise<OpenDay[]> {
  const logs = await prisma.activityLog.findMany({
    where: { characterId: character.id, gameDate: { in: dates.map(gameDateToDb) }, deletedAt: null },
    orderBy: [{ doneAt: "asc" }, { loggedAt: "asc" }, { id: "asc" }],
    include: LOG_VIEW_INCLUDE,
  });
  const recaps = await loadDayRecaps(character.id, dates);
  const views = await logViews(logs, dayState(character, now), now);
  return dates.map((gameDate, i) => ({
    gameDate,
    times: isoTimes(dayTimes(gameDate, now, dayClock(character))),
    ...logsWithXp(views.filter((l) => l.gameDate === gameDate)),
    recap: recaps[i],
  }));
}

/** Logs with the character XP they gave together. */
function logsWithXp(logs: LogView[]): { logs: LogView[]; logXp: number } {
  return { logs, logXp: logs.reduce((sum, l) => sum + l.characterXp, 0) };
}

const isoTimes = ({ startsAt, morningAt, afternoonAt }: ReturnType<typeof dayTimes>): OpenDay["times"] => ({
  startsAt: startsAt.toISOString(),
  morningAt: morningAt.toISOString(),
  afternoonAt: afternoonAt.toISOString(),
});

export const LOG_VIEW_INCLUDE = {
  activity: { include: { skill: { select: { name: true } } } },
} satisfies Prisma.ActivityLogInclude;

export type LogRow = Prisma.ActivityLogGetPayload<{ include: typeof LOG_VIEW_INCLUDE }>;

/** What a day came to for one log, beside the log itself. */
type LogContext = {
  day: DayState;
  now: Date;
  multiplier: number;
  dayCharacterXp: number;
  /** Its skill is in a slot, so its mastery shows. */
  masteryShown: boolean;
  mastery: SkillMastery;
  /** Null for an activity that builds no attribute. */
  credit: LogCredit | null;
};

type LogTiming = {
  /** The attributes end where they stand now: the logs were just added to a past day, or finished a quest. */
  addedLate?: boolean;
};

/** One character's logs as the screens show them, at the day state `day`. */
export async function logViews(logs: readonly LogRow[], day: DayState, now: Date, timing: LogTiming = {}): Promise<LogView[]> {
  const contextOf = await loadLogContexts(logs, day, now, timing);
  return logs.map((l) => logView(l, contextOf(l)));
}

/** Works out what the days of one character's logs came to, log by log. */
export async function loadLogContexts(
  logs: readonly LogRow[],
  day: DayState,
  now: Date,
  { addedLate = false }: LogTiming = {},
): Promise<(log: LogRow) => LogContext> {
  if (logs.length === 0) return () => { throw new Error("No logs were loaded"); };
  const dates = [...new Set(logs.map((l) => gameDateFromDb(l.gameDate)))].sort();
  const mastery = await masteryNow(prisma, logs[0].characterId, now, dates[0]);
  const credits = new Map<string, LogCredit>();
  const multipliers = new Map<string, number>();
  const dayXp = new Map<GameDate, number>();
  const slots = await prisma.skillSlot.findMany({
    where: { characterId: logs[0].characterId },
    select: { skillId: true },
  });
  const slotted = new Set(slots.map((s) => s.skillId));
  for (const gameDate of dates) {
    const { characterId } = logs[0];
    const pools = await loadDayPools(prisma, characterId, gameDate);
    for (const [id, multiplier] of logMultipliers(pools.logs, pools.optimal)) multipliers.set(id, multiplier);
    let dayCredits = await loadLogCredits(prisma, characterId, gameDate, pools, mastery.settledThrough);
    if (addedLate) {
      const at = { today: day.gameDate, settledThrough: mastery.settledThrough };
      dayCredits = creditsEndingAt(dayCredits, pools.logs, await loadAttributeUpkeep(prisma, characterId, at));
    }
    for (const [id, credit] of dayCredits) credits.set(id, credit);
    const { _sum } = await prisma.activityLog.aggregate({
      where: { characterId, gameDate: gameDateToDb(gameDate), deletedAt: null },
      _sum: { characterXpAwarded: true },
    });
    dayXp.set(gameDate, _sum.characterXpAwarded ?? 0);
  }
  return (l) => ({
    day,
    now,
    multiplier: multipliers.get(l.id) ?? 1,
    dayCharacterXp: dayXp.get(gameDateFromDb(l.gameDate)) ?? 0,
    masteryShown: slotted.has(l.activity.skillId),
    mastery: mastery.of(l.activity.skillId),
    credit: credits.get(l.id) ?? null,
  });
}

/** Whether the log's skill had been trained before it. */
export const trainedBefore = (l: LogRow, { firstLoggedAt }: SkillMastery) => firstLoggedAt !== null && firstLoggedAt < l.loggedAt;

function logView(l: LogRow, context: LogContext): LogView {
  const { day, now, multiplier, dayCharacterXp, masteryShown, mastery, credit } = context;
  // With what counted double while the skill was below its best.
  const gain = mastery.gains.get(l.id);
  const masteryGained = gain?.added ?? l.skillXpAwarded;
  const rise =
    masteryShown && gain
      ? masteryRise({
          xpBefore: gain.before.total,
          bestBefore: gain.before.best,
          xpAfter: gain.total,
          unlockedBefore: trainedBefore(l, mastery),
        })
      : null;
  const gameDate = gameDateFromDb(l.gameDate);
  const { characterXp, skillXp, activityGroup } = l.activity;
  const limits = rewardLimits({ ...l, characterXp, skillXp, activityGroup, multiplier, masteryShown }, dayCharacterXp);
  const canEdit = correctionBlock({ ...l, gameDate }, day, now) === null;
  return {
    id: l.id,
    gameDate,
    activityCode: l.activity.code,
    activityGroup: l.activity.activityGroup,
    rewardGroup: rewardGroup(l.activity),
    // The attribute is the log's own, from when it was made.
    art: artOf({ ...l.activity, attribute: l.attribute }),
    ...shownActivity(l.activity),
    skillName: l.activity.skill.name,
    amount: l.amount,
    safetyNote: l.activity.safetyNote,
    doneAt: l.doneAt.toISOString(),
    rewarded: l.rewarded,
    characterXp: l.characterXpAwarded,
    skillXp: masteryShown ? masteryGained : 0,
    skillXpDoubled: masteryShown && masteryGained > l.skillXpAwarded,
    reducedPool: limits.reduced ? effortPool(poolOf(l.attribute)) : null,
    capReached: limits.capReached,
    attribute: credit && l.attribute !== "VIT" ? attributeView(ATTRIBUTE_INFO[l.attribute].name, credit) : null,
    masteryUp: rise && { to: rise.to, restored: rise.kind === "RESTORED" },
    canEdit,
    changeableUntil: canEdit && hasClosed(gameDate, day) ? changeableUntil(l.loggedAt).toISOString() : null,
  };
}

/** The attribute's bar as the log left it. A new level starts it over, so all of it is new. */
function attributeView(name: string, { added, total }: LogCredit): LogAttributeView {
  const { pointsIntoLevel, pointsForNextLevel } = attributeProgress(total);
  return { name, added, pointsIntoLevel, pointsForNextLevel, newInLevel: Math.min(added, pointsIntoLevel) };
}
