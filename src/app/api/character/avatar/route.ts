import { avatarInput } from "@/lib/avatars";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { changeAvatar } from "@/server/services/settings";

// PATCH: choose an avatar, or switch to another, at any time. Body: `{ avatar }`, one of the three.
// Its look follows the character's level and can't be asked for. Returns the updated character.

export async function PATCH(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, avatarInput);
  if (!parsed.ok) return parsed.response;

  const result = await changeAvatar(userId, parsed.data.avatar, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
