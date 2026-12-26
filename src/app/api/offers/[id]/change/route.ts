import { cardChangeInput, offerIdParam } from "@/lib/quests";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { changeOfferCard } from "@/server/services/quests";

// POST: change a card's activity, version or target. Body: { position, activityCode,
// targetAmount? }. The server checks it and sets the XP. Returns the updated character.

export async function POST(request: Request, ctx: RouteContext<"/api/offers/[id]/change">) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const id = offerIdParam.safeParse((await ctx.params).id);
  if (!id.success) return jsonError(404, "OFFER_NOT_FOUND", "That quest offer isn't open any more.");

  const parsed = await parseBody(request, cardChangeInput);
  if (!parsed.ok) return parsed.response;

  const { position, ...change } = parsed.data;
  const result = await changeOfferCard(userId, id.data, position, change, new Date(), Math.random);
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
