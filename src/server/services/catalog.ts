import "server-only";
import type { Prisma } from "@prisma/client";

// Whose activities a query reads. The Activity table holds the catalog's and the ones players created
// (docs/ACTIVITY_CATALOG.md, Your Own Activities), which only their own player can see or use
// (EX-ACT-007). Every query that lists activities, or finds one by a code the app sent, uses one of these.

/** The catalog's own activities. */
export const CATALOG_ONLY = { ownActivityId: null } satisfies Prisma.ActivityWhereInput;

/** The catalog's activities and the character's own. */
export function visibleTo(characterId: string) {
  return { OR: [CATALOG_ONLY, { ownActivity: { characterId } }] } satisfies Prisma.ActivityWhereInput;
}
