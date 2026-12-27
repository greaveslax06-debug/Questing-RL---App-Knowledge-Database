import { z } from "zod";
import type { QuestRarity } from "./types";

// Inputs for the quest offer routes. The client sends only which card; the server
// decides everything else.

/** Body of POST /api/offers/[id]/pick and /reroll. */
export const cardChoiceInput = z.strictObject({
  position: z.number().int().min(0).max(7),
});

/**
 * Body of POST /api/offers/[id]/change: what the card should ask for. Without a target, the
 * version's default fills in. The server checks it and sets the XP itself.
 */
export const cardChangeInput = z.strictObject({
  position: cardChoiceInput.shape.position,
  activityCode: z.string().min(1).max(64),
  targetAmount: z.number().positive().finite().optional(),
});

const questKind = z.enum(["STANDARD", "ELITE"]).default("STANDARD");

/** Body of POST /api/quests/create: the attribute or skill the player tapped, and the kind of quest. */
export const createQuestInput = z.union([
  z.strictObject({ attribute: z.enum(["STR", "END", "DEX", "KNO", "FOC", "CHA"]), kind: questKind }),
  z.strictObject({ skillId: z.string().min(1).max(64), kind: questKind }),
]);
export type CreateQuestInput = z.infer<typeof createQuestInput>;

/** The link that creates a quest from an attribute or a skill: /create-quest?skill=...&kind=ELITE */
export function createQuestHref(source: { kind: "ATTRIBUTE" | "SKILL"; id: string }, questKind: CreateQuestInput["kind"]): string {
  const params = new URLSearchParams({ [source.kind === "SKILL" ? "skill" : "attribute"]: source.id, kind: questKind });
  return `/create-quest?${params.toString()}`;
}

/** Reads that link, for a Standard quest when it names no kind. Null when it names neither source. */
export function readCreateQuest(params: URLSearchParams): CreateQuestInput | null {
  const kind = params.get("kind") ?? undefined;
  const parsed = createQuestInput.safeParse(
    params.has("skill") ? { skillId: params.get("skill"), kind } : { attribute: params.get("attribute"), kind },
  );
  return parsed.success ? parsed.data : null;
}

export const RARITY_LABELS: Record<QuestRarity, string> = {
  COMMON: "Common",
  UNCOMMON: "Uncommon",
  RARE: "Rare",
  EPIC: "Epic",
};

/** Why a card on show can't be picked. */
export type PickBlock = "ACTIVITY_IN_USE" | "SEALED" | "ALREADY_MODIFIED_TODAY";

/** What the card says about it, and the server when a pick is sent anyway. */
export const PICK_BLOCK_LINES: Record<PickBlock, string> = {
  ACTIVITY_IN_USE: "You're already on a quest for this activity. Finish or drop that one first, then this card can be yours.",
  SEALED:
    "Your body comes first, adventurer. This heavy trial stays sealed for now. Reroll it, change it to something lighter, or update your answer in Settings.",
  ALREADY_MODIFIED_TODAY: "You've already shaped a quest from this activity today. Choose another, or come back tomorrow.",
};

/** Body of POST /api/quests/fresh: the answer to "Want fresh quests for today?". */
export const freshQuestsInput = z.strictObject({ answer: z.enum(["YES", "NO"]) });

/** Offer ids (an unknown id answers "not found"). */
export const offerIdParam = z.string().min(1).max(64);

/** Quest ids (an unknown id answers "not found"). */
export const questIdParam = z.string().min(1).max(64);

/** Body of POST /api/quests/[id]/upgrade: the answer to an upgrade, which starts the quest. */
export const upgradeInput = z.strictObject({ answer: z.enum(["ACCEPT", "KEEP"]) });

/** Body of POST /api/quests/[id]/stale: the answer to "Still on your path?". */
export const staleQuestInput = z.strictObject({ answer: z.enum(["KEEP", "SWAP"]) });
