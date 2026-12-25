import { createQuestInput } from "@/lib/quests";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { createQuestCards } from "@/server/services/quests";

// POST: create a quest from an attribute or a skill. Body: { attribute } or { skillId }. Deals
// its cards for the first open slot, or finds the ones already dealt today. They're in the
// returned character's createdOffers.

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, createQuestInput);
  if (!parsed.ok) return parsed.response;

  const result = await createQuestCards(userId, parsed.data, new Date(), Math.random);
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
