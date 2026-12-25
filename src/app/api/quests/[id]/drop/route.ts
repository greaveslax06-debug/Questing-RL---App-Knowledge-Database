import { questIdParam } from "@/lib/quests";
import { jsonError, sessionUserId, unauthorized } from "@/server/http";
import { dropQuest } from "@/server/services/quests";

// POST: drops an active quest. Its progress is lost and its slot gets fresh Random cards. No body.

export async function POST(_request: Request, { params }: RouteContext<"/api/quests/[id]/drop">) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const id = questIdParam.safeParse((await params).id);
  if (!id.success) return jsonError(404, "QUEST_NOT_FOUND", "That quest isn't in your quest log any more.");

  const result = await dropQuest(userId, id.data, new Date(), Math.random);
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
