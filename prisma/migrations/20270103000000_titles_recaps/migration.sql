-- R10.2: identity titles and level recaps. Everything starts empty: a character already past
-- Level 10 gets its title and its recap at its next visit.

-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "titleCheckedOn" DATE,
ADD COLUMN     "titleSpecialization" TEXT,
ADD COLUMN     "titleTier" INTEGER;

-- CreateTable
CREATE TABLE "LevelRecap" (
    "characterId" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "reachedOn" DATE NOT NULL,
    "coversThrough" TIMESTAMP(3) NOT NULL,
    "title" TEXT,
    "questsCompleted" INTEGER NOT NULL,
    "minutesLogged" DOUBLE PRECISION NOT NULL,
    "bestStreak" INTEGER NOT NULL,
    "topSkills" JSONB NOT NULL,
    "attributes" JSONB NOT NULL,
    "openedAt" TIMESTAMP(3),

    CONSTRAINT "LevelRecap_pkey" PRIMARY KEY ("characterId","level")
);

-- AddForeignKey
ALTER TABLE "LevelRecap" ADD CONSTRAINT "LevelRecap_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
