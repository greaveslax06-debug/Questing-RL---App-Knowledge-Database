-- R4.4: Missed Day Entry (docs/LOGOUT_RITUAL.md).

-- CreateTable
CREATE TABLE "FilledDay" (
    "characterId" TEXT NOT NULL,
    "gameDate" DATE NOT NULL,
    "filledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FilledDay_pkey" PRIMARY KEY ("characterId","gameDate")
);

-- AddForeignKey
ALTER TABLE "FilledDay" ADD CONSTRAINT "FilledDay_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Marks the logs a missed-day entry adds. Every log made so far was made on its own day.
ALTER TABLE "ActivityLog" ADD COLUMN "missedDayEntry" BOOLEAN NOT NULL DEFAULT false;

-- The game date each character was created on. For existing characters: the calendar date
-- they were created on in their time zone, or an earlier date they already have a log on
-- (under the old day rules a night owl's first day could be the calendar date before).
ALTER TABLE "Character" ADD COLUMN "firstGameDate" DATE;
UPDATE "Character" c
SET "firstGameDate" = LEAST(
  ((c."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE c."timeZone")::date,
  c."floorDate",
  (SELECT MIN(l."gameDate") FROM "ActivityLog" l WHERE l."characterId" = c."id")
);
ALTER TABLE "Character" ALTER COLUMN "firstGameDate" SET NOT NULL;
