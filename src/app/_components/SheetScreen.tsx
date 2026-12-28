"use client";

import type { ReactNode } from "react";
import { formatTimeZone } from "@/lib/format";
import { withCurrentStreaks } from "@/lib/streaks";
import type { CharacterSheet, GameEvent } from "@/lib/types";
import { FocusChooser, useFocusQuestion } from "./DailyFocus";
import { useCharacterSheet } from "./GameState";
import { YesterdayQuestion } from "./FinishYesterday";
import { MomentOverlay } from "./Moments";
import { QuestGuide } from "./QuestGuide";
import { WaitingRecap, useWaitingRecap } from "./Recap";
import { MorningCheckIn, useMorningCheckIn } from "./SleepCheckIn";
import { ErrorNotice, Notice } from "./ui";

export type SheetUpdate = (sheet: CharacterSheet, events?: GameEvent[]) => void;

/**
 * A screen drawn from the character sheet: Character, Quest log and Settings. Opening any of
 * them loads the sheet, so any of them can be the one that asks about yesterday, then shows a new
 * day's moments, a recap that hasn't been opened yet, the morning check-in, the day's focus, and the time zone line.
 */
export function SheetScreen(props: {
  /** Shown while the first sheet loads. */
  loading: string;
  /** Shows the walkthrough on modifying and creating quests here, once, after any moments. */
  questGuide?: boolean;
  /**
   * `onUpdate` shows the sheet an action returned, with its moments when given its events.
   * `reload` loads the sheet again, for when it turns out to be out of date.
   * `settled` is false while a question or moment is up, so a screen's own dialog waits its turn.
   */
  children: (sheet: CharacterSheet, onUpdate: SheetUpdate, reload: () => void, settled: boolean) => ReactNode;
}) {
  const { sheet, updateSheet, reload, error, events, clearEvents, newTimeZone } = useCharacterSheet();
  const morning = useMorningCheckIn(sheet);
  const recap = useWaitingRecap(sheet?.recaps);
  const focusQuestion = useFocusQuestion(sheet);

  if (error) return <ErrorNotice>{error}</ErrorNotice>;
  if (!sheet) return <p className="py-12 text-center opacity-60">{props.loading}</p>;

  // The question about yesterday comes before everything else (docs/LOGOUT_RITUAL.md).
  const asking = sheet.yesterday?.askNow === true;
  const showRecap = !asking && events.length === 0 && recap !== null;
  const quiet = !asking && events.length === 0 && !showRecap;
  const askFocus = quiet && !morning.open && focusQuestion.asking;
  const settled = quiet && !morning.open && !askFocus;
  return (
    <>
      {asking && <YesterdayQuestion yesterday={sheet.yesterday!} onUpdate={updateSheet} onGone={reload} />}
      {!asking && events.length > 0 && (
        <MomentOverlay
          events={withCurrentStreaks(events, [sheet.streak, ...sheet.namedStreaks])}
          nextUnlock={sheet.nextUnlock}
          onDone={clearEvents}
        />
      )}
      {showRecap && <WaitingRecap recap={recap} />}
      {newTimeZone && (
        <Notice role="status" tone="plain">
          Your time zone is now {formatTimeZone(newTimeZone)}.
        </Notice>
      )}
      {quiet && <MorningCheckIn sheet={sheet} morning={morning} onUpdate={updateSheet} />}
      {askFocus && (
        <FocusChooser
          sheet={sheet}
          focus={sheet.focus!}
          morning
          onUpdate={updateSheet}
          onClose={() => focusQuestion.setClosedOn(sheet.gameDate)}
          onGone={reload}
        />
      )}
      {props.questGuide && sheet.modifyQuests.guideDue && settled && (
        <QuestGuide xp={sheet.modifyQuests.xp} onDone={updateSheet} />
      )}
      {props.children(sheet, updateSheet, reload, settled)}
    </>
  );
}
