import "server-only";
import { prisma } from "@/server/db";
import { openCodexEntries } from "@/server/game/slots";
import type { GameEvent } from "@/lib/types";

/**
 * Shows once that Kren's Codex is open (docs/LEVEL_UNLOCKS.md, R10.5). A level-up in `events` that
 * opens it already does. Otherwise the character was past that level when the Codex went live, and
 * gets its own moment, once the question about yesterday is settled (decided 12/28/2026).
 */
export async function settleCodex(params: {
  characterId: string;
  level: number;
  shownAt: Date | null;
  askingAboutYesterday: boolean;
  events: readonly GameEvent[];
  now: Date;
}): Promise<GameEvent[]> {
  const [first, ...others] = openCodexEntries(params.level);
  if (!first || params.shownAt !== null) return [];
  const levelUpShowsIt = params.events.some(
    (e) => e.type === "LEVEL_UP" && e.unlocks.codex?.some((entry) => entry.first),
  );
  if (params.askingAboutYesterday && !levelUpShowsIt) return [];

  // Only one of two requests at once gets to show it.
  const { count } = await prisma.character.updateMany({
    where: { id: params.characterId, codexShownAt: null },
    data: { codexShownAt: params.now },
  });
  return count === 0 || levelUpShowsIt ? [] : [{ type: "CODEX_OPENED", entry: first, others: others.length }];
}
