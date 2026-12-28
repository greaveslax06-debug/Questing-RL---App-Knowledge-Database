-- R10.3: the daily focus. Everything starts empty: a character at Level 7 or higher is asked at its
-- next visit.

-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "focusSettledOn" DATE;

-- CreateTable
CREATE TABLE "FocusQuest" (
    "characterId" TEXT NOT NULL,
    "gameDate" DATE NOT NULL,
    "questId" TEXT NOT NULL,

    CONSTRAINT "FocusQuest_pkey" PRIMARY KEY ("characterId","gameDate","questId")
);

-- CreateIndex
CREATE INDEX "FocusQuest_questId_idx" ON "FocusQuest"("questId");

-- AddForeignKey
ALTER TABLE "FocusQuest" ADD CONSTRAINT "FocusQuest_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FocusQuest" ADD CONSTRAINT "FocusQuest_questId_fkey" FOREIGN KEY ("questId") REFERENCES "Quest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
