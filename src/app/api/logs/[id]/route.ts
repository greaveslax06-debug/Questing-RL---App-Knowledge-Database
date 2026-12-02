import type { NextRequest } from "next/server";
import { z } from "zod";
import { LEVEL_LOSS_CONFIRM_PARAM, correctLogInput } from "@/lib/logs";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { correctLog } from "@/server/services/logs";

// PATCH: change the amount of one of today's logs. Body: { amount }.
// DELETE: delete one of today's logs.
// Both answer 409 LEVEL_LOSS_WARNING (with details) if the change would take back a
// level; repeat with ?confirmLevelLoss=true once the player has confirmed.

const logId = z.string().min(1).max(64);

function confirmed(request: NextRequest): boolean {
  return request.nextUrl.searchParams.get(LEVEL_LOSS_CONFIRM_PARAM) === "true";
}

function respond(result: Awaited<ReturnType<typeof correctLog>>) {
  if (!result.ok) return jsonError(result.status, result.code, result.message, result.details);
  return Response.json(result.response);
}

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/logs/[id]">) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const id = logId.safeParse((await ctx.params).id);
  if (!id.success) return jsonError(404, "LOG_NOT_FOUND", "That log wasn't found.");

  const parsed = await parseBody(request, correctLogInput);
  if (!parsed.ok) return parsed.response;

  return respond(await correctLog(userId, id.data, { amount: parsed.data.amount }, confirmed(request), new Date(), Math.random));
}

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/logs/[id]">) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const id = logId.safeParse((await ctx.params).id);
  if (!id.success) return jsonError(404, "LOG_NOT_FOUND", "That log wasn't found.");

  return respond(await correctLog(userId, id.data, { delete: true }, confirmed(request), new Date(), Math.random));
}
