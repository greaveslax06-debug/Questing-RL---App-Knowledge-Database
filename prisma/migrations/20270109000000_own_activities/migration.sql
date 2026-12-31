-- CreateEnum
CREATE TYPE "OwnDifficulty" AS ENUM ('EASIER', 'SAME', 'HARDER');

-- AlterEnum
ALTER TYPE "OfferSource" ADD VALUE 'OWN';

-- AlterTable
ALTER TABLE "Activity" ADD COLUMN     "likeGroup" TEXT,
ADD COLUMN     "ownActivityId" TEXT;

-- AlterTable
ALTER TABLE "QuestOffer" ADD COLUMN     "sourceOwnActivityId" TEXT;

-- CreateTable
CREATE TABLE "OwnActivity" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT,
    "likeGroup" TEXT,
    "difficulty" "OwnDifficulty" NOT NULL DEFAULT 'SAME',
    "skillId" TEXT NOT NULL,
    "edition" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "OwnActivity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OwnActivity_characterId_nameKey_key" ON "OwnActivity"("characterId", "nameKey");

-- CreateIndex
CREATE INDEX "Activity_ownActivityId_idx" ON "Activity"("ownActivityId");

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_ownActivityId_fkey" FOREIGN KEY ("ownActivityId") REFERENCES "OwnActivity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OwnActivity" ADD CONSTRAINT "OwnActivity_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OwnActivity" ADD CONSTRAINT "OwnActivity_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestOffer" ADD CONSTRAINT "QuestOffer_sourceOwnActivityId_fkey" FOREIGN KEY ("sourceOwnActivityId") REFERENCES "OwnActivity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
