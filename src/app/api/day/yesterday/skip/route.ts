import { skipYesterdayInput } from "@/lib/logs";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { skipYesterday } from "@/server/services/finishYesterday";

// POST: put the question about yesterday away. Body: { dayId }. The day can still be finished until
// midnight. Returns the updated character and the streak news that waited for the answer. A day
// that can't be finished any more answers 409 DAY_NOT_OPEN.

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, skipYesterdayInput);
  if (!parsed.ok) return parsed.response;

  const result = await skipYesterday(userId, parsed.data.dayId, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
