import { questIdParam, upgradeInput } from "@/lib/quests";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { answerUpgrade } from "@/server/services/quests";

// POST: the answer to the upgrade a pick rolled. Body: { answer: "ACCEPT" | "KEEP" }. Either one
// starts the quest. The server knows what was offered, so the app never names a rarity.

export async function POST(request: Request, { params }: RouteContext<"/api/quests/[id]/upgrade">) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const id = questIdParam.safeParse((await params).id);
  if (!id.success) return jsonError(404, "QUEST_NOT_FOUND", "That quest isn't in your quest log any more.");

  const parsed = await parseBody(request, upgradeInput);
  if (!parsed.ok) return parsed.response;

  const result = await answerUpgrade(userId, id.data, parsed.data.answer, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
