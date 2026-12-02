"use client";

import { formatTimeOfDay } from "@/lib/format";

// Time zone and sleep schedule inputs, shared by character creation and the settings
// editor on the character sheet. Display only: the server works out the game day.

export function detectTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function timeZoneOptions(selected: string): string[] {
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return zones.includes(selected) ? zones : [selected, ...zones];
}

export function TimeZoneSelect(props: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <select
      id={props.id}
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
      className="rounded-lg border border-current/30 bg-background px-3 py-2"
    >
      {timeZoneOptions(props.value).map((z) => (
        <option key={z} value={z}>
          {z.replaceAll("_", " ")}
        </option>
      ))}
    </select>
  );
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
    <p className="text-sm opacity-80">
      Asleep from {formatTimeOfDay(bedtime)} to {formatTimeOfDay(wakeTime)}: about {length} of rest.
    </p>
  );
}

export function TimeField(props: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-1 flex-col gap-1">
      <label htmlFor={props.id} className="text-sm">
        {props.label}
      </label>
      <input
        id={props.id}
        type="time"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className="rounded-lg border border-current/30 bg-transparent px-3 py-2"
      />
    </div>
  );
}
