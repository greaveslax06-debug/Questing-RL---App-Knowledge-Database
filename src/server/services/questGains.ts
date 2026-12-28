import "server-only";
import { prisma } from "@/server/db";
import { ATTRIBUTE_INFO } from "@/server/game/config";
import { attributeGain, masteryGain, questCharacterGains } from "@/server/game/questGains";
import { DAY_CLOCK_SELECT, dayState } from "@/server/services/day";
import { LOG_VIEW_INCLUDE, loadLogContexts, trainedBefore } from "@/server/services/logs";
import type { QuestCompletion } from "@/server/services/questProgress";
import type { Tx } from "@/server/services/tx";
import { artOf } from "@/lib/activityArt";
import type { GameEvent, QuestGains } from "@/lib/types";

// The bars a finished quest's screen fills (R11.4 of docs/IMPLEMENTATION_SPEC.md; rules in game/questGains.ts).
// The character's come from the action itself. Mastery and the attribute are the finishing log's own, as
// its card shows them, so they're read once everything is saved.

/** The finished quests' events, each with the character's bar. Call it once the logs' XP is saved. */
export async function withCharacterGains(
  tx: Tx,
  completions: readonly QuestCompletion[],
  character: { xpAfter: number; levelReached: number },
): Promise<GameEvent[]> {
  if (completions.length === 0) return [];
  const logs = await tx.activityLog.findMany({
    where: { id: { in: completions.map((c) => c.finishedBy) } },
    select: { id: true, characterXpAwarded: true },
  });
  const logXp = new Map(logs.map((l) => [l.id, l.characterXpAwarded]));
  const gains = questCharacterGains({ quests: completions, logXp, ...character });
  return completions.map((c) => ({ ...c, gains: { character: gains.get(c.questId)!, mastery: null, attribute: null } }));
}

/** Adds what the logs that finished quests brought, each log's to the first quest it finished. */
export async function withLogGains(events: readonly GameEvent[], now: Date): Promise<GameEvent[]> {
  const finishedBy = events.flatMap((e) => (e.type === "QUEST_COMPLETED" ? [e.finishedBy] : []));
  if (finishedBy.length === 0) return [...events];
  const logs = await prisma.activityLog.findMany({ where: { id: { in: finishedBy } }, include: LOG_VIEW_INCLUDE });
  const clock = await prisma.character.findUniqueOrThrow({ where: { id: logs[0].characterId }, select: DAY_CLOCK_SELECT });
  const contextOf = await loadLogContexts(logs, dayState(clock, now), now, { addedLate: true });

  const waiting = new Map(
    logs.map((l): [string, Pick<QuestGains, "mastery" | "attribute">] => {
      const { mastery, masteryShown, credit } = contextOf(l);
      const gain = mastery.gains.get(l.id);
      return [
        l.id,
        {
          mastery:
            masteryShown && gain
              ? {
                  ...masteryGain({ before: gain.before.total, after: gain.total, trainedBefore: trainedBefore(l, mastery) }),
                  skillName: l.activity.skill.name,
                  art: artOf({ ...l.activity, attribute: l.attribute }),
                }
              : null,
          attribute:
            credit && l.attribute !== "VIT"
              ? { ...attributeGain(credit), name: ATTRIBUTE_INFO[l.attribute].name, code: l.attribute }
              : null,
        },
      ];
    }),
  );
  return events.map((e) => {
    const brought = e.type === "QUEST_COMPLETED" ? waiting.get(e.finishedBy) : undefined;
    if (e.type !== "QUEST_COMPLETED" || !brought) return e;
    waiting.delete(e.finishedBy);
    return { ...e, gains: { ...e.gains, ...brought } };
  });
}
