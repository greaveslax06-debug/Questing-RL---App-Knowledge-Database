// What's different about Elite quests: their cards, their 7-day timer, the wait after one is
// completed, and their progress (docs/QUEST_SYSTEM.md, Elite quests). The rest works as it does
// for Standard quests, in quests.ts. Upgrades are in upgrades.ts.

import { ELITE_QUESTS } from "./config";
import { daysBetween, isDateClosed, shiftGameDate, type DayClock, type GameDate } from "./gameDay";
import {
  addUpTo,
  canBeDealt,
  canChangeInto,
  changeCard,
  inDealOrder,
  logCountsToward,
  logsSincePick,
  type CardCandidates,
  type CardSource,
  type ChangeResult,
  type ObjectiveProgress,
  type ProgressLog,
  type QuestActivity,
  type VersionRef,
} from "./quests";

/**
 * How much of an activity an Elite quest asks for: on a number of days (one big session is 1),
 * or once in all, added up across days.
 */
export type EliteTarget = { kind: "SESSIONS"; sessions: number } | { kind: "PROJECT" };

export type EliteActivity = QuestActivity & {
  /** Null when it can't be an Elite quest. */
  eliteTarget: EliteTarget | null;
  /** The activity groups an upgrade can add. */
  relatedActivities: readonly string[];
};

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------

function isEliteQuestActivity(a: EliteActivity): boolean {
  return canChangeInto(a) && a.questKinds.includes("ELITE") && a.eliteTarget !== null;
}

/**
 * The activities each kind of Elite card is dealt from. Goes into dealOffer, dealFreshCards and
 * rerollCard as it is. The sources and the order are a Standard card's (cardCandidates), with
 * these differences:
 * - There's no room check, because the quest runs over 7 days.
 * - An activity has only one Elite version, so other versions never fill an offer.
 * - An attribute or a skill that runs short deals activities that show only on a Standard card
 *   (decided 12/25/2026). Once one of the two is picked, the other can't be.
 */
export function eliteCardCandidates(
  source: CardSource,
  params: {
    catalog: readonly EliteActivity[];
    slottedSkillIds: ReadonlySet<string>;
    /** Activities the player has chosen (chosenGroups). */
    chosen: ReadonlySet<string>;
    /** What the active quests ask for, Standard and Elite. */
    activeQuests: readonly VersionRef[];
    /** Every open card in every slot of each kind, with a changed card's original quest too. */
    openCards: { standard: readonly VersionRef[]; elite: readonly VersionRef[] };
    /** The activity just completed in this slot (justCompletedGroups). */
    justCompleted: readonly string[];
  },
): CardCandidates {
  const { catalog, slottedSkillIds, chosen, activeQuests, openCards } = params;
  const elite = catalog.filter(isEliteQuestActivity);
  const groupsOf = (versions: readonly VersionRef[]) => versions.map((v) => v.activityGroup);
  const inUse = groupsOf([...activeQuests, ...openCards.standard, ...openCards.elite]);

  if (source.kind === "RANDOM") {
    const slottedCategories = new Set(catalog.filter((a) => slottedSkillIds.has(a.skillId)).map((a) => a.category));
    return {
      ...inDealOrder(elite.filter((a) => canBeDealt(a, chosen)), slottedSkillIds, slottedCategories),
      excludedGroups: new Set([...inUse, ...params.justCompleted]),
      xpRange: ELITE_QUESTS,
    };
  }

  const eligible = elite.filter((a) =>
    source.kind === "SKILL" ? a.skillId === source.skillId : a.attribute === source.attribute && canBeDealt(a, chosen),
  );
  const taken = new Set(groupsOf([...activeQuests, ...openCards.elite]));
  return {
    eligible,
    otherVersions: [eligible.filter((a) => !taken.has(a.activityGroup))],
    excludedGroups: new Set(inUse),
    xpRange: ELITE_QUESTS,
    flatXp: source.kind === "SKILL" ? ELITE_QUESTS.flatXp : undefined,
  };
}

/** Whether a skill can offer an Elite quest. Camping has only Elite ones; Sleep has none. */
export function skillHasEliteQuests(catalog: readonly EliteActivity[], skillId: string): boolean {
  return catalog.some((a) => a.skillId === skillId && isEliteQuestActivity(a));
}

/**
 * Changes an Elite card's activity, to any other that can be an Elite quest. Its version and
 * target come from the catalog, so there's nothing else to change. The other rules are a
 * Standard card's (changeCard): pass the activities modified today in either kind of quest, and
 * the other open cards of both kinds.
 */
export function changeEliteCard(
  params: Omit<Parameters<typeof changeCard>[0], "change" | "catalog"> & {
    change: { activityCode: string };
    catalog: readonly EliteActivity[];
  },
): ChangeResult {
  const result = changeCard({
    ...params,
    change: { activityCode: params.change.activityCode },
    catalog: params.catalog.filter((a) => a.questKinds.includes("ELITE")),
  });
  return result.ok && result.modified ? { ...result, xpReward: ELITE_QUESTS.flatXp } : result;
}

// ---------------------------------------------------------------------------
// The timer and the wait
// ---------------------------------------------------------------------------

/**
 * The last game date an Elite quest runs through: picked on a Friday, the next Friday. It's set
 * at the pick and never moves, even if a time zone change skips a date (decided 12/25/2026).
 */
export function eliteEndsOn(pickedOn: GameDate): GameDate {
  return shiftGameDate(pickedOn, ELITE_QUESTS.timerDays);
}

/** Whether an Elite quest's time is up: its last date has closed, at 3:00 AM the next day. */
export function isEliteTimeUp(endsOn: GameDate, now: Date, clock: DayClock): boolean {
  return isDateClosed(endsOn, now, clock);
}

/**
 * The game date a slot gets new Elite cards after its quest ended on `endedOn`: 3 days later for
 * a completed one (Monday to Thursday), the same day for one that was dropped or ran out of time.
 */
export function nextEliteCardsOn(ended: { outcome: "COMPLETED" | "DROPPED" | "EXPIRED"; endedOn: GameDate }): GameDate {
  return ended.outcome === "COMPLETED" ? shiftGameDate(ended.endedOn, ELITE_QUESTS.waitDays) : ended.endedOn;
}

/** The slots still waiting for new cards on `today`, with the date they come, from the completed quests. */
export function waitingEliteSlots(
  completed: readonly { slotIndex: number; nextCardsOn: GameDate | null }[],
  today: GameDate,
): Map<number, GameDate> {
  const waits = new Map<number, GameDate>();
  for (const { slotIndex, nextCardsOn } of completed) {
    if (nextCardsOn !== null && nextCardsOn > today && nextCardsOn > (waits.get(slotIndex) ?? "")) waits.set(slotIndex, nextCardsOn);
  }
  return waits;
}

/** The days left after today. 0 on the last one, and until it closes at 3:00 AM. */
export function eliteDaysLeft(endsOn: GameDate, today: GameDate): number {
  return Math.max(0, daysBetween(today, endsOn));
}

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

/** One thing an Elite quest asks for. An upgrade adds more. */
export type EliteObjective = {
  activity: QuestActivity;
  /** What one session takes in a day, or the whole project. */
  amount: number;
  target: EliteTarget;
};

/** What an Elite quest asks for as it's dealt. */
export function eliteObjective(activity: EliteActivity): EliteObjective {
  if (activity.eliteTarget === null) throw new Error(`${activity.code} can't be an Elite quest`);
  return { activity, amount: activity.defaultAmount, target: activity.eliteTarget };
}

export type EliteObjectiveProgress = ObjectiveProgress & {
  /** What `progress` counts up to: the sessions, or the project's amount. */
  needed: number;
  /** What each day added, oldest first. A day short of a session shows here only. */
  days: { gameDate: GameDate; amount: number }[];
  /** Every log that counts: any for a project, and those of days that made a session. */
  countingLogIds: string[];
};

/**
 * How far an objective is, from the logs made after the pick and for a day the quest still ran.
 * - Sessions: a day counts once its logs reach the amount, and counts once (TC-QUEST-018).
 *   Which logs qualify is the same as for a Standard quest.
 * - A project adds up across days, in any version of its own activity, even where versions
 *   otherwise count separately. Other activities for the same skill don't count (decided
 *   12/25/2026).
 */
export function eliteObjectiveProgress(params: {
  objective: EliteObjective;
  pickedAt: Date;
  pickedOn: GameDate;
  endsOn: GameDate;
  logs: readonly ProgressLog[];
}): EliteObjectiveProgress {
  const { activity, amount, target } = params.objective;
  const isProject = target.kind === "PROJECT";
  const qualifying = logsSincePick(params.logs, params).filter(
    (l) =>
      l.gameDate <= params.endsOn &&
      (isProject ? l.activity.activityGroup === activity.activityGroup : logCountsToward(activity, l.activity)),
  );
  const dates = [...new Set(qualifying.map((l) => l.gameDate))].sort();

  if (isProject) {
    const total = addUpTo(amount, qualifying);
    const counted = new Map(total.contributions.map((c) => [c.logId, c.amountCounted]));
    const days = dates.map((gameDate) => {
      const logs = qualifying.filter((l) => l.gameDate === gameDate);
      return { gameDate, amount: logs.reduce((sum, l) => sum + (counted.get(l.id) ?? 0), 0) };
    });
    return {
      ...total,
      needed: amount,
      days: days.filter((d) => d.amount > 0),
      countingLogIds: qualifying.map((l) => l.id),
    };
  }

  const byDay = dates.map((gameDate) => ({
    gameDate,
    ...addUpTo(amount, qualifying.filter((l) => l.gameDate === gameDate)),
  }));
  const complete = byDay.filter((d) => d.complete);
  const sessions = complete.slice(0, target.sessions);
  const sessionDates = new Set(complete.map((d) => d.gameDate));
  return {
    contributions: sessions.flatMap((d) => d.contributions),
    progress: sessions.length,
    needed: target.sessions,
    complete: sessions.length >= target.sessions,
    days: byDay.map((d) => ({ gameDate: d.gameDate, amount: d.progress })),
    countingLogIds: qualifying.filter((l) => sessionDates.has(l.gameDate)).map((l) => l.id),
  };
}

/**
 * How far an Elite quest is on each of its objectives, in the order given. It's complete when all
 * of them are. One log counts toward every objective it qualifies for.
 */
export function eliteQuestProgress(
  params: Omit<Parameters<typeof eliteObjectiveProgress>[0], "objective"> & { objectives: readonly EliteObjective[] },
): { objectives: EliteObjectiveProgress[]; complete: boolean } {
  const objectives = params.objectives.map((objective) => eliteObjectiveProgress({ ...params, objective }));
  return { objectives, complete: objectives.every((o) => o.complete) };
}
