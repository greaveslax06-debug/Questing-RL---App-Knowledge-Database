-- R6.1: left from the quest round (docs/QUEST_SYSTEM.md, Choosing a Quest;
-- docs/IMPLEMENTATION_SPEC.md, R6.1). No seed needed.

-- AlterTable: the line a card shows once it's changed to another category.
ALTER TABLE "QuestCard" ADD COLUMN     "changedMentorLineId" TEXT;

-- AddForeignKey
ALTER TABLE "QuestCard" ADD CONSTRAINT "QuestCard_changedMentorLineId_fkey" FOREIGN KEY ("changedMentorLineId") REFERENCES "MentorLine"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Cards from an attribute or a skill used to lapse when their game date ended, without being
-- closed. From now on an open offer stays, so close the ones that had already lapsed.
UPDATE "QuestOffer" o
SET "status" = 'CLOSED', "openSlotKey" = NULL, "closedAt" = now() AT TIME ZONE 'UTC'
FROM "Character" c
WHERE o."characterId" = c."id"
  AND o."status" = 'OPEN'
  AND o."source" <> 'RANDOM'
  AND o."gameDate" < GREATEST((now() AT TIME ZONE c."timeZone")::date, c."floorDate");

-- Open cards already changed to another category get one of that category's lines.
UPDATE "QuestCard" card
SET "changedMentorLineId" = (
  SELECT l."id"
  FROM "MentorLine" l
  WHERE l."category" = changed."category" AND l."status" = 'FINAL'
  ORDER BY md5(card."id" || l."id")
  LIMIT 1
)
FROM "Activity" changed, "Activity" dealt, "QuestOffer" o
WHERE card."changedActivityId" = changed."id"
  AND card."activityId" = dealt."id"
  AND card."offerId" = o."id"
  AND o."status" = 'OPEN'
  AND card."active"
  AND changed."category" <> dealt."category";
