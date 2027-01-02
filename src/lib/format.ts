// Display helpers. Browser-safe; formatting only, no game rules.

import { RARITY_LABELS } from "./quests";
import type { EffortPool, QuestKind, QuestRarity } from "./types";

const UNIT_NAMES: Record<string, [singular: string, plural: string]> = {
  MINUTES: ["minute", "minutes"],
  HOURS: ["hour", "hours"],
  SESSIONS: ["session", "sessions"],
  COUNT: ["time", "times"],
  REPS: ["rep", "reps"],
  PAGES: ["page", "pages"],
  CUPS: ["cup", "cups"],
  DAYS: ["day", "days"],
  // Words an activity counts its times in (shownActivity).
  MEALS: ["meal", "meals"],
  PROBLEMS: ["problem", "problems"],
  WORDS: ["word", "words"],
  SERVINGS: ["serving", "servings"],
};

/** Up to two decimals, so a cup and a quarter reads 1.25. */
function formatNumber(amount: number): string {
  return String(Number(amount.toFixed(2)));
}

/** 30, "MINUTES" -> "30 minutes"; 1, "SESSIONS" -> "1 session". */
export function formatAmount(amount: number, unit: string): string {
  const [one, many] = UNIT_NAMES[unit] ?? [unit.toLowerCase(), unit.toLowerCase()];
  return `${formatNumber(amount)} ${amount === 1 ? one : many}`;
}

/** "Guitar, 30 minutes". */
export function logLine(log: { activityName: string; amount: number; unit: string }): string {
  return `${log.activityName}, ${formatAmount(log.amount, log.unit)}`;
}

/** Attribute points: 1.75 -> "1.8", and a very short log's 0.033 -> "0.03". Never "0" for something. */
export function formatPoints(points: number): string {
  return String(points >= 0.1 ? Number(points.toFixed(1)) : Math.max(0.01, Number(points.toFixed(2))));
}

/** What a log added to its attribute: "Dexterity +1.2". */
export function gainLine({ name, added }: { name: string; added: number }): string {
  return added > 0 ? `${name} +${formatPoints(added)}` : `${name} has done enough for the day`;
}

/** "Gym - Light session" -> "Gym": the activity without its version. */
export function activityBaseName(name: string): string {
  return name.split(" - ")[0];
}

/**
 * An activity as the player sees it (docs/ACTIVITY_CATALOG.md, B-084): its own name, "Run", with
 * the action only when its versions are different ones, "Golf - Driving range". Versions that
 * count something lend its word to the unit: "Home cooking - 2 meals" is Home cooking, in meals.
 */
export function shownActivity(activity: {
  name: string;
  unit: string;
  versionsDifferBy: "AMOUNT" | "KIND";
}): { activityName: string; unit: string } {
  const { name, unit, versionsDifferBy } = activity;
  if (versionsDifferBy === "KIND") return { activityName: name, unit };
  const counted = unit === "COUNT" ? name.match(/ - [\d.]+ ([a-z]+)$/)?.[1] : undefined;
  return { activityName: activityBaseName(name), unit: counted ? `${counted.replace(/s$/, "")}s`.toUpperCase() : unit };
}

/** 45 -> "45 minutes"; 210 -> "3.5 hours". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return formatAmount(minutes, "MINUTES");
  // Rounded first, so 61 minutes reads "1 hour" and not "1.0 hours".
  return formatAmount(Math.round(minutes / 6) / 10, "HOURS");
}

/** Milliseconds left -> "3 h 20 min left", in whole minutes. The last one reads "1 min left". */
export function formatTimeLeft(ms: number): string {
  const minutes = Math.max(1, Math.floor(ms / 60_000));
  const parts = [minutes >= 60 ? `${Math.floor(minutes / 60)} h` : null, minutes % 60 > 0 ? `${minutes % 60} min` : null];
  return `${parts.filter(Boolean).join(" ")} left`;
}

/** 20, 30, "MINUTES" -> "20 of 30 minutes". */
export function formatProgress(progress: number, target: number, unit: string): string {
  return `${formatNumber(progress)} of ${formatAmount(target, unit)}`;
}

/**
 * What a quest says to do, and how much (docs/QUEST_SYSTEM.md, Cards): "Run for 30 minutes", "Water:
 * 6 cups" or "Golf - Driving range for 45 minutes". An action is only its name when it's done
 * once, or when the name says how many.
 */
export function whatToDo(quest: { activityName: string; targetAmount: number; unit: string }): string {
  const { activityName, targetAmount, unit } = quest;
  if (unit === "COUNT" && (targetAmount === 1 || saysNumber(activityName, targetAmount))) return activityName;
  const isTime = unit === "MINUTES" || unit === "HOURS";
  return `${activityName}${isTime ? " for" : ":"} ${formatAmount(targetAmount, unit)}`;
}

/** "Finish three top priorities" already says 3. */
function saysNumber(name: string, amount: number): boolean {
  const word = ({ 2: "two", 3: "three" } as Record<number, string>)[amount];
  return word !== undefined && name.toLowerCase().split(" ").includes(word);
}

/** How often an Elite quest asks for it. Null for a Standard quest, which only asks for the amount. */
export function howOften(quest: { kind: QuestKind; sessions: number | null }): string | null {
  if (quest.kind === "STANDARD") return null;
  if (quest.sessions === null) return "Adds up across days";
  return quest.sessions === 1 ? "In one day" : `${quest.sessions} sessions, one a day`;
}

/** A short line, and the reason that opens behind a tap on it (the Reason component). */
export type LineWithReason = { line: string; why: string };

/** The gentle line for XP that diminishing returns lowered, for a quest or for some of a day's logs. */
export function reducedXp(pool: EffortPool, what: "logs" | "quest"): LineWithReason {
  const tired = pool === "PHYSICAL" ? "body" : "mind";
  return {
    line: `Less XP: your ${tired} needs rest`,
    why: `Your ${tired} has done more than a full day's work, so ${what === "quest" ? "this quest" : "some of these logs"} gave less XP. Rest is part of the journey too.`,
  };
}

/** On a quest card whose load pool is already full today. */
export function fullPool(pool: EffortPool): LineWithReason {
  const tired = pool === "PHYSICAL" ? "body" : "mind";
  return {
    line: "Pays less today",
    why: `Your ${tired} has already done a full day's work, so this quest will pay less today.`,
  };
}

/** Follows a log of an activity with a safety note (docs/ACTIVITY_CATALOG.md, safety_note). */
export const TAKE_CARE_LINE = "Well done, adventurer. Rest up, drink some water and listen to your body.";

/** "Quest", "Elite quest", "Rare quest" or "Epic Elite quest". Common goes without saying. */
export function questKindName({ kind, rarity }: { kind: QuestKind; rarity: QuestRarity }): string {
  const words = [rarity === "COMMON" ? null : RARITY_LABELS[rarity], kind === "ELITE" ? "Elite" : null, "quest"];
  const name = words.filter(Boolean).join(" ");
  return name[0].toUpperCase() + name.slice(1);
}

/** The activities an upgrade added: "with Stretching and Yoga". Null without any. */
export function withRelated(names: readonly string[]): string | null {
  return names.length === 0 ? null : `with ${names.map(activityBaseName).join(" and ")}`;
}

/** "a", "a and b", "a, b and c". */
export function formatList(items: readonly string[]): string {
  return items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** "1 quest completed", "12 quests completed". */
export function formatQuestsCompleted(count: number): string {
  return `${count} ${count === 1 ? "quest" : "quests"} completed`;
}

/** 20, 30 -> "20 / 30", for a quest card's progress pill. */
export function formatFraction(progress: number, target: number): string {
  return `${formatNumber(progress)} / ${formatNumber(target)}`;
}

/**
 * 20, 30, "MINUTES" -> "20 / 30 min", for a quest's row in the quest log. Sessions and things done
 * once or a few times are only counted: "2 / 3".
 */
export function formatCounter(progress: number, target: number, unit: string): string {
  const counter = formatFraction(progress, target);
  if (unit === "SESSIONS" || unit === "COUNT") return counter;
  const short = ({ MINUTES: "min", HOURS: "h" } as Record<string, string>)[unit] ?? unitName(unit);
  return `${counter} ${short}`;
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

/** "2026-12-02" -> "Wednesday". */
export function formatWeekday(gameDate: string): string {
  return formatGameDate(gameDate).split(",")[0];
}

/** "23:00" -> "11:00 PM". */
export function formatTimeOfDay(value: string): string {
  const [h, m] = value.split(":").map(Number);
  const suffix = h < 12 ? "AM" : "PM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** An instant on the device's own clock: "2:30 PM". */
export function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** "America/New_York" -> "America/New York". */
export function formatTimeZone(timeZone: string): string {
  return timeZone.replaceAll("_", " ");
}

/** An ISO instant's calendar date in a named time zone: "Dec 7, 2026". */
export function formatDate(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleDateString("en-US", { timeZone, month: "short", day: "numeric", year: "numeric" });
}
