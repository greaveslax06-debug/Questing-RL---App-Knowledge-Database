// The daily focus: up to 3 active quests the player picks for the day (docs/LEVEL_UNLOCKS.md, Daily
// Focus; R10.3 of docs/IMPLEMENTATION_SPEC.md).

import { DAILY_FOCUS } from "./config";
import type { GameDate } from "./gameDay";
import { hasDailyFocus } from "./slots";

export type FocusChoice =
  | { ok: true; questIds: string[] }
  | { ok: false; reason: "LOCKED" | "NOT_A_CHOICE" | "FULL" };

/**
 * The day's focus after the player chose `chosen`, which replaces what they had. The ones already
 * finished today stay and keep their places (decided 12/28/2026). Choosing none clears the rest.
 */
export function chooseFocus(params: {
  level: number;
  chosen: readonly string[];
  /** The active quests that can be chosen now. */
  choices: readonly string[];
  /** Today's focus quests that are finished. */
  finished: readonly string[];
}): FocusChoice {
  const { level, choices, finished } = params;
  if (!hasDailyFocus(level)) return { ok: false, reason: "LOCKED" };
  // One finished since the screen was opened is already in the focus.
  const questIds = [...new Set(params.chosen)].filter((id) => !finished.includes(id));
  if (questIds.some((id) => !choices.includes(id))) return { ok: false, reason: "NOT_A_CHOICE" };
  if (questIds.length + finished.length > DAILY_FOCUS.maxQuests) return { ok: false, reason: "FULL" };
  return { ok: true, questIds };
}

/**
 * Where the morning question stands. It's for the day's first visit from 3:00 AM on, once
 * the question about yesterday is answered:
 * - ASK: from Level 7, with a quest to choose.
 * - SETTLE: there's nothing to ask, and it isn't asked later that day either, so it never interrupts
 *   (decided 12/28/2026). The quest log still offers it.
 * - NOTHING: it's settled, or it isn't time.
 */
export function morningFocus(params: {
  level: number;
  today: GameDate;
  settledOn: GameDate | null;
  /** The check-in is open: it's past 3:00 AM. */
  morning: boolean;
  askingAboutYesterday: boolean;
  choices: number;
}): "ASK" | "SETTLE" | "NOTHING" {
  if (!params.morning || params.askingAboutYesterday || params.settledOn === params.today) return "NOTHING";
  return hasDailyFocus(params.level) && params.choices > 0 ? "ASK" : "SETTLE";
}

/** One thing a quest asks for, with what each day added. */
export type FocusObjective = {
  /** A Standard quest's target, a project's amount, or what one session takes in a day. */
  amount: number;
  /** The sessions asked for, or null when the amount adds up across days. */
  sessions: number | null;
  days: readonly { gameDate: GameDate; amount: number }[];
};

export type FocusResult = {
  /** RESTING is a quest with progress that didn't move that day (decided 12/28/2026). */
  outcome: "FINISHED" | "MOVED" | "RESTING" | "NOT_STARTED";
  /** Where that day left it. For a quest with several objectives in sessions, all of them together. */
  progress: number;
  target: number;
  inSessions: boolean;
  /** The day's part of a session that wasn't finished. */
  partOfSession: { objective: number; amount: number; of: number } | null;
};

function onDay({ amount, sessions, days }: FocusObjective, gameDate: GameDate) {
  const sum = (list: FocusObjective["days"]) => list.reduce((total, d) => total + d.amount, 0);
  const today = sum(days.filter((d) => d.gameDate === gameDate));
  const before = days.filter((d) => d.gameDate < gameDate);
  if (sessions === null) {
    const progress = Math.min(amount, sum(before) + today);
    return { progress, target: amount, moved: progress > Math.min(amount, sum(before)), part: 0 };
  }
  const done = Math.min(sessions, before.filter((d) => d.amount >= amount).length);
  const wanted = done < sessions && today > 0;
  const made = wanted && today >= amount;
  return { progress: done + (made ? 1 : 0), target: sessions, moved: wanted, part: wanted && !made ? today : 0 };
}

/**
 * How a focus quest went on `gameDate`. A log for a later day doesn't change it, even if it finished
 * the quest since. Part of an Elite session counts as moving forward.
 */
export function focusResult(params: {
  /** The quest's own activity first, then the ones an upgrade added. */
  objectives: readonly FocusObjective[];
  /** The game date of the log that finished it, or null while it's active. */
  finishedOn: GameDate | null;
  gameDate: GameDate;
}): FocusResult {
  const { objectives, finishedOn, gameDate } = params;
  const states = objectives.map((o) => onDay(o, gameDate));
  const inSessions = objectives.every((o) => o.sessions !== null);
  const shown = inSessions ? states : states.slice(0, 1);
  const part = states.findIndex((s) => s.part > 0);
  const outcome =
    finishedOn !== null && finishedOn <= gameDate
      ? "FINISHED"
      : states.some((s) => s.moved)
        ? "MOVED"
        : states.some((s) => s.progress > 0)
          ? "RESTING"
          : "NOT_STARTED";
  return {
    outcome,
    progress: shown.reduce((sum, s) => sum + s.progress, 0),
    target: shown.reduce((sum, s) => sum + s.target, 0),
    inSessions,
    partOfSession: part === -1 ? null : { objective: part, amount: states[part].part, of: objectives[part].amount },
  };
}
