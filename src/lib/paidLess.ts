import { activityBaseName, formatList, reducedXp, type LineWithReason } from "./format";
import type { LogView } from "./types";

/**
 * Why some of a day's logs gave less XP than usual, in gentle lines for beside the day's XP, each
 * with its reason (docs/ACTIVITY_CATALOG.md, daily limits; docs/QUEST_SYSTEM.md, Diminishing
 * Returns). The server says which logs did. Without `forQuests` the logs don't count toward
 * quests, so nothing about them is promised.
 */
export function paidLessLines(
  logs: readonly Pick<LogView, "activityName" | "rewarded" | "capReached" | "reducedPool">[],
  { isToday, forQuests }: { isToday: boolean; forQuests: boolean },
): LineWithReason[] {
  const twice = [...new Set(logs.filter((l) => !l.rewarded).map((l) => activityBaseName(l.activityName)))];
  const pools = [...new Set(logs.flatMap((l) => l.reducedPool ?? []))];
  const lines: LineWithReason[] = [];
  if (twice.length > 0) {
    const names = formatList(twice);
    const earned = `You've already earned XP twice ${isToday ? "today" : "that day"} from ${names}`;
    lines.push(
      forQuests
        ? { line: `${names}: quests only from here`, why: `${earned}, so anything past that goes toward quests.` }
        : { line: `${names}: XP is full for that day`, why: `${earned}.` },
    );
  }
  if (logs.some((l) => l.capReached)) {
    lines.push({
      line: `Activity XP is full for ${isToday ? "today" : "that day"}`,
      why: `You've earned ${isToday ? "today's" : "that day's"} character XP from activities.${forQuests ? " Quests can still give more." : ""}`,
    });
  }
  return [...lines, ...pools.map((pool) => reducedXp(pool, "logs"))];
}
