import { TIME_ZONE_HEADER, createCharacterInput, readDeviceTimeZone } from "@/lib/character";
import type { CharacterResponse, GameEvent } from "@/lib/types";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { createCharacter, getCharacterSheet } from "@/server/services/character";
import { followDeviceTimeZone } from "@/server/services/settings";

// GET: the character sheet. The X-Time-Zone header carries the device's time zone; when it
// differs from the saved one it's saved first, with a TIME_ZONE_CHANGED event.
// POST: create the character (M3).

export async function GET(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const now = new Date();
  const timeZone = readDeviceTimeZone(request.headers.get(TIME_ZONE_HEADER));
  const events: GameEvent[] = timeZone ? await followDeviceTimeZone(userId, timeZone, now) : [];
  // The first request after a day closes judges the streak's closed days and returns their moments.
  const character = await getCharacterSheet(userId, now, events);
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
