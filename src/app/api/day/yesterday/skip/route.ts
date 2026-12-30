import { skipYesterdayInput } from "@/lib/logs";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { skipYesterday } from "@/server/services/yesterday";

// POST: "Not now" to the question about yesterday. Body: { dayId }. The day can still be logged to.
// Returns the updated character and the streak news that waited for the answer.

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, skipYesterdayInput);
  if (!parsed.ok) return parsed.response;

  const result = await skipYesterday(userId, parsed.data.dayId, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
