import { fillMissedDayInput } from "@/lib/logs";
import type { MissedDaysResponse } from "@/lib/types";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { fillMissedDay, getMissedDays } from "@/server/services/missedDays";

// Missed Day Entry (R4.4).
//
// GET: the days that can be filled in, newest first, each with an id and the logs it has.
//
// POST: fill one in. Body: { dayId, activities: [{ activityCode, amount }] }, all saved
// together. Returns the updated character, the events to show, what the entry did and the
// days still left. A day that isn't on the list any more answers 409 DAY_NOT_OPEN.

export async function GET() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const days = await getMissedDays(userId, new Date());
  if (!days) return jsonError(404, "NO_CHARACTER", "Your adventure hasn't begun yet. Create your character first.");
  return Response.json({ days } satisfies MissedDaysResponse);
}

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, fillMissedDayInput);
  if (!parsed.ok) return parsed.response;

  const result = await fillMissedDay(userId, parsed.data, new Date(), Math.random);
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response, { status: 201 });
}
