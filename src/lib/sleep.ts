import { z } from "zod";

// The morning sleep check-in (docs/SLEEP_SYSTEM.md, Morning Sleep Check-In).

/** The skill a night's sleep trains. */
export const SLEEP_SKILL = "Sleep";

export const SLEEP_RATINGS = ["ROUGH", "DECENT", "GOOD", "GREAT"] as const;
export type SleepRating = (typeof SLEEP_RATINGS)[number];

export const SLEEP_RATING_LABELS: Record<SleepRating, string> = {
  ROUGH: "Rough",
  DECENT: "Decent",
  GOOD: "Good",
  GREAT: "Great",
};

/** A rating, or putting the morning question away. The server sets the day, so a date is refused (EX-STREAK-003). */
export const sleepCheckInInput = z.union([
  z.strictObject({ rating: z.enum(SLEEP_RATINGS) }),
  z.strictObject({ skip: z.literal(true) }),
]);
