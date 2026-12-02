import { fillSkillSlotInput } from "@/lib/character";
import type { CharacterResponse } from "@/lib/types";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { fillEmptySkillSlot } from "@/server/services/character";

// POST: fill an empty skill slot (a starter slot left empty, or one unlocked by leveling).

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, fillSkillSlotInput);
  if (!parsed.ok) return parsed.response;

  const result = await fillEmptySkillSlot(userId, parsed.data, new Date());
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json({ character: result.character, events: result.events } satisfies CharacterResponse);
}
