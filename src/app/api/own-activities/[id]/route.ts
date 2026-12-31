import type { NextRequest } from "next/server";
import { OWN_CONFIRM_PARAM, ownActivityIdParam, ownActivityInput } from "@/lib/ownActivities";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { changeOwnActivity, deleteOwnActivity } from "@/server/services/ownActivities";

// PATCH: rename one of the player's activities, or change what it's like, its skill or its difficulty.
// The body is the same as for a new one.
// DELETE: hide it and free its place. Its logs stay.
// Both answer 409 OWN_QUEST_WARNING when a quest for it would be dropped; repeat with ?confirm=true
// once the player has confirmed.

type Context = RouteContext<"/api/own-activities/[id]">;

const confirmed = (request: NextRequest) => request.nextUrl.searchParams.get(OWN_CONFIRM_PARAM) === "true";

const notFound = () => jsonError(404, "ACTIVITY_NOT_FOUND", "That activity isn't in your list any more.");

function respond(result: Awaited<ReturnType<typeof changeOwnActivity>>) {
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}

export async function PATCH(request: NextRequest, ctx: Context) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const id = ownActivityIdParam.safeParse((await ctx.params).id);
  if (!id.success) return notFound();

  const parsed = await parseBody(request, ownActivityInput);
  if (!parsed.ok) return parsed.response;
  return respond(await changeOwnActivity(userId, id.data, parsed.data, confirmed(request), new Date(), Math.random));
}

export async function DELETE(request: NextRequest, ctx: Context) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const id = ownActivityIdParam.safeParse((await ctx.params).id);
  if (!id.success) return notFound();
  return respond(await deleteOwnActivity(userId, id.data, confirmed(request), new Date(), Math.random));
}
