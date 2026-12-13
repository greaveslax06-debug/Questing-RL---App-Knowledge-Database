import { intakeChangeInput } from "@/lib/intake";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { changeIntakeAnswers } from "@/server/services/settings";

// PATCH: answer the character creation intake (a character made before it), or change
// answers later. Body: any of the answers; null deletes an optional one. Returns the updated
// character and `outcome`: SAVED or NOTHING_CHANGED. The answers themselves come with the
// character sheet (GET /api/character).

export async function PATCH(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, intakeChangeInput);
  if (!parsed.ok) return parsed.response;

  const result = await changeIntakeAnswers(userId, parsed.data, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
