"use client";

import type { ReactNode } from "react";
import { formatTimeZone } from "@/lib/format";
import { withCurrentStreaks } from "@/lib/streaks";
import type { CharacterSheet, GameEvent } from "@/lib/types";
import { AvatarQuestion } from "./AvatarPicker";
import { FocusChooser, useFocusQuestion } from "./DailyFocus";
import { DailyLogin } from "./DailyLogin";
import { useCharacterSheet, useGameState } from "./GameState";
import { MorningJourney } from "./MorningJourney";

import { MomentOverlay } from "./Moments";
import { EliteGuide, QuestGuide } from "./QuestGuide";
import { WaitingRecap, useWaitingRecap } from "./Recap";
import { MorningCheckIn, useMorningCheckIn } from "./SleepCheckIn";
import { YesterdayQuestion } from "./YesterdayQuestion";
import { ErrorNotice, Loading, Notice } from "./ui";

export type SheetUpdate = (sheet: CharacterSheet, events?: GameEvent[]) => void;

/**
 * A screen drawn from the character sheet: Character, Quest log and Settings. Opening any of
 * them loads the sheet, so any of them can be the one that asks about yesterday, then plays the
 * journey of a day that ended by itself, opens the new day on the guild doors and shows its moments, a recap that hasn't been opened yet, the
 * morning check-in, the day's focus, an avatar for a character without one, and the time zone line.
 */
export function SheetScreen(props: {
  /** Shown while the first sheet loads. */
  loading: string;
  /** Shows the walkthrough on modifying and creating quests here, once, after any moments. */
  questGuide?: boolean;
  /** Shows the introduction to Elite quests here, once, after that. */
  eliteGuide?: boolean;
  /**
   * `onUpdate` shows the sheet an action returned, with its moments when given its events.
   * `reload` loads the sheet again, for when it turns out to be out of date.
   * `settled` is false while a question or moment is up, so a screen's own dialog waits its turn.
   */
  children: (sheet: CharacterSheet, onUpdate: SheetUpdate, reload: () => void, settled: boolean) => ReactNode;
}) {
  const { sheet, updateSheet, reload, error, events, clearEvents, newTimeZone } = useCharacterSheet();
  const { journeyOn, beginJourney, journeyOverOn, endJourney, enteredOn, openDoors, begunOn, beginDay } = useGameState();
  const morning = useMorningCheckIn(sheet);
  const recap = useWaitingRecap(sheet?.recaps);
  const focusQuestion = useFocusQuestion(sheet);

  if (error) return <ErrorNotice>{error}</ErrorNotice>;
  if (!sheet) return <Loading>{props.loading}</Loading>;

  // The question about yesterday comes before everything else (docs/LOGOUT_RITUAL.md).
  const asking = sheet.yesterdayQuestion !== null;
  // Opening the doors settles the login for the day, and the screen behind them stays until Begin the day.
  const entered = enteredOn === sheet.gameDate;
  const login = !asking && (sheet.loginDue || entered) && begunOn !== sheet.gameDate;
  const journey =
    login && !entered && (sheet.journeyDue || journeyOn === sheet.gameDate) && journeyOverOn !== sheet.gameDate;
  const waiting = asking || login;
  const showRecap = !waiting && events.length === 0 && recap !== null;
  const quiet = !waiting && events.length === 0 && !showRecap;
  const askFocus = quiet && !morning.open && focusQuestion.asking;
  const askAvatar = quiet && !morning.open && !askFocus && sheet.avatar === null;
  const ready = quiet && !morning.open && !askFocus && !askAvatar;
  const showGuide = ready && props.questGuide === true && sheet.modifyQuests.guideDue;
  const showEliteGuide = ready && !showGuide && props.eliteGuide === true && sheet.eliteGuide !== null;
  const settled = ready && !showGuide && !showEliteGuide;
  return (
    <>
      {sheet.yesterdayQuestion && <YesterdayQuestion yesterday={sheet.yesterdayQuestion} onUpdate={updateSheet} />}
      {journey && (
        <MorningJourney onBegin={() => beginJourney(sheet.gameDate)} onEnd={() => endJourney(sheet.gameDate)} />
      )}
      {login && !journey && (
        <DailyLogin
          sheet={sheet}
          opened={entered}
          onOpen={() => openDoors(sheet.gameDate)}
          onBegin={() => beginDay(sheet.gameDate)}
        />
      )}
      {!waiting && events.length > 0 && (
        <MomentOverlay
          events={withCurrentStreaks(events, [sheet.streak, ...sheet.namedStreaks])}
          character={sheet}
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
      {askAvatar && <AvatarQuestion look={sheet.look} onUpdate={updateSheet} />}
      {showGuide && <QuestGuide xp={sheet.modifyQuests.xp} onDone={updateSheet} />}
      {showEliteGuide && <EliteGuide guide={sheet.eliteGuide!} onDone={updateSheet} />}
      {props.children(sheet, updateSheet, reload, settled)}
    </>
  );
}
