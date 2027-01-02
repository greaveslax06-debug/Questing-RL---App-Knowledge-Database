import type { HallResponse } from "@/lib/types";
import { jsonError, sessionUserId, unauthorized } from "@/server/http";
import { loadHall } from "@/server/services/hall";
import { loadLastJourney } from "@/server/services/journey";

// GET: the guild hall as it is today, and the last day's journey while it can be seen (R13.7). It takes
// nothing and saves nothing (EX-HALL-001).

export async function GET() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const now = new Date();
  const [hall, journey] = await Promise.all([loadHall(userId, now), loadLastJourney(userId, now)]);
  if (!hall) return jsonError(404, "NO_CHARACTER", "Your adventure hasn't begun yet. Create your character first.");
  return Response.json({ hall, journey } satisfies HallResponse);
}
