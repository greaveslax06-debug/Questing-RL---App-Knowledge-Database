import { cardChoiceInput, offerIdParam } from "@/lib/quests";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { pickCard } from "@/server/services/quests";

// POST: pick one card from an open offer. Body: { position }. The card becomes the
// slot's active quest; the other cards are discarded. From Level 10 it can come with an upgrade to
// answer (POST /api/quests/[id]/upgrade), and the quest starts with the answer. Returns the updated character.

export async function POST(request: Request, ctx: RouteContext<"/api/offers/[id]/pick">) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const id = offerIdParam.safeParse((await ctx.params).id);
  if (!id.success) return jsonError(404, "OFFER_NOT_FOUND", "That quest offer isn't open any more.");

  const parsed = await parseBody(request, cardChoiceInput);
  if (!parsed.ok) return parsed.response;

  const result = await pickCard(userId, id.data, parsed.data.position, new Date(), Math.random);
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
