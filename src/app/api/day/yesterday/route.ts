import { finishYesterdayInput } from "@/lib/logs";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { finishYesterday, getYesterday } from "@/server/services/finishYesterday";

// Finishing yesterday's logout (R9.2), from 3:00 AM until midnight, once.
//
// GET: the day that can still be finished, with its id, recap and logs, or null.
//
// POST: finish it. Body: { dayId, activities: [{ activityCode, amount, doneAt? }] }, all saved
// together; an empty list still finishes the day. Returns the updated character, the events to
// show, the close and the added logs. A day that can't be finished any more answers 409
// DAY_NOT_OPEN.

export async function GET() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const yesterday = await getYesterday(userId, new Date());
  if (!yesterday) return jsonError(404, "NO_CHARACTER", "Your adventure hasn't begun yet. Create your character first.");
  return Response.json(yesterday);
}

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, finishYesterdayInput);
  if (!parsed.ok) return parsed.response;

  const result = await finishYesterday(userId, parsed.data, new Date(), Math.random);
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response, { status: 201 });
}
