import { jsonError, sessionUserId, unauthorized } from "@/server/http";
import { beginJourney } from "@/server/services/dailyLogin";

// POST: the morning opened on the journey of a day that ended by itself, so it doesn't play by itself
// again (R13.7). No body: the server works out whether one was due, and sets the day. It earns nothing.

export async function POST() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const result = await beginJourney(userId, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result);
}
