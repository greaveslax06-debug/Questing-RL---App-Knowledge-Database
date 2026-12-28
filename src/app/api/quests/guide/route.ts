import { jsonError, sessionUserId, unauthorized } from "@/server/http";
import { finishQuestGuide } from "@/server/services/quests";

// POST: the player finished the walkthrough on modifying and creating quests. No body.

export async function POST() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const result = await finishQuestGuide(userId, "MODIFY", new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
