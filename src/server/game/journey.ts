// The day's journey (docs/LOGOUT_RITUAL.md, MVP: End the Day; R13.7 of docs/IMPLEMENTATION_SPEC.md):
// which day's can be seen, and what each activity of it brought. Pure rules. It only replays what's
// saved, so it earns nothing (EX-HALL-001). lib/journey.ts says how it plays.

import type { AttributeStep } from "@/lib/guildHall";
import { dateEndsAt, shiftGameDate, type GameDate } from "./gameDay";
import { hallOrbs, type Orb } from "./hall";
import { characterProgress } from "./levels";

/** The days that are over, as the journey needs them. */
export type JourneyDays = {
  /** The last ended day with something logged on it, or null. Its journey is the only one that can be seen. */
  lastLogged: GameDate | null;
  /** Whether the player ended it with End the day, which plays the journey itself. */
  endedByPlayer: boolean;
  /** The last day that's over, with or without logs: ended by the player, or closed at 3:00 AM. */
  lastEnded: GameDate;
  /** The last game date a morning opened on a journey. */
  shownOn: GameDate | null;
};

/**
 * Whether the morning opens on the journey of a day that ended by itself (TC-JOURNEY-002). It plays once,
 * right before the login, however many days ago that was.
 */
export function isJourneyDue({ lastLogged, endedByPlayer, shownOn }: JourneyDays, loginDue: boolean): boolean {
  return loginDue && lastLogged !== null && !endedByPlayer && (shownOn === null || shownOn <= lastLogged);
}

/**
 * Whether the hall can show the last journey again. It can until the next day ends. For a day before
 * yesterday, whose journey only played this morning, that's the day it played on.
 */
export function canSeeJourneyAgain({ lastLogged, lastEnded, shownOn }: JourneyDays): boolean {
  if (lastLogged === null) return false;
  return lastLogged === lastEnded || (shownOn !== null && shownOn > lastLogged && shownOn > lastEnded);
}

/**
 * How far into `gameDate` something was done, from 0 at midnight to 1 at the next one. Late-night logs,
 * done after that midnight, are all at 1: they wait at the end of the path.
 */
export function shareOfDay(doneAt: Date, gameDate: GameDate, timeZone: string): number {
  const start = dateEndsAt(shiftGameDate(gameDate, -1), timeZone).getTime();
  const end = dateEndsAt(gameDate, timeZone).getTime();
  return Math.min(1, Math.max(0, (doneAt.getTime() - start) / (end - start)));
}

/**
 * The character level each log brought, from every XP entry in the order it was saved. An entry belongs
 * to the log that caused it, or to none, such as a streak achievement. The level never goes down, so
 * earning back XP that a correction took brings no second level-up.
 */
export function levelsBrought(entries: readonly { logId: string | null; amount: number }[], levelReached: number): Map<string, number> {
  const brought = new Map<string, number>();
  let xp = 0;
  let level = 1;
  for (const { logId, amount } of entries) {
    xp += amount;
    const now = Math.min(levelReached, characterProgress(xp, level).level);
    if (now > level && logId !== null) brought.set(logId, now);
    level = Math.max(level, now);
  }
  return brought;
}

/** An orb on the day's evening, with its step the evening before and whether the day trained it. */
export type JourneyOrb = Orb & { before: AttributeStep; trained: boolean };

/** What the day did to the hall's orbs. An orb the day didn't train already has its new step. */
export function journeyOrbs(
  trained: readonly { attribute: string; gameDate: GameDate; points: number }[],
  gameDate: GameDate,
): { orbs: JourneyOrb[]; balanced: boolean; balancedBefore: boolean } {
  const { orbs: before, balanced: balancedBefore } = hallOrbs(trained, shiftGameDate(gameDate, -1));
  const { orbs, balanced } = hallOrbs(trained, gameDate);
  return {
    orbs: orbs.map((orb, i) => {
      const today = trained.some((t) => t.attribute === orb.attribute && t.gameDate === gameDate && t.points > 0);
      return { ...orb, trained: today, before: today ? before[i].step : orb.step };
    }),
    balanced,
    balancedBefore,
  };
}
