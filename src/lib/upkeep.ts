import { formatGameDate } from "./format";
import type { UpkeepView } from "./types";

/**
 * What a skill or attribute says when it's about to fade, or has (docs/LEVEL_UNLOCKS.md, Skill
 * Upkeep). Always gentle: resting is never a failure. `label` is "Mastery" for a skill, or the
 * attribute's name.
 */
export function upkeepLine(params: { upkeep: UpkeepView; name: string; label: string; level: number; isSleep?: boolean }): string {
  const { name, label, level, isSleep = false } = params;
  const { fadesOn, faded } = params.upkeep;
  if (fadesOn !== null) {
    const practice = isSleep ? "A night of Decent sleep or better" : `Any ${name} log`;
    return `Starts to fade on ${formatGameDate(fadesOn)}. ${practice} before then keeps it strong.`;
  }
  if (faded === null) return "";
  const what = isSleep ? "good nights" : "logs";
  const start = faded.recovering ? "On its way back." : "Resting.";
  return faded.bestLevel > level
    ? `${start} Your best was ${label} ${faded.bestLevel}, and ${what} count double until you're back.`
    : `${start} Your ${what} count double until you're back at your best.`;
}

/** Follows the mastery XP of a log that counted double. */
export const DOUBLED_NOTE = "counts double until it's back at its best";
