import { sessionUserId, unauthorized } from "@/server/http";
import { listActivities } from "@/server/services/activities";

// GET: the activity catalog with the player's own activities, for searching, plus their quick picks.

export async function GET() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  return Response.json(await listActivities(userId, new Date()));
}
