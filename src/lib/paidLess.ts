import { activityBaseName, formatList, reducedXpLine } from "./format";
import type { LogView } from "./types";

/**
 * Why some of a day's logs gave less XP than usual, in gentle lines for beside the day's XP
 * (docs/ACTIVITY_CATALOG.md, daily limits; docs/QUEST_SYSTEM.md, Diminishing Returns). The server says
 * which logs did.
 */
export function paidLessLines(
  logs: readonly Pick<LogView, "activityName" | "rewarded" | "capReached" | "reducedPool">[],
  { isToday, forQuests }: { isToday: boolean; forQuests: boolean },
): string[] {
  const twice = [...new Set(logs.filter((l) => !l.rewarded).map((l) => activityBaseName(l.activityName)))];
  const pools = [...new Set(logs.flatMap((l) => l.reducedPool ?? []))];
  const lines: string[] = [];
  if (twice.length > 0) {
    lines.push(
      `You've already earned XP twice ${isToday ? "today" : "that day"} from ${formatList(twice)}.${
        forQuests ? " Anything past that goes toward quests only." : ""
      }`,
    );
  }
  if (logs.some((l) => l.capReached)) {
    lines.push(
      `You've earned ${isToday ? "today's" : "that day's"} character XP from activities.${forQuests ? " Quests can still give more." : ""}`,
    );
  }
  return [...lines, ...pools.map((pool) => reducedXpLine(pool, "logs"))];
}
