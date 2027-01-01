import { jsonError, sessionUserId, unauthorized } from "@/server/http";
import { beginDay } from "@/server/services/dailyLogin";

// POST: the player opened the guild doors onto the login screen, so they don't show again until the
// next day. No body: the server sets the day. It earns nothing.

export async function POST() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const result = await beginDay(userId, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result);
}
