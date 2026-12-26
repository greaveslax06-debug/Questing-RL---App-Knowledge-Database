-- CreateEnum
CREATE TYPE "SleepRating" AS ENUM ('ROUGH', 'DECENT', 'GOOD', 'GREAT');

-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "sleepSkippedOn" DATE;

-- CreateTable
CREATE TABLE "SleepCheckIn" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "gameDate" DATE NOT NULL,
    "rating" "SleepRating" NOT NULL,
    "masteryXp" INTEGER NOT NULL,
    "checkedInAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SleepCheckIn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SleepRatingChange" (
    "id" TEXT NOT NULL,
    "checkInId" TEXT NOT NULL,
    "rating" "SleepRating" NOT NULL,
    "ratedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SleepRatingChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SleepCheckIn_characterId_gameDate_key" ON "SleepCheckIn"("characterId", "gameDate");

-- CreateIndex
CREATE INDEX "SleepRatingChange_checkInId_idx" ON "SleepRatingChange"("checkInId");

-- AddForeignKey
ALTER TABLE "SleepCheckIn" ADD CONSTRAINT "SleepCheckIn_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SleepRatingChange" ADD CONSTRAINT "SleepRatingChange_checkInId_fkey" FOREIGN KEY ("checkInId") REFERENCES "SleepCheckIn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

