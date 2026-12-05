import "server-only";
import type { Prisma } from "@prisma/client";
import type { ServiceError } from "@/server/services/character";
import { DAY_SETTINGS_SELECT } from "@/server/services/day";

// Shared pieces for game actions that run in one transaction with the character row locked.

export type Tx = Prisma.TransactionClient;

export const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

/** Thrown inside a transaction to roll it back and answer with a service error. */
export class Refusal extends Error {
  constructor(readonly error: ServiceError) {
    super(error.code);
  }
}

export function refuse(status: number, code: string, message: string): never {
  throw new Refusal({ ok: false, status, code, message });
}

/** Loads the user's character and locks its row until the transaction ends. */
export async function lockCharacter(tx: Tx, userId: string) {
  const found = await tx.character.findUnique({ where: { userId }, select: { id: true } });
  if (!found) refuse(404, "NO_CHARACTER", "Your adventure hasn't begun yet. Create your character first.");
  await tx.$queryRaw`SELECT id FROM "Character" WHERE id = ${found.id} FOR UPDATE`;
  return tx.character.findUniqueOrThrow({
    where: { id: found.id },
    select: { id: true, totalXp: true, levelReached: true, ...DAY_SETTINGS_SELECT },
  });
}
