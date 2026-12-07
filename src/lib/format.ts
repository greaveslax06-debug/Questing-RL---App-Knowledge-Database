// Display helpers. Browser-safe; formatting only, no game rules.

const UNIT_NAMES: Record<string, [singular: string, plural: string]> = {
  MINUTES: ["minute", "minutes"],
  HOURS: ["hour", "hours"],
  SESSIONS: ["session", "sessions"],
  COUNT: ["time", "times"],
  REPS: ["rep", "reps"],
  PAGES: ["page", "pages"],
  LITERS: ["liter", "liters"],
};

/** 30, "MINUTES" -> "30 minutes"; 1, "SESSIONS" -> "1 session". */
export function formatAmount(amount: number, unit: string): string {
  const [one, many] = UNIT_NAMES[unit] ?? [unit.toLowerCase(), unit.toLowerCase()];
  const shown = Number.isInteger(amount) ? String(amount) : amount.toFixed(1);
  return `${shown} ${amount === 1 ? one : many}`;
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

/** An ISO instant shown in a named time zone: "Thursday, December 3, 3:00 AM". */
export function formatInstant(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleString("en-US", {
    timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** An ISO instant's calendar date in a named time zone: "December 7, 2026". */
export function formatDate(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleDateString("en-US", { timeZone, month: "long", day: "numeric", year: "numeric" });
}
