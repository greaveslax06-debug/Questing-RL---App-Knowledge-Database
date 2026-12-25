-- Q4: the new quest log (docs/QUEST_SYSTEM.md, Getting cards and Rerolling a card;
-- docs/IMPLEMENTATION_SPEC.md, Q4). No seed needed.

-- CreateEnum
CREATE TYPE "OfferSource" AS ENUM ('RANDOM', 'ATTRIBUTE', 'SKILL');

-- AlterTable: nobody has answered the fresh quests question yet.
ALTER TABLE "Character" ADD COLUMN     "freshQuestsAnsweredOn" DATE;

-- AlterTable: every offer so far was dealt at random. Offers and cards get the calendar date
-- they were dealt on in the player's time zone, so cards from an earlier day are asked about
-- at the next visit. Timestamps are stored in UTC.
ALTER TABLE "QuestOffer" ADD COLUMN     "gameDate" DATE,
ADD COLUMN     "source" "OfferSource" NOT NULL DEFAULT 'RANDOM',
ADD COLUMN     "sourceAttribute" "Attribute",
ADD COLUMN     "sourceSkillId" TEXT;
UPDATE "QuestOffer" o
SET "gameDate" = (o."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE c."timeZone")::date
FROM "Character" c WHERE c."id" = o."characterId";
ALTER TABLE "QuestOffer" ALTER COLUMN "gameDate" SET NOT NULL;

ALTER TABLE "QuestCard" ADD COLUMN     "dealtOn" DATE;
UPDATE "QuestCard" q
SET "dealtOn" = (q."dealtAt" AT TIME ZONE 'UTC' AT TIME ZONE c."timeZone")::date
FROM "QuestOffer" o JOIN "Character" c ON c."id" = o."characterId"
WHERE o."id" = q."offerId";
ALTER TABLE "QuestCard" ALTER COLUMN "dealtOn" SET NOT NULL;

-- One reroll per card becomes 3 a day in each slot. Every slot starts with all 3.
ALTER TABLE "QuestCard" DROP COLUMN "rerollsLeft";

-- CreateTable
CREATE TABLE "SlotRerolls" (
    "characterId" TEXT NOT NULL,
    "kind" "QuestKind" NOT NULL DEFAULT 'STANDARD',
    "slotIndex" INTEGER NOT NULL,
    "gameDate" DATE NOT NULL,
    "used" INTEGER NOT NULL,

    CONSTRAINT "SlotRerolls_pkey" PRIMARY KEY ("characterId","kind","slotIndex")
);

-- CreateTable: filled in by the app the next time it deals cards, from the player's logs and
-- skill slots, because the catalog says which activities wait to be chosen.
CREATE TABLE "ChosenActivity" (
    "characterId" TEXT NOT NULL,
    "activityGroup" TEXT NOT NULL,
    "chosenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChosenActivity_pkey" PRIMARY KEY ("characterId","activityGroup")
);

-- AddForeignKey
ALTER TABLE "QuestOffer" ADD CONSTRAINT "QuestOffer_sourceSkillId_fkey" FOREIGN KEY ("sourceSkillId") REFERENCES "Skill"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlotRerolls" ADD CONSTRAINT "SlotRerolls_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChosenActivity" ADD CONSTRAINT "ChosenActivity_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
