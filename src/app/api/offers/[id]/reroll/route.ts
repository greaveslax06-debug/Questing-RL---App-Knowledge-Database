import { cardChoiceInput, offerIdParam } from "@/lib/quests";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { rerollOfferCard } from "@/server/services/quests";

// POST: reroll one card of an open offer. Body: { position }. Each slot has 3
// rerolls a game day, for any of its cards; the server deals the new card. Returns the updated character.

export async function POST(request: Request, ctx: RouteContext<"/api/offers/[id]/reroll">) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const id = offerIdParam.safeParse((await ctx.params).id);
  if (!id.success) return jsonError(404, "OFFER_NOT_FOUND", "That quest offer isn't open any more.");

  const parsed = await parseBody(request, cardChoiceInput);
  if (!parsed.ok) return parsed.response;

  const result = await rerollOfferCard(userId, id.data, parsed.data.position, new Date(), Math.random);
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
