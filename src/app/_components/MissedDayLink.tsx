import Link from "next/link";
import { formatGameDate } from "@/lib/format";
import { InlineIcon, buttonClass } from "./ui";

export const missedDayLine = (days: readonly string[]) =>
  days.length === 1
    ? `Something missing on ${formatGameDate(days[0])}? It still counts.`
    : "Something missing lately? It still counts.";

/**
 * The way into Missed Day Entry from the logout log. Shown only when the server lists days that
 * can be filled in. The character sheet has its own row for it.
 */
export function MissedDayLink({ days }: { days: readonly string[] }) {
  return (
    <div className="flex flex-col gap-1 text-center">
      <Link href="/missed-day?from=end-day" className={buttonClass("secondary", "md")}>
        <InlineIcon name="candle" />
        Fill in a missed day
      </Link>
      <p className="text-sm text-quiet">{missedDayLine(days)}</p>
    </div>
  );
}
