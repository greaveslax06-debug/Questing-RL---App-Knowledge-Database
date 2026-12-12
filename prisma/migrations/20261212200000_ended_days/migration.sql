-- CreateTable
CREATE TABLE "EndedDay" (
    "characterId" TEXT NOT NULL,
    "gameDate" DATE NOT NULL,
    "endedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EndedDay_pkey" PRIMARY KEY ("characterId","gameDate")
);

-- AddForeignKey
ALTER TABLE "EndedDay" ADD CONSTRAINT "EndedDay_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
