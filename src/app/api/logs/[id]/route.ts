import type { NextRequest } from "next/server";
import { z } from "zod";
import { EDIT_CONFIRM_PARAM, correctLogInput } from "@/lib/logs";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { correctLog } from "@/server/services/logs";

// PATCH: change the activity, version, amount or time of one of today's logs.
// Body: { amount, activityCode?, doneAt? }.
// DELETE: delete one of today's logs.
// Until 3:00 AM the logs of the day that just ended can be changed too, and one added to an earlier
// day for 2 hours after it was saved. After that both answer 409 LOG_CLOSED.
// Both answer 409 EDIT_WARNING (with details) if the change would lower a skill's mastery, undo
// a completed quest, lower what one paid, take back an achievement or cost streak days; repeat with ?confirm=true once the player has
// confirmed. The character level never drops, so a log's own XP needs no confirmation.

const logId = z.string().min(1).max(64);

function confirmed(request: NextRequest): boolean {
  return request.nextUrl.searchParams.get(EDIT_CONFIRM_PARAM) === "true";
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

  return respond(await correctLog(userId, id.data, parsed.data, confirmed(request), new Date(), Math.random));
}

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/logs/[id]">) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const id = logId.safeParse((await ctx.params).id);
  if (!id.success) return jsonError(404, "LOG_NOT_FOUND", "That log wasn't found.");

  return respond(await correctLog(userId, id.data, { delete: true }, confirmed(request), new Date(), Math.random));
}
