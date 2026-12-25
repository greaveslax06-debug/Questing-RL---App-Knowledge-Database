import { questIdParam, staleQuestInput } from "@/lib/quests";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { answerStaleQuest } from "@/server/services/quests";

// POST: the answer to "Still on your path?" on a stale quest. Body: { answer: "KEEP" | "SWAP" }.
// Keep starts its 3 days again; Swap works like a drop.

export async function POST(request: Request, { params }: RouteContext<"/api/quests/[id]/stale">) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const id = questIdParam.safeParse((await params).id);
  if (!id.success) return jsonError(404, "QUEST_NOT_FOUND", "That quest isn't in your quest log any more.");

  const parsed = await parseBody(request, staleQuestInput);
  if (!parsed.ok) return parsed.response;

  const result = await answerStaleQuest(userId, id.data, parsed.data.answer, new Date(), Math.random);
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
