import { endDayInput } from "@/lib/logs";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { endDay } from "@/server/services/endDay";

// POST: end the day. Body: { lateNight? }. Returns the updated character, any day-change
// events, the close (XP earned, quests completed, the streak), the guild hall and the day's journey
// (null with nothing logged). The player stays signed in. Between 12:00 and 3:00 AM it answers 409 LATE_NIGHT_ANSWER_NEEDED (with the day to
// ask about) until it's sent again with lateNight YES or NO.

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, endDayInput);
  if (!parsed.ok) return parsed.response;

  const result = await endDay(userId, parsed.data.lateNight ?? null, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message, result.details);
  return Response.json(result.response);
}
