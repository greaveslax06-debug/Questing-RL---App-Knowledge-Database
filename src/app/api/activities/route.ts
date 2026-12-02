import { sessionUserId, unauthorized } from "@/server/http";
import { listActivities } from "@/server/services/activities";

// GET: the activity catalog, for searching, plus the player's quick picks.

export async function GET() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  return Response.json(await listActivities(userId));
}
