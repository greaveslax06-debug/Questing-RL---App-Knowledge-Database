import "server-only";
import type { Activity, Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { logMultipliers, poolOf } from "@/server/game/attributes";
import { checkLogAmount, correctionBlock, isLoggableActivity, rewardLimits, versionForAmount } from "@/server/game/logging";
import { characterProgress } from "@/server/game/levels";
import { logsToPay, payOrder, progressEvents, recalculateDay, type DayChange } from "@/server/game/rewards";
import { logGameDate, type DayState, type GameDate, type LateNightAnswer } from "@/server/game/gameDay";
import type { Rng } from "@/server/game/quests";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { dealMissingOffers } from "@/server/services/offers";
import { applyQuestProgress, effortPool, planQuestProgress, undoShortQuests } from "@/server/services/questProgress";
import { effectMultiplier, effectSummary, logEarnsEffects, startedBuffs } from "@/server/game/effects";
import { EFFECTS } from "@/server/game/config";
import { effectsAt, loadEffectDay } from "@/server/services/effects";
import { creditAttributes, loadDayPools } from "@/server/services/attributes";
import {
  loadAchievementFacts,
  planAchievements,
  saveAchievements,
  splitLevelEvents,
  takeBackAchievements,
} from "@/server/services/achievements";
import { DAY_CLOCK_SELECT, dayClock, dayState, fillableDates, gameDateFromDb, gameDateToDb } from "@/server/services/day";
import { loadDayRecaps } from "@/server/services/dayRecap";
import { markedDayJustNow } from "@/server/services/streaks";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse, type Tx } from "@/server/services/tx";
import { formatGameDate } from "@/lib/format";
import type {
  EditWarningDetails,
  GameEvent,
  LateNightDetails,
  LogActionResponse,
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
// Each action also recalculates quest progress (services/questProgress.ts): reaching a
// target completes the quest, pays its XP and deals a new offer for the slot, all in the same
// transaction. A correction can also undo a completed quest and take back achievements, each
// with its XP. The player confirms that first.
//
// In the late-night window (docs/DAYS_AND_TIME_ZONES.md, The Game Day) a log needs the
// player's yes or no: yes counts it for the day that just ended. That day's logs stay open
// to corrections until the window ends.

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

/**
 * Settles one game day after a change to its logs and saves the difference: the rewards of
 * the new logs (or of the corrected log and those after it), character XP, skill XP (hidden
 * until the skill is in a slot), which skills have reached Level 1, quest progress and the
 * achievements all of that earns, and the day's attribute credit. Writes an XpLog entry for the XP of each new log (or one for
 * a correction's change), plus one per quest or achievement reward given or taken back.
 * The character level never drops (XP taken back becomes XP owed). A correction that lowers
 * mastery the player can see, undoes a completed quest or takes back an achievement is refused
 * (rolled back) until the player has confirmed it.
 */
export async function settleDay(
  tx: Tx,
  params: {
    character: { id: string; totalXp: number; levelReached: number };
    gameDate: GameDate;
    /** The logs just made, or the correction, with the skill the log trained before it. */
    change: { newLogIds: readonly string[] } | { correctedLogId: string; correctionId: string; previousSkillId: string };
    /** The player has seen what the correction takes away. */
    confirmed: boolean;
    now: Date;
    rng: Rng;
  },
): Promise<GameEvent[]> {
  const { character, gameDate } = params;
  const change: DayChange = params.change;
  const correction = "correctionId" in params.change ? params.change : null;
  const dbDate = gameDateToDb(gameDate);
  // What achievements could already see, so only the ones this edit makes untrue are taken back.
  const factsBefore = correction && (await loadAchievementFacts(tx, character.id));

  const dayLogs = await tx.activityLog.findMany({
    where: { characterId: character.id, gameDate: dbDate },
    orderBy: [{ loggedAt: "asc" }, { id: "asc" }],
    include: {
      activity: {
        select: {
          activityGroup: true,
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
  const pools = await loadDayPools(tx, character.id, gameDate);
  const multipliers = logMultipliers(payOrder(pools.logs, change), pools.optimal);

  // The buffs and debuffs active when each log to pay was made. Logs already paid keep theirs,
  // and Missed Day Entry isn't changed by any.
  const loadedDay = await loadEffectDay(tx, character.id, gameDate);
  const effectDay = { ...loadedDay, logs: payOrder(loadedDay.logs, change) };
  const toPay = logsToPay(dayLogs, change).toPay.filter((l) => l.deletedAt === null && !l.missedDayEntry);
  const effects = new Map(
    toPay.map((l) => {
      const active = effectsAt(effectDay, { at: l.loggedAt, logId: l.id });
      const skill = { skillName: l.activity.skill.name, category: l.activity.category };
      return [l.id, { active, character: effectMultiplier(active, "CHARACTER"), mastery: effectMultiplier(active, skill) }];
    }),
  );
  // The log this action is about: a quest it completes gets the effects that log got.
  const actionLogId = "correctedLogId" in change ? change.correctedLogId : change.newLogIds[change.newLogIds.length - 1];
  const actionEffects = effects.get(actionLogId);

  const recalc = recalculateDay(
    dayLogs.map((l) => ({
      id: l.id,
      activityGroup: l.activity.activityGroup,
      characterXp: l.activity.characterXp,
      skillXp: l.activity.skillXp,
      skillId: l.activity.skillId,
      paidSkillId: l.id === correction?.correctedLogId ? correction.previousSkillId : undefined,
      multiplier: multipliers.get(l.id) ?? 1, // A deleted log has none, and earns nothing.
      characterEffect: effects.get(l.id)?.character,
      masteryEffect: effects.get(l.id)?.mastery,
      deleted: l.deletedAt !== null,
      stored: {
        rewarded: l.rewarded,
        characterXpAwarded: l.characterXpAwarded,
        skillXpAwarded: l.skillXpAwarded,
      },
    })),
    change,
  );

  // Skills whose XP or Level 1 status could have changed: any skill logged that day, slotted
  // or not. A skill's first log gives it its row.
  const skillIds = [
    ...new Set([...dayLogs.map((l) => l.activity.skillId), ...(correction ? [correction.previousSkillId] : [])]),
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
      // Level 1 comes with the skill's earliest remaining log.
      const first = await tx.activityLog.findFirst({
        where: { characterId: character.id, deletedAt: null, activity: { skillId: s.skillId } },
        orderBy: [{ loggedAt: "asc" }, { id: "asc" }],
        select: { loggedAt: true },
      });
      return {
        row: s,
        firstLoggedAt: first?.loggedAt ?? null,
        change: {
          skillId: s.skillId,
          skillName: s.skill.name,
          xpBefore: s.totalXp,
          xpAfter: s.totalXp + (recalc.skillXpDelta.get(s.skillId) ?? 0),
          unlockedBefore: s.firstLoggedAt !== null,
          unlockedAfter: first !== null,
        },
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
        now: params.now,
      })
    : [];

  // Quest progress from the logs, and any quest this action completes. Log XP, quest XP
  // and achievement XP are added together before the level-up check.
  const questPlan = await planQuestProgress(tx, character.id, pools, actionEffects?.character ?? 1);
  // Hidden mastery shows no moments, and losing some gives no warning.
  const skills = skillChanges.map((s) => s.change).filter((s) => slotted.has(s.skillId));

  for (const u of recalc.updates) {
    await tx.activityLog.update({ where: { id: u.id }, data: u.reward });
  }
  for (const l of toPay) {
    const { character: characterEffect, mastery: masteryEffect } = effects.get(l.id)!;
    if (characterEffect !== l.characterEffect || masteryEffect !== l.masteryEffect) {
      await tx.activityLog.update({ where: { id: l.id }, data: { characterEffect, masteryEffect } });
    }
  }
  for (const s of skillChanges) {
    const firstChanged = (s.row.firstLoggedAt?.getTime() ?? null) !== (s.firstLoggedAt?.getTime() ?? null);
    if (s.change.xpAfter !== s.change.xpBefore || firstChanged) {
      await tx.characterSkill.update({
        where: { id: s.row.id },
        data: { totalXp: s.change.xpAfter, firstLoggedAt: s.firstLoggedAt },
      });
    }
  }

  const questEvents = await applyQuestProgress(tx, {
    characterId: character.id,
    plan: questPlan,
    gameDate: dbDate,
    now: params.now,
  });

  // Achievements read what was just saved (quests completed, mastery). Their XP joins the
  // rest before the one level-up check; the level never goes down (XP owed instead).
  const takenBack =
    correction && factsBefore
      ? await takeBackAchievements(tx, {
          characterId: character.id,
          correctionId: correction.correctionId,
          before: factsBefore,
        })
      : [];
  const xpTakenBack = [...undoneQuests, ...takenBack].reduce((sum, r) => sum + r.xpTakenBack, 0);
  const xpBeforeAchievements =
    character.totalXp + recalc.characterXpDelta + questPlan.settlement.totalXp - xpTakenBack;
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
  if (!params.confirmed && (masteryLoss || undoneQuests.length > 0 || takenBack.length > 0)) {
    throw new EditWarning({
      skills: (masteryLoss?.skills ?? []).map(({ skillName, from, to }) => ({ skillName, from, to })),
      quests: undoneQuests.map(({ activityName, xpTakenBack, outcome }) => ({ activityName, xpTakenBack, outcome })),
      achievements: takenBack.map(({ title, xpTakenBack }) => ({ title, xpTakenBack })),
    });
  }
  if (characterXpAfter !== character.totalXp || levelReached !== character.levelReached) {
    await tx.character.update({ where: { id: character.id }, data: { totalXp: characterXpAfter, levelReached } });
  }
  const xpEntries =
    "correctionId" in params.change
      ? [{ sourceType: "LOG_CORRECTION" as const, sourceId: params.change.correctionId, amount: recalc.characterXpDelta, effectMultiplier: actionEffects?.character ?? 1 }]
      : // Only the new logs were worked out, so each one's entry is its own XP.
        recalc.updates.map((u) => ({
          sourceType: "ACTIVITY_LOG" as const,
          sourceId: u.id,
          amount: u.reward.characterXpAwarded,
          effectMultiplier: effects.get(u.id)?.character ?? 1,
        }));
  await tx.xpLog.createMany({
    data: xpEntries
      .filter((e) => e.amount !== 0)
      .map((e) => ({ ...e, characterId: character.id, gameDate: dbDate })),
  });
  const unlocks = splitLevelEvents(
    await saveAchievements(tx, { characterId: character.id, earned: achievements.earned, gameDate: dbDate, now: params.now }),
  );

  const attributeEvents = await creditAttributes(tx, character.id, gameDate);

  // A completed quest's slot gets a new offer, and so does any slot a level-up unlocked.
  const offerEvents = await dealMissingOffers(tx, {
    characterId: character.id,
    level: levelReached,
    alsoSlots: questPlan.settlement.completed.map((q) => q.slotIndex),
    now: params.now,
    rng: params.rng,
  });
  // A buff this new log started. It helps with whatever the player does next.
  const buffEvents =
    correction || !actionEffects
      ? []
      : startedBuffs(
          actionLogId,
          actionEffects.active,
          effectsAt(effectDay, { at: toPay[toPay.length - 1].loggedAt, logId: null }),
        ).map(
          (e): GameEvent => ({
            type: "BUFF_STARTED",
            name: EFFECTS[e.effect].name,
            does: effectSummary(e),
            again: e.again,
            endsAt: e.endsAt && e.endsAt.toISOString(),
          }),
        );
  // Moments in order: quests, their achievements, the level-up and mastery, any
  // level achievement the level-up brought, then attributes.
  const undoneEvents = undoneQuests.map(
    ({ questId, activityName, outcome }): GameEvent => ({ type: "QUEST_UNDONE", questId, activityName, outcome }),
  );
  return [
    ...undoneEvents,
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
      events: outcome.events,
      log: [...today.logs, ...(today.lateNight?.logs ?? [])].find((l) => l.id === outcome.logId) ?? null,
    },
  };
}

/**
 * Logs an activity. The client sends only the activity, the amount (which picks the version
 * when the versions add up) and, in the late-night window, yes or no; the server decides
 * the rest, the date included (EX-STREAK-003).
 */
export function createLog(
  userId: string,
  input: { activityCode: string; amount: number; lateNight?: LateNightAnswer },
  now: Date,
  rng: Rng,
) {
  return runLogAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);

    const [activity] = await activitiesToLog(tx, [input]);

    const date = logGameDate(now, dayClock(character), input.lateNight ?? null);
    if (!date.ok) throw new LateNightQuestion(date.askAbout);
    const { gameDate, lateNight } = date;

    const log = await tx.activityLog.create({
      data: {
        characterId: character.id,
        activityId: activity.id,
        amount: input.amount,
        attribute: activity.attribute,
        gameDate: gameDateToDb(gameDate),
        loggedAt: now,
        // Before the log: the one that reaches Level 2 earns nothing yet.
        earnsEffects: logEarnsEffects({
          level: characterProgress(character.totalXp, character.levelReached).level,
          missedDayEntry: false,
        }),
      },
      select: { id: true },
    });

    const events = await settleDay(tx, {
      character,
      gameDate,
      change: { newLogIds: [log.id] },
      confirmed: true, // A new log never takes anything away.
      now,
      rng,
    });
    // A day's first log means the day will count toward the main streak once it's judged.
    if (await markedDayJustNow(tx, character.id, gameDate)) {
      events.push({ type: "STREAK_DAY_MARKED", gameDate, today: !lateNight });
    }
    return { events, logId: log.id };
  });
}

/**
 * Changes the activity, version or amount of one of today's logs, or deletes it. The day that
 * just ended is open too, while its late-night window lasts. The log keeps its time and game
 * date. When the amount picks the version, it picks it again. Works out that log and the day's
 * later ones again, keeps what changed in the log's history, and asks for confirmation (409
 * EDIT_WARNING) before taking back mastery, a completed quest or an achievement.
 */
export function correctLog(
  userId: string,
  logId: string,
  change: { amount: number; activityCode?: string } | { delete: true },
  confirmed: boolean,
  now: Date,
  rng: Rng,
) {
  return runLogAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);

    // Scoped to the player's own character: someone else's log is "not found".
    const log = await tx.activityLog.findFirst({
      where: { id: logId, characterId: character.id },
      include: { activity: true },
    });
    if (!log) refuse(404, "LOG_NOT_FOUND", "That log wasn't found.");

    const gameDate = gameDateFromDb(log.gameDate);
    const block = correctionBlock(
      { gameDate, deletedAt: log.deletedAt },
      dayState(character, now),
    );
    if (block === "DELETED") refuse(404, "LOG_NOT_FOUND", "That log wasn't found.");
    if (block === "NOT_TODAY") {
      refuse(409, "NOT_TODAY", "Only today's logs can be changed. Earlier days are already written in your chronicle.");
    }

    const edit = "amount" in change ? change : null;
    let version = log.activity;
    if (edit && edit.activityCode !== undefined && edit.activityCode !== log.activity.code) {
      [version] = await activitiesToLog(tx, [{ activityCode: edit.activityCode, amount: edit.amount }]);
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
    if (edit && !newVersion && edit.amount === log.amount) return { events: [], logId: log.id };

    const correction = await tx.logCorrection.create({
      data: {
        logId: log.id,
        oldAmount: log.amount,
        newAmount: edit && edit.amount,
        oldActivityId: newVersion ? log.activityId : null,
        newActivityId: newVersion ? version.id : null,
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
            // The same activity keeps what it built when it was logged (docs/ATTRIBUTES.md).
            attribute: version.activityGroup === log.activity.activityGroup ? log.attribute : version.attribute,
          }
        : { deletedAt: now },
    });

    const events = await settleDay(tx, {
      character,
      gameDate,
      change: { correctedLogId: log.id, correctionId: correction.id, previousSkillId: log.activity.skillId },
      confirmed,
      now,
      rng,
    });
    return { events, logId: edit ? log.id : null };
  });
}

/**
 * The activity version each entry is saved as, in the order given. Refuses the whole list if
 * one activity can't be logged or has a bad amount. The amount decides the version when an
 * activity's versions add up, whatever version the app sent.
 */
export async function activitiesToLog(
  tx: Tx,
  entries: readonly { activityCode: string; amount: number }[],
): Promise<Activity[]> {
  const chosen = await tx.activity.findMany({ where: { code: { in: entries.map((e) => e.activityCode) } } });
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
    ? `That's more than one log can hold (up to ${max}). Split a long session into more than one log.`
    : "Enter an amount above zero.";
}

/**
 * Today's logs (deleted ones left out), oldest first, with the day's recap, plus those of
 * the day that just ended while its late-night window is open. Null if there's no character.
 */
export async function getTodayLogs(userId: string, now: Date): Promise<TodayLogs | null> {
  const character = await prisma.character.findUnique({
    where: { userId },
    select: { id: true, ...DAY_CLOCK_SELECT },
  });
  if (!character) return null;
  const day = dayState(character, now);
  const openDates = day.lateNightDate === null ? [day.gameDate] : [day.gameDate, day.lateNightDate];

  const logs = await prisma.activityLog.findMany({
    where: { characterId: character.id, gameDate: { in: openDates.map(gameDateToDb) }, deletedAt: null },
    orderBy: [{ loggedAt: "asc" }, { id: "asc" }],
    include: LOG_VIEW_INCLUDE,
  });

  const recaps = await loadDayRecaps(character.id, openDates);
  const views = await logViews(logs, day);
  const openDay = (gameDate: GameDate): OpenDay => ({
    gameDate,
    logs: views.filter((l) => l.gameDate === gameDate),
    recap: recaps[openDates.indexOf(gameDate)],
  });

  return {
    ...openDay(day.gameDate),
    lateNight: day.lateNightDate === null ? null : openDay(day.lateNightDate),
    missedDays: await fillableDates(prisma, character.id, now),
  };
}

export const LOG_VIEW_INCLUDE = {
  activity: { include: { skill: { select: { name: true } } } },
} satisfies Prisma.ActivityLogInclude;

type LogRow = Prisma.ActivityLogGetPayload<{ include: typeof LOG_VIEW_INCLUDE }>;

/** One character's logs as the screens show them, at the day state `day`. */
export async function logViews(logs: readonly LogRow[], day: DayState): Promise<LogView[]> {
  const multipliers = new Map<string, number>();
  const dayXp = new Map<GameDate, number>();
  const slots = await prisma.skillSlot.findMany({
    where: { characterId: { in: logs.slice(0, 1).map((l) => l.characterId) } },
    select: { skillId: true },
  });
  const slotted = new Set(slots.map((s) => s.skillId));
  for (const gameDate of new Set(logs.map((l) => gameDateFromDb(l.gameDate)))) {
    const { characterId } = logs[0];
    const pools = await loadDayPools(prisma, characterId, gameDate);
    for (const [id, multiplier] of logMultipliers(pools.logs, pools.optimal)) multipliers.set(id, multiplier);
    const { _sum } = await prisma.activityLog.aggregate({
      where: { characterId, gameDate: gameDateToDb(gameDate), deletedAt: null },
      _sum: { characterXpAwarded: true },
    });
    dayXp.set(gameDate, _sum.characterXpAwarded ?? 0);
  }
  return logs.map((l) =>
    logView(l, {
      day,
      multiplier: multipliers.get(l.id) ?? 1,
      dayCharacterXp: dayXp.get(gameDateFromDb(l.gameDate)) ?? 0,
      masteryShown: slotted.has(l.activity.skillId),
    }),
  );
}

function logView(
  l: LogRow,
  context: { day: DayState; multiplier: number; dayCharacterXp: number; masteryShown: boolean },
): LogView {
  const { day, multiplier, dayCharacterXp, masteryShown } = context;
  const gameDate = gameDateFromDb(l.gameDate);
  const { characterXp, skillXp, activityGroup } = l.activity;
  const limits = rewardLimits({ ...l, characterXp, skillXp, activityGroup, multiplier, masteryShown }, dayCharacterXp);
  const block = correctionBlock({ gameDate, deletedAt: l.deletedAt }, day);
  return {
    id: l.id,
    gameDate,
    activityCode: l.activity.code,
    activityGroup: l.activity.activityGroup,
    activityName: l.activity.name,
    intensity: l.activity.intensity,
    skillName: l.activity.skill.name,
    unit: l.activity.unit,
    amount: l.amount,
    safetyNote: l.activity.safetyNote,
    loggedAt: l.loggedAt.toISOString(),
    rewarded: l.rewarded,
    characterXp: l.characterXpAwarded,
    skillXp: masteryShown ? l.skillXpAwarded : 0,
    reducedPool: limits.reduced ? effortPool(poolOf(l.attribute)) : null,
    capReached: limits.capReached,
    canEdit: block === null,
  };
}
