"use client";

import { useState, type ReactNode } from "react";
import { clockTime, pickedInstant } from "@/lib/doneAt";
import { formatClock, formatGameDate, formatWeekday } from "@/lib/format";
import type { OpenDay, OtherDay } from "@/lib/types";
import { TimeField } from "./DayFields";
import { Chip } from "./ui";

// When an activity was done (docs/ACTIVITY_CATALOG.md, Logging Flows), on the log form and when
// editing a log. The server checks the time and works out the day.

/** The time picked, or null while it's left as it was: Now, or a log's own time. */
export type PickedTime = { time: string; at: Date } | null;

type Day = Pick<OpenDay, "gameDate" | "times">;

type Days = {
  day: Day;
  /** The day that just ended, when a time before midnight can still be picked for it. */
  lateNight: Day | null;
};

/** The instant picked, or null for none. An empty time field is not a time yet. */
export function doneAtOf(picked: PickedTime, { day, lateNight }: Days): Date | null {
  const days = { startsAt: day.times.startsAt, lateNightStartsAt: lateNight && lateNight.times.startsAt };
  return picked && pickedInstant(picked.time, days, picked.at);
}

/** Why a picked time can't be saved, or null. The server has the last word. */
export function timeProblem(picked: PickedTime, days: Days): string | null {
  if (picked === null) return null;
  const instant = doneAtOf(picked, days);
  if (instant === null) return "Enter the time you finished.";
  return instant > new Date() ? "That time hasn't come yet. Pick one that has passed." : null;
}

type DoneAtProps = Days & {
  /** What leaving the time alone means: "Now", "End of the day", or a log's own time. */
  unchanged: string;
  picked: PickedTime;
  /** False when the form is for an earlier day. */
  isToday: boolean;
  /** The log's own time, when editing one. Another time starts from it. */
  loggedAs?: string;
  disabled: boolean;
  /** When the quest being turned in was picked. Nothing done before that counts toward it. */
  questPickedAt?: string | null;
  onPick: (picked: PickedTime) => void;
  /** Lets the player pick an earlier day (docs/LOGOUT_RITUAL.md, Logging for Another Day). */
  anotherDay?: {
    /** The days the server lists, newest first. */
    days: readonly OtherDay[];
    /** Whether the form is for one of them, and which. Null when the one picked isn't listed any more. */
    open: boolean;
    chosen: OtherDay | null;
    /** An earlier day, or null for today again. */
    onDay: (day: OtherDay | null) => void;
  };
};

/** The question, with today's times, or an earlier day and its times once Another day is picked. */
export function DoneAtField(props: DoneAtProps) {
  const { disabled, anotherDay } = props;
  if (!anotherDay || anotherDay.days.length === 0) {
    return (
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">When did you finish?</legend>
        <TimeChoices {...props} />
      </fieldset>
    );
  }
  const { days, open, chosen, onDay } = anotherDay;
  const chip = (
    <Chip selected={open} aria-pressed={open} disabled={disabled} onClick={() => open || onDay(days[0])}>
      Another day
    </Chip>
  );
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-semibold">When did you finish?</legend>
      {!open ? (
        <TimeChoices {...props} more={chip} />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Chip selected={false} aria-pressed={false} disabled={disabled} onClick={() => onDay(null)}>
              Now
            </Chip>
            {chip}
          </div>
          <div role="group" aria-label="Which day?" className="flex flex-wrap gap-2 border-t border-frame pt-3">
            {days.map((d) => (
              <Chip
                key={d.id}
                selected={d.id === chosen?.id}
                aria-pressed={d.id === chosen?.id}
                disabled={disabled}
                onClick={() => onDay(d)}
              >
                {formatWeekday(d.gameDate)}
              </Chip>
            ))}
          </div>
          {chosen && <TimeChoices key={chosen.id} {...props} />}
          <p className="text-sm text-quiet">You can change this for 2 hours.</p>
        </>
      )}
    </fieldset>
  );
}

function TimeChoices(props: DoneAtProps & { more?: ReactNode }) {
  const { day, lateNight, picked, disabled, questPickedAt = null } = props;
  const [openedAt] = useState(() => new Date());
  const word = props.isToday ? "This" : "That";
  const quick = [
    { label: `${word} morning`, at: new Date(day.times.morningAt) },
    { label: `${word} afternoon`, at: new Date(day.times.afternoonAt) },
  ].filter(({ at }) => at <= (picked?.at ?? openedAt));
  const isQuick = quick.some(({ at }) => clockTime(at) === picked?.time);
  const pick = (time: string) => props.onPick({ time, at: new Date() });
  /** Where Another time starts: the log's own time, now, or the end of the day that just ended. */
  const startingTime = () => {
    const from = props.loggedAs ? new Date(props.loggedAs) : new Date();
    const onThisDay = from.toDateString() === new Date(day.times.startsAt).toDateString();
    return onThisDay ? clockTime(from) : "23:59";
  };

  const instant = doneAtOf(picked, { day, lateNight });
  // Left alone, an earlier day's log is at the end of that day.
  const finished = instant ?? (props.anotherDay?.open ? nextMidnight(day.times.startsAt) : null);
  const early = finished !== null && questPickedAt !== null && finished <= new Date(questPickedAt);
  const dayBefore = instant !== null && lateNight !== null && instant < new Date(day.times.startsAt);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Chip selected={picked === null} aria-pressed={picked === null} disabled={disabled} onClick={() => props.onPick(null)}>
          {props.unchanged}
        </Chip>
        {quick.map(({ label, at }) => {
          const selected = clockTime(at) === picked?.time;
          return (
            <Chip key={label} selected={selected} aria-pressed={selected} disabled={disabled} onClick={() => pick(clockTime(at))}>
              {label}
            </Chip>
          );
        })}
        <Chip
          selected={picked !== null && !isQuick}
          aria-pressed={picked !== null && !isQuick}
          disabled={disabled}
          onClick={() => pick(startingTime())}
        >
          Another time
        </Chip>
        {props.more}
      </div>
      {picked && !disabled && <TimeField id="done-at" label="Finished at" value={picked.time} onChange={pick} />}
      {picked && disabled && instant && <p className="text-sm">Finished at {formatClock(instant.toISOString())}</p>}
      {dayBefore && <p className="text-sm">That counts for {formatGameDate(lateNight.gameDate)}.</p>}
      {early && (
        <p role="status" className="text-sm">
          You picked this quest after that, so this won&apos;t count toward it.
        </p>
      )}
    </div>
  );
}

/** The midnight that ends the day that starts at `startsAt`, on this device's clock. */
function nextMidnight(startsAt: string): Date {
  const end = new Date(startsAt);
  end.setHours(24, 0, 0, 0);
  return end;
}
