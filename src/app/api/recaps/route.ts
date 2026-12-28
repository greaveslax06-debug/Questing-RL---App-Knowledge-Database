import { closeRecapInput } from "@/lib/recaps";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { closeRecap } from "@/server/services/titles";

// POST: the player closed a recap, so it stops opening by itself. Body: { level }.

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, closeRecapInput);
  if (!parsed.ok) return parsed.response;

  const result = await closeRecap(userId, parsed.data.level, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result);
}
