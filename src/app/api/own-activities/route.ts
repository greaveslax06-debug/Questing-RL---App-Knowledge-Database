import { ownActivityInput } from "@/lib/ownActivities";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { createOwnActivity, listOwnActivities } from "@/server/services/ownActivities";

// GET: the activities the player created, for the list in Settings.
// POST: create one. Body: { name, like, difficulty, skillId? }, or { name, skillId } for standard
// amounts. The server works out its XP, amounts and limits, and ignores any that are sent. Returns the
// catalog with the new activity in it.

export async function GET() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const own = await listOwnActivities(userId);
  if (!own) return jsonError(404, "NO_CHARACTER", "Your adventure hasn't begun yet. Create your character first.");
  return Response.json(own);
}

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, ownActivityInput);
  if (!parsed.ok) return parsed.response;

  const result = await createOwnActivity(userId, parsed.data, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
