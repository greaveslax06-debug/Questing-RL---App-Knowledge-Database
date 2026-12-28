import { focusInput } from "@/lib/focus";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { setFocus } from "@/server/services/focus";

// POST: today's focus. Body: { questIds }, which replaces the unfinished ones. An empty list clears
// them, and puts the morning question away. The server sets the day.

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, focusInput);
  if (!parsed.ok) return parsed.response;

  const result = await setFocus(userId, parsed.data.questIds, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
