import { sleepCheckInInput } from "@/lib/sleep";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { checkIn, skipCheckIn } from "@/server/services/sleep";

// POST: the morning sleep check-in. Body: { rating } (ROUGH, DECENT, GOOD or GREAT), also to
// change today's, or { skip: true } to put the morning question away. The server sets the day.

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, sleepCheckInInput);
  if (!parsed.ok) return parsed.response;

  const now = new Date();
  const result =
    "rating" in parsed.data ? await checkIn(userId, parsed.data.rating, now, Math.random) : await skipCheckIn(userId, now);
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
