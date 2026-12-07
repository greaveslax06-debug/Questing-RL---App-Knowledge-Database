-- R3.1: the achievement catalog (docs/ACHIEVEMENT_SYSTEM.md, Data Needed).
-- The only existing row is Challenge Accepted (seeded since M1). It gets its catalog
-- values here, before the new columns become required; the seed then keeps every row
-- in step with ACHIEVEMENTS in config.ts.

-- CreateEnum
CREATE TYPE "AchievementKind" AS ENUM ('CHARACTER_LEVEL', 'STREAK', 'STREAK_COMEBACK', 'QUESTS_COMPLETED', 'CATEGORY_FIRST_QUEST', 'CATEGORY_MASTERY');

-- AlterTable: add the columns, filled in for existing rows below
ALTER TABLE "Achievement" ADD COLUMN     "category" "Category",
ADD COLUMN     "hidden" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "kind" "AchievementKind",
ADD COLUMN     "sortOrder" INTEGER,
ADD COLUMN     "target" INTEGER;

-- Challenge Accepted: complete 1 quest (10th in the catalog's order)
UPDATE "Achievement"
SET "kind" = 'QUESTS_COMPLETED', "target" = 1, "sortOrder" = 10
WHERE "code" = 'CHALLENGE_ACCEPTED';

-- Any other row would be unknown to the catalog: the NOT NULL steps below fail on it
-- rather than guessing its values.
ALTER TABLE "Achievement" ALTER COLUMN "kind" SET NOT NULL,
ALTER COLUMN "sortOrder" SET NOT NULL,
ALTER COLUMN "target" SET NOT NULL;
