import Link from "next/link";
import { formatGameDate } from "@/lib/format";
import { InlineIcon, buttonClass } from "./ui";

/**
 * The way into Missed Day Entry, on the character sheet and in the logout log. Shown only
 * when the server lists days that can be filled in. `from` sends the player back there.
 */
export function MissedDayLink({ days, from }: { days: readonly string[]; from?: "end-day" }) {
  return (
    <div className="flex flex-col gap-1 text-center">
      <Link href={from ? `/missed-day?from=${from}` : "/missed-day"} className={buttonClass("secondary", "md")}>
        <InlineIcon name="candle" />
        Fill in a missed day
      </Link>
      <p className="text-sm text-quiet">
        {days.length === 1
          ? `Did something on ${formatGameDate(days[0])} that isn't here yet? It still counts.`
          : "Did something in the last few days that isn't here yet? It still counts."}
      </p>
    </div>
  );
}
