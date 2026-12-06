-- CreateEnum
CREATE TYPE "StreakPeriodKind" AS ENUM ('DAY', 'WEEK');

-- CreateEnum
CREATE TYPE "StreakResult" AS ENUM ('MARKED', 'GRACE', 'MISSED');

-- CreateTable
CREATE TABLE "Streak" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "period" "StreakPeriodKind" NOT NULL,
    "target" INTEGER NOT NULL DEFAULT 1,
    "activeMessage" TEXT NOT NULL,
    "brokenMessage" TEXT NOT NULL,

    CONSTRAINT "Streak_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterStreak" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "streakId" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "best" INTEGER NOT NULL DEFAULT 0,
    "graceHeld" INTEGER NOT NULL DEFAULT 0,
    "graceProgress" INTEGER NOT NULL DEFAULT 0,
    "lastJudgedDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CharacterStreak_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StreakPeriod" (
    "id" TEXT NOT NULL,
    "characterStreakId" TEXT NOT NULL,
    "periodDate" DATE NOT NULL,
    "result" "StreakResult" NOT NULL,
    "judgedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StreakPeriod_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Streak_code_key" ON "Streak"("code");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterStreak_characterId_streakId_key" ON "CharacterStreak"("characterId", "streakId");

-- CreateIndex
CREATE UNIQUE INDEX "StreakPeriod_characterStreakId_periodDate_key" ON "StreakPeriod"("characterStreakId", "periodDate");

-- AddForeignKey
ALTER TABLE "CharacterStreak" ADD CONSTRAINT "CharacterStreak_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterStreak" ADD CONSTRAINT "CharacterStreak_streakId_fkey" FOREIGN KEY ("streakId") REFERENCES "Streak"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StreakPeriod" ADD CONSTRAINT "StreakPeriod_characterStreakId_fkey" FOREIGN KEY ("characterStreakId") REFERENCES "CharacterStreak"("id") ON DELETE CASCADE ON UPDATE CASCADE;
