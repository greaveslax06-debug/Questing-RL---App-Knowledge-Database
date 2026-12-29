import { jsonError, sessionUserId, unauthorized } from "@/server/http";
import { beginDay } from "@/server/services/dailyLogin";

// POST: the player began the day from the login screen, so it doesn't show again until the next
// one. No body: the server sets the day. It earns nothing.

export async function POST() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const result = await beginDay(userId, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result);
}
