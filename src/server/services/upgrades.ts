import "server-only";
import type { Prisma } from "@prisma/client";
import type { ExerciseLimitation } from "@/lib/intake";
import type { QuestRarity } from "@/server/game/config";
import { eliteObjective, type EliteActivity, type EliteObjective } from "@/server/game/elite";
import type { Rng } from "@/server/game/quests";
import type { QuestSlot } from "@/server/game/settle";
import {
  eliteUpgrade,
  pickRelatedActivities,
  rollUpgrade,
  slotRarityCap,
  standardUpgrade,
  type UpgradeRarity,
} from "@/server/game/upgrades";
import { visibleTo } from "@/server/services/catalog";
import { loadChosen, toQuestActivity } from "@/server/services/offers";
import type { Tx } from "@/server/services/tx";

// Quest upgrades (docs/QUEST_SYSTEM.md, Upgrades). The server rolls once, as a card is picked, and
// saves what it offers on the quest. The quest starts when the player answers, so nothing can be
// done toward it while the offer waits (decided 12/26/2026). What the upgrade asks for is worked
// out from the catalog each time, with the slot's cap and the exercise answer as they are then.

type Db = Pick<Tx, "quest" | "activity">;

/** The rarity a slot's upgrades are capped at by the quests dropped or swapped there, or null. */
async function loadSlotCap(db: Db, characterId: string, { kind, slotIndex }: QuestSlot): Promise<QuestRarity | null> {
  const ended = await db.quest.findMany({
    where: { characterId, kind, slotIndex, OR: [{ status: "COMPLETED" }, { capsSlot: true }] },
    select: { status: true, completedAt: true, droppedAt: true, rarity: true },
  });
  return slotRarityCap(
    ended.flatMap(({ status, completedAt, droppedAt, rarity }) => {
      const endedAt = status === "COMPLETED" ? completedAt : droppedAt;
      return endedAt && (status === "COMPLETED" || status === "DROPPED" || status === "SWAPPED")
        ? [{ status, endedAt, rarity }]
        : [];
    }),
  );
}

async function loadCatalog(
  db: Db,
  characterId: string,
): Promise<{ catalog: EliteActivity[]; idByCode: Map<string, string> }> {
  // Stable order, so the rng alone decides the related activities.
  const rows = await db.activity.findMany({
    where: visibleTo(characterId),
    include: { skill: { select: { name: true } } },
    orderBy: { code: "asc" },
  });
  return { catalog: rows.map(toQuestActivity), idByCode: new Map(rows.map((a) => [a.code, a.id])) };
}

type Asked = { activity: EliteActivity; targetAmount: number };

/** What a quest asks for with the best upgrade the player can have, its own activity first, or null. */
function bestUpgrade(params: {
  kind: QuestSlot["kind"];
  rarity: UpgradeRarity;
  asked: Asked;
  related: readonly string[];
  catalog: readonly EliteActivity[];
  cap: QuestRarity | null;
  exerciseLimitation: ExerciseLimitation | null;
}): { rarity: UpgradeRarity; objectives: EliteObjective[] } | null {
  const { kind, asked, ...limits } = params;
  if (kind === "ELITE") {
    // A catalog update can move an Elite quest to another version while an answer waits.
    return asked.activity.eliteTarget === null ? null : eliteUpgrade({ ...limits, activity: asked.activity });
  }
  const upgrade = standardUpgrade({ ...limits, quest: asked });
  if (!upgrade) return null;
  const { rarity, activity, targetAmount } = upgrade;
  // A Standard quest's target is one amount that adds up, like a project's.
  return { rarity, objectives: [{ activity, amount: targetAmount, target: { kind: "PROJECT" } }] };
}

/** An objective's columns. `position` 0 is the quest's own activity. */
export function objectiveColumns({ amount, target }: Pick<EliteObjective, "amount" | "target">, position: number) {
  return { position, targetAmount: amount, sessions: target.kind === "SESSIONS" ? target.sessions : null };
}

/** What a card asks for as it's picked. */
export function pickedObjective(kind: QuestSlot["kind"], { activity, targetAmount }: Asked) {
  return kind === "ELITE" ? eliteObjective(activity) : { amount: targetAmount, target: { kind: "PROJECT" as const } };
}

/**
 * The one roll for a quest being picked, and what to save on it: the upgrade the player is
 * offered, already stepped down to what they can have, or null for none.
 */
export async function rollQuestUpgrade(
  tx: Tx,
  params: {
    characterId: string;
    level: number;
    slot: QuestSlot;
    asked: Asked;
    modified: boolean;
    exerciseLimitation: ExerciseLimitation | null;
    now: Date;
    rng: Rng;
  },
): Promise<{ upgradeOffer: UpgradeRarity; upgradeRelated: string[] } | null> {
  const { characterId, level, slot, asked, modified, exerciseLimitation, now, rng } = params;
  const rarity = rollUpgrade({ level, modified, rng });
  if (!rarity) return null;
  const [{ catalog }, cap] = await Promise.all([loadCatalog(tx, characterId), loadSlotCap(tx, characterId, slot)]);
  let related: string[] = [];
  if (slot.kind === "ELITE") {
    const slots = await tx.skillSlot.findMany({ where: { characterId }, select: { skillId: true } });
    const chosen = await loadChosen(tx, characterId, catalog, new Set(slots.map((s) => s.skillId)), now);
    related = pickRelatedActivities({ activity: asked.activity, rarity, catalog, chosen, rng });
  }
  const upgrade = bestUpgrade({ kind: slot.kind, rarity, asked, related, catalog, cap, exerciseLimitation });
  if (!upgrade) return null;
  return { upgradeOffer: upgrade.rarity, upgradeRelated: related.slice(0, upgrade.objectives.length - 1) };
}

/** A quest whose upgrade is waiting for an answer, as the database has it. */
export type WaitingQuest = QuestSlot & {
  upgradeOffer: QuestRarity | null;
  upgradeRelated: string[];
  objectives: readonly { targetAmount: number; activity: Prisma.ActivityGetPayload<{ include: { skill: { select: { name: true } } } }> }[];
};

/**
 * What a waiting upgrade would make of the quest right now. It can be a lower rarity than was
 * rolled, or null, when the player's exercise answer or the slot's cap has changed since.
 */
export async function waitingUpgrade(
  db: Db,
  params: { characterId: string; exerciseLimitation: ExerciseLimitation | null; quest: WaitingQuest },
): Promise<{
  rarity: UpgradeRarity;
  objectives: (ReturnType<typeof objectiveColumns> & { activityId: string; activity: EliteActivity })[];
} | null> {
  const { characterId, exerciseLimitation, quest } = params;
  const { kind, upgradeOffer, upgradeRelated, objectives } = quest;
  if (upgradeOffer === null || upgradeOffer === "COMMON") return null;
  const [{ catalog, idByCode }, cap] = await Promise.all([loadCatalog(db, characterId), loadSlotCap(db, characterId, quest)]);
  const [{ activity, targetAmount }] = objectives;
  const upgrade = bestUpgrade({
    kind,
    rarity: upgradeOffer,
    asked: { activity: toQuestActivity(activity), targetAmount },
    related: upgradeRelated,
    catalog,
    cap,
    exerciseLimitation,
  });
  return (
    upgrade && {
      rarity: upgrade.rarity,
      objectives: upgrade.objectives.map((o, position) => ({
        ...objectiveColumns(o, position),
        activityId: idByCode.get(o.activity.code)!,
        activity: catalog.find((a) => a.code === o.activity.code)!,
      })),
    }
  );
}
