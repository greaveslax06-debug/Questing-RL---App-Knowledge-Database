import { sessionUserId, unauthorized } from "@/server/http";
import { listSkillsByCategory } from "@/server/services/skills";

// GET: the skill catalog by category, for choosing starter skills (and later, new skill slots).

export async function GET() {
  const userId = await sessionUserId();
  if (!userId) return unauthorized();
  return Response.json({ skills: await listSkillsByCategory() });
}
