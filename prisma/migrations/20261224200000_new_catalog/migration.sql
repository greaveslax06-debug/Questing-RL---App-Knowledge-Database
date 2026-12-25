-- Q2: the new catalog (docs/ACTIVITY_CATALOG.md; docs/IMPLEMENTATION_SPEC.md, Q2).
-- Run the seed after this migration: it loads the new names, notes and activities.

-- AlterTable: each log keeps the attribute it built when it was made, so moving an activity
-- to another attribute (stretching, yoga and foam rolling leave Dexterity for Recovery)
-- never changes a day that was already credited. Existing logs take their activity's
-- attribute as it is now, before the seed moves those three.
ALTER TABLE "ActivityLog" ADD COLUMN     "attribute" "Attribute";
UPDATE "ActivityLog" l SET "attribute" = a."attribute" FROM "Activity" a WHERE a."id" = l."activityId";
ALTER TABLE "ActivityLog" ALTER COLUMN "attribute" SET NOT NULL;

-- CreateEnum
CREATE TYPE "RandomPool" AS ENUM ('EVERYONE', 'CHOSEN');

-- AlterTable: until the seed runs, no activity has a note and all can be dealt, as today.
ALTER TABLE "Activity" ADD COLUMN     "randomPool" "RandomPool" NOT NULL DEFAULT 'EVERYONE',
ADD COLUMN     "safetyNote" TEXT;

-- Water is counted in cups instead of liters (decided 12/15/2026): 4.2 cups per liter.
-- A unit belongs to the activity, so every amount recorded in liters converts, finished
-- quests and old cards included. Rounded to 4 decimals only to drop floating point noise.
ALTER TYPE "ActivityUnit" RENAME VALUE 'LITERS' TO 'CUPS';

UPDATE "LogCorrection" c SET
  "oldAmount" = ROUND((c."oldAmount" * 4.2)::numeric, 4),
  "newAmount" = ROUND((c."newAmount" * 4.2)::numeric, 4)
FROM "ActivityLog" l JOIN "Activity" a ON a."id" = l."activityId"
WHERE l."id" = c."logId" AND a."unit" = 'CUPS';

UPDATE "QuestProgress" p SET "amountCounted" = ROUND((p."amountCounted" * 4.2)::numeric, 4)
FROM "QuestObjective" o JOIN "Activity" a ON a."id" = o."activityId"
WHERE o."id" = p."objectiveId" AND a."unit" = 'CUPS';

UPDATE "ActivityLog" l SET "amount" = ROUND((l."amount" * 4.2)::numeric, 4)
FROM "Activity" a WHERE a."id" = l."activityId" AND a."unit" = 'CUPS';

UPDATE "QuestCard" c SET "targetAmount" = ROUND((c."targetAmount" * 4.2)::numeric, 4)
FROM "Activity" a WHERE a."id" = c."activityId" AND a."unit" = 'CUPS';

UPDATE "QuestObjective" o SET "targetAmount" = ROUND((o."targetAmount" * 4.2)::numeric, 4)
FROM "Activity" a WHERE a."id" = o."activityId" AND a."unit" = 'CUPS';

-- An active Water on waking quest becomes a Water quest for 1 cup (decided 12/24/2026).
-- Water on waking logs don't count toward Water, so it starts from 0. An open card for it is
-- replaced by the app at the next sheet load, because a new card is dealt by the game rules.
DELETE FROM "QuestProgress" p
USING "QuestObjective" o, "Quest" q, "Activity" a
WHERE o."id" = p."objectiveId" AND q."id" = o."questId" AND a."id" = o."activityId"
  AND q."status" = 'ACTIVE' AND a."activityGroup" = 'HLT_MORNINGWATER';

UPDATE "QuestObjective" o SET "activityId" = water."id", "targetAmount" = 1
FROM "Quest" q, "Activity" a, "Activity" water
WHERE q."id" = o."questId" AND a."id" = o."activityId" AND water."code" = 'HLT_WATER_L'
  AND q."status" = 'ACTIVE' AND a."activityGroup" = 'HLT_MORNINGWATER';

-- The catalog's own water amounts in cups, and the retired activities, so nothing goes wrong
-- between this migration and the seed. The seed is still the source: it overwrites them.
UPDATE "Activity" SET
  "defaultAmount" = CASE "intensity" WHEN 'LIGHT' THEN 2 WHEN 'MODERATE' THEN 4 ELSE 6 END,
  "maxAmountPerLog" = 12
WHERE "activityGroup" = 'HLT_WATER';
UPDATE "Activity" SET
  "defaultAmount" = CASE "intensity" WHEN 'LIGHT' THEN 1 WHEN 'MODERATE' THEN 2 ELSE 4 END,
  "maxAmountPerLog" = 8
WHERE "activityGroup" = 'HLT_MORNINGWATER';
UPDATE "Activity" SET "active" = false WHERE "activityGroup" IN ('HLT_SLEEP', 'HLT_MORNINGWATER');
