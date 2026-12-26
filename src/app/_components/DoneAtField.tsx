"use client";

import { useState } from "react";
import { clockTime, pickedInstant } from "@/lib/doneAt";
import { formatClock, formatGameDate } from "@/lib/format";
import type { OpenDay } from "@/lib/types";
import { TimeField } from "./DayFields";
import { Chip } from "./ui";

// When an activity was done (docs/ACTIVITY_CATALOG.md, Logging Flows), on the log form and when
// editing a log. The server checks the time and works out the day.

/** The time picked, or null while it's left as it was: Now, or a log's own time. */
export type PickedTime = { time: string; at: Date } | null;

type Days = {
  day: OpenDay;
  /** The day that just ended, when a time before midnight can still be picked for it. */
  lateNight: OpenDay | null;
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

export function DoneAtField(props: Days & {
  /** What leaving the time alone means: "Now", or a log's own time. */
  unchanged: string;
  picked: PickedTime;
  /** False when the form is for the day that just ended. */
  isToday: boolean;
  /** The log's own time, when editing one. Another time starts from it. */
  loggedAs?: string;
  disabled: boolean;
  /** When the quest being turned in was picked. Nothing done before that counts toward it. */
  questPickedAt?: string | null;
  onPick: (picked: PickedTime) => void;
}) {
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
  const early = instant !== null && questPickedAt !== null && instant <= new Date(questPickedAt);
  const dayBefore = instant !== null && lateNight !== null && instant < new Date(day.times.startsAt);

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold">When did you finish?</legend>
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
      </div>
      {picked && !disabled && <TimeField id="done-at" label="Finished at" value={picked.time} onChange={pick} />}
      {picked && disabled && instant && <p className="text-sm">Finished at {formatClock(instant.toISOString())}</p>}
      {dayBefore && <p className="text-sm">That counts for {formatGameDate(lateNight.gameDate)}.</p>}
      {early && (
        <p role="status" className="text-sm">
          You picked this quest after that, so this won&apos;t count toward it.
        </p>
      )}
    </fieldset>
  );
}
