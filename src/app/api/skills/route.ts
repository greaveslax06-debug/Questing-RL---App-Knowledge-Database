import { sessionUserId, unauthorized } from "@/server/http";
import { listInterests, listSkillsByCategory } from "@/server/services/skills";
import type { SkillsResponse } from "@/lib/types";

// GET: the skill catalog by category, for choosing starter skills and filling skill slots,
// and the interests to pick from at character creation.

export async function GET() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  const [skills, interests] = await Promise.all([listSkillsByCategory(), listInterests()]);
  return Response.json({ skills, interests } satisfies SkillsResponse);
}
