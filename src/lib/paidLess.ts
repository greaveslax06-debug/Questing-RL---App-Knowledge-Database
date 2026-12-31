import { activityBaseName, formatList, reducedXp, type LineWithReason } from "./format";
import type { LogView } from "./types";

/**
 * Why some of a day's logs gave less XP than usual, in gentle lines for beside the day's XP, each
 * with its reason (docs/ACTIVITY_CATALOG.md, daily limits; docs/QUEST_SYSTEM.md, Diminishing
 * Returns). The server says which logs did.
 */
export function paidLessLines(
  logs: readonly Pick<LogView, "activityName" | "rewardGroup" | "rewarded" | "capReached" | "reducedPool">[],
  { isToday }: { isToday: boolean },
): LineWithReason[] {
  const twice = [...new Set(logs.filter((l) => !l.rewarded).map((l) => activityBaseName(l.activityName)))];
  const pools = [...new Set(logs.flatMap((l) => l.reducedPool ?? []))];
  const lines: LineWithReason[] = [];
  if (twice.length > 0) {
    const names = formatList(twice);
    // The player's own activities share the 2 with what they're like, so another one may have used them.
    const shared = logs.some((l) =>
      logs.some((o) => !l.rewarded && o.rewardGroup === l.rewardGroup && activityBaseName(o.activityName) !== activityBaseName(l.activityName)),
    );
    const orLike = shared ? `, or ones like ${twice.length > 1 ? "them" : "it"}` : "";
    const earned = `You've already earned XP twice ${isToday ? "today" : "that day"} from ${names}${orLike}`;
    lines.push({ line: `${names}: quests only from here`, why: `${earned}, so anything past that goes toward quests.` });
  }
  if (logs.some((l) => l.capReached)) {
    lines.push({
      line: `Activity XP is full for ${isToday ? "today" : "that day"}`,
      why: `You've earned ${isToday ? "today's" : "that day's"} character XP from activities. Quests can still give more.`,
    });
  }
  return [...lines, ...pools.map((pool) => reducedXp(pool, "logs"))];
}
