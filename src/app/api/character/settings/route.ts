import { daySettingsInput } from "@/lib/character";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { changeSleepSchedule } from "@/server/services/settings";

// PATCH: change the sleep schedule. Body: { bedtime, wakeTime }. It applies straight away.
// Returns the updated character and `outcome`: SAVED or NOTHING_CHANGED. The time zone isn't
// set here: it follows the device (GET /api/character).

export async function PATCH(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, daySettingsInput);
  if (!parsed.ok) return parsed.response;

  const result = await changeSleepSchedule(userId, parsed.data, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
