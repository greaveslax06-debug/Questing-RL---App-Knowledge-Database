-- R9.1: What the player did about a day they didn't end (docs/LOGOUT_RITUAL.md, Data Needed).
-- Nothing writes to it before R9.2.

-- CreateTable
CREATE TABLE "LateLogout" (
    "characterId" TEXT NOT NULL,
    "gameDate" DATE NOT NULL,
    "skippedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "LateLogout_pkey" PRIMARY KEY ("characterId","gameDate")
);

-- AddForeignKey
ALTER TABLE "LateLogout" ADD CONSTRAINT "LateLogout_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
