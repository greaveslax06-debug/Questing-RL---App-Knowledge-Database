import { daySettingsInput } from "@/lib/character";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { cancelDaySettingsChange, changeDaySettings } from "@/server/services/settings";

// PATCH: change the time zone and sleep schedule. Body: { timeZone, bedtime, wakeTime }.
// The change waits for the next day change; while it waits, saving again replaces it.
// DELETE: cancel the waiting change. Both return the updated character, with the waiting
// change in `day.pending`, and `outcome`: SCHEDULED, REPLACED, CANCELLED or NOTHING_CHANGED.

export async function PATCH(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, daySettingsInput);
  if (!parsed.ok) return parsed.response;

  const result = await changeDaySettings(userId, parsed.data, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}

export async function DELETE() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const result = await cancelDaySettingsChange(userId, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
