"use client";

import { formatTimeOfDay } from "@/lib/format";
import { Input } from "./ui";

// The device's time zone and the sleep schedule inputs, shared by character creation and
// the Settings screen. Display only: the server works out the game day.

/** The device's time zone, such as "America/New_York", or null when it can't be read. */
export function detectTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/**
 * Repeats the entered schedule back in words, so a slip like 12:00 PM for midnight is
 * easy to spot.
 */
export function SleepLength({ bedtime, wakeTime }: { bedtime: string; wakeTime: string }) {
  const toMinutes = (v: string) => {
    const [h, m] = v.split(":").map(Number);
    return h * 60 + m;
  };
  if (!/^\d\d:\d\d$/.test(bedtime) || !/^\d\d:\d\d$/.test(wakeTime) || bedtime === wakeTime) return null;
  const minutes = (toMinutes(wakeTime) - toMinutes(bedtime) + 24 * 60) % (24 * 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const length = rest === 0 ? `${hours} hours` : `${hours} hours ${rest} minutes`;
  return (
    <p className="text-sm text-quiet">
      Asleep from {formatTimeOfDay(bedtime)} to {formatTimeOfDay(wakeTime)}: about {length} of rest.
    </p>
  );
}

export function TimeField(props: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <label htmlFor={props.id} className="text-sm">
        {props.label}
      </label>
      <Input
        id={props.id}
        type="time"
        size="sm"
        className="w-full"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </div>
  );
}
