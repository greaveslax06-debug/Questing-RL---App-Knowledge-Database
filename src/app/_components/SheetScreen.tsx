"use client";

import type { ReactNode } from "react";
import { formatTimeZone } from "@/lib/format";
import type { CharacterSheet } from "@/lib/types";
import { useCharacterSheet } from "./GameState";
import { MomentOverlay } from "./Moments";
import { NewDayChoicePanel } from "./NewDayChoicePanel";
import { QuestGuide } from "./QuestGuide";
import { ErrorNotice, Notice } from "./ui";

/**
 * A screen drawn from the character sheet: Character, Quest log and Settings. Opening any of
 * them loads the sheet, so any of them can be the one that shows a new day's moments, the
 * time zone line and, with `newDayChoice`, the new-day choice.
 */
export function SheetScreen(props: {
  /** Shown while the first sheet loads. */
  loading: string;
  /** The new-day choice takes this screen's place while it waits. */
  newDayChoice?: boolean;
  /** Shows the walkthrough on modifying and creating quests here, once, after any moments. */
  questGuide?: boolean;
  /** `reload` loads the sheet again, for when it turns out to be out of date. */
  children: (sheet: CharacterSheet, onUpdate: (sheet: CharacterSheet) => void, reload: () => void) => ReactNode;
}) {
  const { sheet, updateSheet, reload, error, events, clearEvents, newTimeZone } = useCharacterSheet();

  if (error) return <ErrorNotice>{error}</ErrorNotice>;
  if (!sheet) return <p className="py-12 text-center opacity-60">{props.loading}</p>;

  const choosing = props.newDayChoice ? sheet.newDayChoice : null;
  return (
    <>
      {events.length > 0 && <MomentOverlay events={events} nextUnlock={sheet.nextUnlock} onDone={clearEvents} />}
      {newTimeZone && (
        <Notice role="status" tone="plain">
          Your time zone is now {formatTimeZone(newTimeZone)}.
        </Notice>
      )}
      {props.questGuide && sheet.modifyQuests.guideDue && events.length === 0 && !choosing && (
        <QuestGuide xp={sheet.modifyQuests.xp} onDone={updateSheet} />
      )}
      {choosing ? (
        // The new-day choice comes first: keep or swap each unfinished quest.
        <NewDayChoicePanel choice={choosing} onDone={updateSheet} onGone={reload} />
      ) : (
        props.children(sheet, updateSheet, reload)
      )}
    </>
  );
}
