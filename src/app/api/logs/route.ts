import { createLogInput } from "@/lib/logs";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { createLog } from "@/server/services/logs";

// POST: log an activity. Body: { activityCode, amount }. Returns the updated character,
// today's logs and the events to show (XP gained, level up, new skill...).

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, createLogInput);
  if (!parsed.ok) return parsed.response;

  const result = await createLog(userId, parsed.data, new Date(), Math.random);
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response, { status: 201 });
}
