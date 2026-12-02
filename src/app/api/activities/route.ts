import { sessionUserId, unauthorized } from "@/server/http";
import { listActivities } from "@/server/services/activities";

// GET: the activity catalog, for searching.

export async function GET() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  return Response.json({ activities: await listActivities() });
}
