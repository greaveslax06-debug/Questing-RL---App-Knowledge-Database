import type { TodayLogs } from "@/lib/types";
import { jsonError, sessionUserId, unauthorized } from "@/server/http";
import { getTodayLogs } from "@/server/services/logs";

// GET: the current game day's logs.

export async function GET() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const today = await getTodayLogs(userId, new Date());
  if (!today) return jsonError(404, "NO_CHARACTER", "Your adventure hasn't begun yet. Create your character first.");
  return Response.json(today satisfies TodayLogs);
}
