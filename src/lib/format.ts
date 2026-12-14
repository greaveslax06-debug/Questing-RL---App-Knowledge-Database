// Display helpers. Browser-safe; formatting only, no game rules.

import type { EffortPool } from "./types";

const UNIT_NAMES: Record<string, [singular: string, plural: string]> = {
  MINUTES: ["minute", "minutes"],
  HOURS: ["hour", "hours"],
  SESSIONS: ["session", "sessions"],
  COUNT: ["time", "times"],
  REPS: ["rep", "reps"],
  PAGES: ["page", "pages"],
  LITERS: ["liter", "liters"],
};

/** Up to two decimals, so a quarter liter reads 0.25. */
function formatNumber(amount: number): string {
  return String(Number(amount.toFixed(2)));
}

/** 30, "MINUTES" -> "30 minutes"; 1, "SESSIONS" -> "1 session". */
export function formatAmount(amount: number, unit: string): string {
  const [one, many] = UNIT_NAMES[unit] ?? [unit.toLowerCase(), unit.toLowerCase()];
  return `${formatNumber(amount)} ${amount === 1 ? one : many}`;
}

/** 45 -> "45 minutes"; 210 -> "3.5 hours". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return formatAmount(minutes, "MINUTES");
  // Rounded first, so 61 minutes reads "1 hour" and not "1.0 hours".
  return formatAmount(Math.round(minutes / 6) / 10, "HOURS");
}

/** 20, 30, "MINUTES" -> "20 of 30 minutes". */
export function formatProgress(progress: number, target: number, unit: string): string {
  return `${formatNumber(progress)} of ${formatAmount(target, unit)}`;
}

/** The gentle line for XP that diminishing returns lowered. `what` is "log" or "quest". */
export function reducedXpLine(pool: EffortPool, what: "log" | "quest"): string {
  const tired = pool === "PHYSICAL" ? "body" : "mind";
  return `Your ${tired} has done more than a full day's work, so this ${what} gave less XP. Rest is part of the journey too.`;
}

/** 20, 30 -> "20 / 30", for a quest card's progress pill. */
export function formatFraction(progress: number, target: number): string {
  return `${formatNumber(progress)} / ${formatNumber(target)}`;
}

/** "MINUTES" -> "minutes": the unit's plural name, for labels. */
export function unitName(unit: string): string {
  return (UNIT_NAMES[unit] ?? [unit.toLowerCase(), unit.toLowerCase()])[1];
}

/** "2026-12-02" -> "Wednesday, December 2". Read as a calendar date, not an instant. */
export function formatGameDate(gameDate: string): string {
  const [y, m, d] = gameDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

/** "23:00" -> "11:00 PM". */
export function formatTimeOfDay(value: string): string {
  const [h, m] = value.split(":").map(Number);
  const suffix = h < 12 ? "AM" : "PM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** "America/New_York" -> "America/New York". */
export function formatTimeZone(timeZone: string): string {
  return timeZone.replaceAll("_", " ");
}

/** An ISO instant's calendar date in a named time zone: "December 7, 2026". */
export function formatDate(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleDateString("en-US", { timeZone, month: "long", day: "numeric", year: "numeric" });
}
