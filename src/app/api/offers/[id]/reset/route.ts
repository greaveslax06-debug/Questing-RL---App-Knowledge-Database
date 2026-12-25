import { cardChoiceInput, offerIdParam } from "@/lib/quests";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { resetOfferCard } from "@/server/services/quests";

// POST: Reset card. Body: { position }. Brings back the quest and XP the card was dealt with.
// Returns the updated character.

export async function POST(request: Request, ctx: RouteContext<"/api/offers/[id]/reset">) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const id = offerIdParam.safeParse((await ctx.params).id);
  if (!id.success) return jsonError(404, "OFFER_NOT_FOUND", "That quest offer isn't open any more.");

  const parsed = await parseBody(request, cardChoiceInput);
  if (!parsed.ok) return parsed.response;

  const result = await resetOfferCard(userId, id.data, parsed.data.position, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
