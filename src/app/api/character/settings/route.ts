import { daySettingsInput } from "@/lib/character";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { changeDaySettings } from "@/server/services/settings";

// PATCH: change the time zone and sleep schedule. Body: { timeZone, bedtime, wakeTime }.
// The change waits for the next day change; one change per game day. Returns the
// updated character, with the waiting change in `day.pending`.

export async function PATCH(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, daySettingsInput);
  if (!parsed.ok) return parsed.response;

  const result = await changeDaySettings(userId, parsed.data, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
