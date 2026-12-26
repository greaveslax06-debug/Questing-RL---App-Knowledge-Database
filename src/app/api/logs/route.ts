import { createLogInput } from "@/lib/logs";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { createLog } from "@/server/services/logs";

// POST: log an activity. Body: { activityCode, amount, doneAt?, lateNight? }. Returns the updated
// character, today's logs and the events to show (XP gained, level up, new skill...).
// Between 12:00 and 3:00 AM it answers 409 LATE_NIGHT_ANSWER_NEEDED (with the day to ask
// about) until it's sent again with lateNight YES or NO. A doneAt time answers that itself; one
// in the future or on a closed day is refused.

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, createLogInput);
  if (!parsed.ok) return parsed.response;

  const result = await createLog(userId, parsed.data, new Date(), Math.random);
  if (!result.ok) return jsonError(result.status, result.code, result.message, result.details);
  return Response.json(result.response, { status: 201 });
}
