"use client";

import type { ReactNode } from "react";
import { formatTimeZone } from "@/lib/format";
import type { CharacterSheet, GameEvent } from "@/lib/types";
import { useCharacterSheet } from "./GameState";
import { MomentOverlay } from "./Moments";
import { QuestGuide } from "./QuestGuide";
import { MorningCheckIn } from "./SleepCheckIn";
import { ErrorNotice, Notice } from "./ui";

export type SheetUpdate = (sheet: CharacterSheet, events?: GameEvent[]) => void;

/**
 * A screen drawn from the character sheet: Character, Quest log and Settings. Opening any of
 * them loads the sheet, so any of them can be the one that shows a new day's moments, the
 * morning check-in after them, and the time zone line.
 */
export function SheetScreen(props: {
  /** Shown while the first sheet loads. */
  loading: string;
  /** Shows the walkthrough on modifying and creating quests here, once, after any moments. */
  questGuide?: boolean;
  /**
   * `onUpdate` shows the sheet an action returned, with its moments when given its events.
   * `reload` loads the sheet again, for when it turns out to be out of date.
   */
  children: (sheet: CharacterSheet, onUpdate: SheetUpdate, reload: () => void) => ReactNode;
}) {
  const { sheet, updateSheet, reload, error, events, clearEvents, newTimeZone } = useCharacterSheet();

  if (error) return <ErrorNotice>{error}</ErrorNotice>;
  if (!sheet) return <p className="py-12 text-center opacity-60">{props.loading}</p>;

  return (
    <>
      {events.length > 0 && <MomentOverlay events={events} nextUnlock={sheet.nextUnlock} onDone={clearEvents} />}
      {newTimeZone && (
        <Notice role="status" tone="plain">
          Your time zone is now {formatTimeZone(newTimeZone)}.
        </Notice>
      )}
      {events.length === 0 && <MorningCheckIn sheet={sheet} onUpdate={updateSheet} />}
      {props.questGuide && sheet.modifyQuests.guideDue && events.length === 0 && !sheet.sleepCheckIn?.askNow && (
        <QuestGuide xp={sheet.modifyQuests.xp} onDone={updateSheet} />
      )}
      {props.children(sheet, updateSheet, reload)}
    </>
  );
}
