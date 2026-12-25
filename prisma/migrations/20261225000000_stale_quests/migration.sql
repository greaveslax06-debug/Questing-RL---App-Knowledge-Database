-- Q6: dropping and stale quests (docs/QUEST_SYSTEM.md, Running a Quest;
-- docs/IMPLEMENTATION_SPEC.md, Q6). No seed needed.

-- AlterEnum
ALTER TYPE "QuestStatus" ADD VALUE 'DROPPED' BEFORE 'SWAPPED';

-- AlterTable: a quest counts from its last progress, which is the latest game date among the
-- logs that count toward it. One that hasn't moved stays empty and counts from its pick.
ALTER TABLE "Quest" ADD COLUMN     "lastKeptOn" DATE,
ADD COLUMN     "lastProgressOn" DATE;
UPDATE "Quest" q
SET "lastProgressOn" = moved."gameDate"
FROM (
  SELECT o."questId", MAX(l."gameDate") AS "gameDate"
  FROM "QuestProgress" p
  JOIN "QuestObjective" o ON o."id" = p."objectiveId"
  JOIN "ActivityLog" l ON l."id" = p."logId"
  WHERE l."deletedAt" IS NULL
  GROUP BY o."questId"
) moved
WHERE moved."questId" = q."id";

-- When a quest was dropped or swapped. Quests already swapped keep their time.
ALTER TABLE "Quest" RENAME COLUMN "swappedAt" TO "droppedAt";

-- AlterTable: the daily keep-or-swap choice is retired.
ALTER TABLE "Character" DROP COLUMN "lastNewDayGameDate";
