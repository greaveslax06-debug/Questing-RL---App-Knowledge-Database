import { newDayChoiceInput } from "@/lib/quests";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { submitNewDayChoice } from "@/server/services/newDay";

// POST: the new-day choice. Body: { choices: [{ questId, choice: "KEEP" | "SWAP" }] }.
// A quest left out is kept. Swapped slots get a new offer. Once per game day.

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, newDayChoiceInput);
  if (!parsed.ok) return parsed.response;

  const result = await submitNewDayChoice(userId, parsed.data.choices, new Date(), Math.random);
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
