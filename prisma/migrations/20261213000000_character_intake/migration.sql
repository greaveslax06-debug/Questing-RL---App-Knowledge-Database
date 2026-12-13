-- R5.1: the character creation intake (docs/CHARACTER_CREATION.md). Every new column is
-- empty for existing characters, who answer through the "Complete your character" card.

-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('FEMALE', 'MALE', 'UNSPECIFIED');

-- CreateEnum
CREATE TYPE "TrainingFrequency" AS ENUM ('RARELY', 'ONE_TO_TWO', 'THREE_PLUS');

-- CreateEnum
CREATE TYPE "ExerciseLimitation" AS ENUM ('YES', 'NO', 'UNSPECIFIED');

-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "birthYear" INTEGER,
ADD COLUMN     "cardioFrequency" "TrainingFrequency",
ADD COLUMN     "exerciseLimitation" "ExerciseLimitation",
ADD COLUMN     "sex" "Sex",
ADD COLUMN     "strengthFrequency" "TrainingFrequency",
ADD COLUMN     "weightKg" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "CharacterInterest" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "specialization" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "pickedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CharacterInterest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingAnswers" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "fromGameDate" DATE NOT NULL,
    "birthYear" INTEGER NOT NULL,
    "strengthFrequency" "TrainingFrequency" NOT NULL,
    "cardioFrequency" "TrainingFrequency" NOT NULL,

    CONSTRAINT "TrainingAnswers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CharacterInterest_characterId_specialization_key" ON "CharacterInterest"("characterId", "specialization");

-- CreateIndex
CREATE UNIQUE INDEX "TrainingAnswers_characterId_fromGameDate_key" ON "TrainingAnswers"("characterId", "fromGameDate");

-- AddForeignKey
ALTER TABLE "CharacterInterest" ADD CONSTRAINT "CharacterInterest_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingAnswers" ADD CONSTRAINT "TrainingAnswers_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
