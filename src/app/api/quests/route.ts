import type { QuestsResponse } from "@/lib/types";
import { jsonError, sessionUserId, unauthorized } from "@/server/http";
import { getCharacterSheet } from "@/server/services/character";

// GET: the quest log: each Standard slot (its open offer or active quest with progress)
// and the most recent completed quests.

export async function GET() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const sheet = await getCharacterSheet(userId, new Date());
  if (!sheet) return jsonError(404, "NO_CHARACTER", "Your adventure hasn't begun yet. Create your character first.");
  return Response.json({ questSlots: sheet.questSlots, completedQuests: sheet.completedQuests } satisfies QuestsResponse);
}
