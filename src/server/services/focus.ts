import "server-only";
import { prisma } from "@/server/db";
import { DAILY_FOCUS } from "@/server/game/config";
import { chooseFocus, focusResult, morningFocus, type FocusObjective } from "@/server/game/focus";
import type { GameDate } from "@/server/game/gameDay";
import { characterProgress } from "@/server/game/levels";
import { isCheckInOpen } from "@/server/game/sleep";
import { hasDailyFocus } from "@/server/game/slots";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { dayClock, dayState, gameDateFromDb, gameDateToDb, type DayClockRow } from "@/server/services/day";
import { OBJECTIVE_ORDER } from "@/server/services/offers";
import { QUEST_INCLUDE, eliteQuestStates } from "@/server/services/questProgress";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse, type Tx } from "@/server/services/tx";
import { artOf } from "@/lib/activityArt";
import { shownActivity } from "@/lib/format";
import type { CharacterResponse, DayRecapView, FocusView, GameEvent } from "@/lib/types";
import type { Prisma } from "@prisma/client";

// The daily focus (docs/LEVEL_UNLOCKS.md, R10.3 of docs/IMPLEMENTATION_SPEC.md): up to 3 active quests
// chosen for a game day. It pays nothing and changes nothing about the quests. Dropping or swapping
// a quest takes it out of the focus, because only active and completed ones are read.

const IN_FOCUS = { status: { in: ["ACTIVE", "COMPLETED"] } } satisfies Prisma.QuestWhereInput;

type FocusableQuest = { id: string; kind: "STANDARD" | "ELITE"; upgradeOffer: string | null; endsOn: Date | null };

/** The active quests that can be chosen: ones that have started, and that today's logs can move. */
function focusChoices(active: readonly FocusableQuest[], today: GameDate): string[] {
  const timeIsUp = (q: FocusableQuest) => q.kind === "ELITE" && q.endsOn !== null && gameDateFromDb(q.endsOn) < today;
  return active.filter((q) => q.upgradeOffer === null && !timeIsUp(q)).map((q) => q.id);
}

/**
 * Today's focus for the character sheet, or null below Level 7. At the day's first visit with
 * nothing to ask about, it settles the morning question, so it doesn't come up later that day.
 */
export async function loadFocus(
  character: DayClockRow & { id: string; focusSettledOn: Date | null; quests: readonly FocusableQuest[] },
  params: { level: number; now: Date; askingAboutYesterday: boolean },
): Promise<FocusView | null> {
  const { level, now, askingAboutYesterday } = params;
  const today = dayState(character, now).gameDate;
  const choices = focusChoices(character.quests, today);
  const question = morningFocus({
    level,
    today,
    settledOn: character.focusSettledOn && gameDateFromDb(character.focusSettledOn),
    morning: isCheckInOpen(now, dayClock(character)),
    askingAboutYesterday,
    choices: choices.length,
  });
  if (question === "SETTLE") {
    await prisma.character.update({ where: { id: character.id }, data: { focusSettledOn: gameDateToDb(today) } });
  }
  if (!hasDailyFocus(level)) return null;

  const rows = await prisma.focusQuest.findMany({
    where: { characterId: character.id, gameDate: gameDateToDb(today), quest: IN_FOCUS },
    orderBy: [{ quest: { kind: "asc" } }, { quest: { slotIndex: "asc" } }],
    select: {
      quest: {
        select: {
          id: true,
          kind: true,
          rarity: true,
          status: true,
          objectives: {
            orderBy: OBJECTIVE_ORDER,
            take: 1,
            select: { activity: { select: { name: true, unit: true, versionsDifferBy: true, activityGroup: true, likeGroup: true, specialization: true, attribute: true } } },
          },
        },
      },
    },
  });
  const quests = rows.map((r) => r.quest);
  return {
    askNow: question === "ASK",
    max: DAILY_FOCUS.maxQuests,
    active: quests.filter((q) => q.status === "ACTIVE").map((q) => q.id),
    choices,
    finished: quests
      .filter((q) => q.status === "COMPLETED")
      .map(({ id, kind, rarity, objectives }) => ({
        id,
        kind,
        rarity,
        art: artOf(objectives[0].activity),
        activityName: shownActivity(objectives[0].activity).activityName,
      })),
  };
}

/** Sets today's focus to these quests, beside the ones already finished. None clears it. */
export async function setFocus(
  userId: string,
  questIds: readonly string[],
  now: Date,
): Promise<{ ok: true; response: CharacterResponse } | ServiceError> {
  try {
    await prisma.$transaction((tx) => saveFocus(tx, userId, questIds, now), TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }
  const events: GameEvent[] = [];
  const character = await getCharacterSheet(userId, now, events);
  if (!character) throw new Error("Character missing after setting the focus");
  return { ok: true, response: { character, events } };
}

async function saveFocus(tx: Tx, userId: string, chosen: readonly string[], now: Date): Promise<void> {
  const character = await lockCharacter(tx, userId);
  const characterId = character.id;
  const today = dayState(character, now).gameDate;
  const gameDate = gameDateToDb(today);
  const [active, finished] = await Promise.all([
    tx.quest.findMany({
      where: { characterId, status: "ACTIVE" },
      select: { id: true, kind: true, upgradeOffer: true, endsOn: true },
    }),
    tx.focusQuest.findMany({
      where: { characterId, gameDate, quest: { status: "COMPLETED" } },
      select: { questId: true },
    }),
  ]);
  const result = chooseFocus({
    level: characterProgress(character.totalXp, character.levelReached).level,
    chosen,
    choices: focusChoices(active, today),
    finished: finished.map((f) => f.questId),
  });
  if (!result.ok) {
    if (result.reason === "LOCKED") refuse(409, "FOCUS_LOCKED", `The daily focus opens at Level ${DAILY_FOCUS.fromLevel}.`);
    if (result.reason === "FULL") {
      refuse(409, "FOCUS_FULL", `A day's focus holds ${DAILY_FOCUS.maxQuests} quests. Set one aside to choose another.`);
    }
    refuse(404, "QUEST_NOT_FOUND", "One of those quests can't be in today's focus any more. Choose again.");
  }

  await tx.focusQuest.deleteMany({ where: { characterId, gameDate, quest: { status: { not: "COMPLETED" } } } });
  await tx.focusQuest.createMany({ data: result.questIds.map((questId) => ({ characterId, gameDate, questId })) });
  // Clearing it before 3:00 AM leaves the morning question to come.
  if (result.questIds.length > 0 || isCheckInOpen(now, dayClock(character))) {
    await tx.character.update({ where: { id: characterId }, data: { focusSettledOn: gameDate } });
  }
}

/** How each day's focus quests went, for the day recaps, in the order of `dates`. */
export async function loadFocusResults(characterId: string, dates: readonly GameDate[]): Promise<DayRecapView["focus"][]> {
  const rows = await prisma.focusQuest.findMany({
    where: { characterId, gameDate: { in: dates.map(gameDateToDb) }, quest: IN_FOCUS },
    orderBy: [{ quest: { kind: "asc" } }, { quest: { slotIndex: "asc" } }],
    select: { gameDate: true, quest: { include: { ...QUEST_INCLUDE, finishedBy: { select: { gameDate: true } } } } },
  });
  if (rows.length === 0) return dates.map(() => []);

  const quests = [...new Map(rows.map((r) => [r.quest.id, r.quest])).values()];
  const elite = await eliteQuestStates(prisma, characterId, quests.filter((q) => q.kind === "ELITE"));
  const standardLogs = await prisma.activityLog.findMany({
    where: { id: { in: quests.filter((q) => q.kind === "STANDARD").flatMap((q) => q.objectives[0].progress.map((p) => p.logId)) } },
    select: { id: true, gameDate: true },
  });
  const dateOf = new Map(standardLogs.map((l) => [l.id, gameDateFromDb(l.gameDate)]));

  return dates.map((gameDate) =>
    rows
      .filter((r) => gameDateFromDb(r.gameDate) === gameDate)
      .map(({ quest }) => {
        const objectives = quest.objectives.map((o, i): FocusObjective => ({
          amount: o.targetAmount,
          sessions: o.sessions,
          days:
            elite.get(quest.id)?.[i].days ??
            o.progress.map((p) => ({ gameDate: dateOf.get(p.logId)!, amount: p.amountCounted })),
        }));
        const finishedOn = quest.status !== "COMPLETED" ? null : quest.finishedBy ? gameDateFromDb(quest.finishedBy.gameDate) : gameDate;
        const { inSessions, partOfSession, ...result } = focusResult({ objectives, finishedOn, gameDate });
        const { activityName, unit } = shownActivity(quest.objectives[0].activity);
        return {
          id: quest.id,
          activityName,
          ...result,
          unit: inSessions ? "SESSIONS" : unit,
          partOfSession: partOfSession && {
            amount: partOfSession.amount,
            of: partOfSession.of,
            unit: shownActivity(quest.objectives[partOfSession.objective].activity).unit,
          },
        };
      }),
  );
}
