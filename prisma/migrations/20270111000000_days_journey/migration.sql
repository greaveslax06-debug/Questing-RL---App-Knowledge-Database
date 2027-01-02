-- R13.7: The day's journey. The last game date a morning opened on one, so it plays once. Empty for
-- every character, because none has been shown yet.

-- AlterTable
ALTER TABLE "Character" ADD COLUMN "journeyShownOn" DATE;
