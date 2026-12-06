import { createCharacterInput } from "@/lib/character";
import type { CharacterResponse, GameEvent } from "@/lib/types";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { createCharacter, getCharacterSheet } from "@/server/services/character";

// GET: the character sheet. POST: create the character (M3).

export async function GET() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  // The first request of a new game day judges the streak's ended days and returns their moments.
  const events: GameEvent[] = [];
  const character = await getCharacterSheet(userId, new Date(), events);
  if (!character) {
    return jsonError(404, "NO_CHARACTER", "Your adventure hasn't begun yet. Create your character first.");
  }
  return Response.json({ character, events } satisfies CharacterResponse);
}

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, createCharacterInput);
  if (!parsed.ok) return parsed.response;

  const result = await createCharacter(userId, parsed.data, new Date(), Math.random);
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(
    { character: result.character, events: result.events } satisfies CharacterResponse,
    { status: 201 },
  );
}
