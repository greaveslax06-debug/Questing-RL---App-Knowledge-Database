// Reading the log form's time (docs/ACTIVITY_CATALOG.md, Logging Flows). Browser-safe: it only
// turns what the player picked into an instant on the device's clock. The server decides which
// day that is, and refuses one that isn't open.

/** The time a clock on this device shows, for a time input: "21:05". */
export function clockTime(instant: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(instant.getHours())}:${two(instant.getMinutes())}`;
}

/** The instant a clock shows `time` ("21:05") on the day that starts at `startsAt`, or null for no time. */
export function timeOnDay(startsAt: string, time: string): Date | null {
  const match = /^(\d\d):(\d\d)$/.exec(time);
  if (!match) return null;
  const instant = new Date(startsAt);
  instant.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return instant;
}

/**
 * The instant meant by `time` on the log form. After midnight, a time that hasn't come yet today
 * is one from the day that just ended: 11:00 PM at 1:00 AM.
 */
export function pickedInstant(
  time: string,
  days: { startsAt: string; lateNightStartsAt: string | null },
  now: Date,
): Date | null {
  const instant = timeOnDay(days.startsAt, time);
  if (instant === null || instant <= now || days.lateNightStartsAt === null) return instant;
  return timeOnDay(days.lateNightStartsAt, time);
}
