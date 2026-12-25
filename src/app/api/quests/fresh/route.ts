import { freshQuestsInput } from "@/lib/quests";
import { jsonError, parseBody, sessionUserId, unauthorized } from "@/server/http";
import { answerFreshQuests } from "@/server/services/quests";

// POST: the answer to "Want fresh quests for today?". Body: { answer: "YES" | "NO" }. Yes
// replaces the open cards dealt on an earlier day; No keeps them. Once per game day.

export async function POST(request: Request) {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();

  const parsed = await parseBody(request, freshQuestsInput);
  if (!parsed.ok) return parsed.response;

  const result = await answerFreshQuests(userId, parsed.data.answer, new Date(), Math.random);
  if (!result.ok) return jsonError(result.status, result.code, result.message);
  return Response.json(result.response);
}
