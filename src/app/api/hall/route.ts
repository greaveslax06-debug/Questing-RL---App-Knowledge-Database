import type { HallResponse } from "@/lib/types";
import { jsonError, sessionUserId, unauthorized } from "@/server/http";
import { loadHall } from "@/server/services/hall";

// GET: the guild hall as it is today. It takes nothing and saves nothing (EX-HALL-001).

export async function GET() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const hall = await loadHall(userId, new Date());
  if (!hall) return jsonError(404, "NO_CHARACTER", "Your adventure hasn't begun yet. Create your character first.");
  return Response.json({ hall } satisfies HallResponse);
}
