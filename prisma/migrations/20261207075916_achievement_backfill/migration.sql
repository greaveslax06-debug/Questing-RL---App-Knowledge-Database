-- R3.3: when each character was given the achievements it already qualified for.
-- Existing characters start empty (NULL), so their next visit gives them the backfill
-- (docs/ACHIEVEMENT_SYSTEM.md, How Achievements Work). Adding the column with its default
-- in one step would fill existing rows too, so the default is set afterwards: only
-- characters created from now on start with it set.

-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "achievementsBackfilledAt" TIMESTAMP(3);
ALTER TABLE "Character" ALTER COLUMN "achievementsBackfilledAt" SET DEFAULT CURRENT_TIMESTAMP;
