-- Q8: editing logs (docs/ACTIVITY_CATALOG.md, Log corrections; docs/IMPLEMENTATION_SPEC.md, Q8).
-- No seed needed.

-- AlterEnum
ALTER TYPE "QuestStatus" ADD VALUE 'UNDONE';
ALTER TYPE "XpSourceType" ADD VALUE 'QUEST_UNDONE' AFTER 'QUEST';
ALTER TYPE "XpSourceType" ADD VALUE 'ACHIEVEMENT_TAKEN_BACK';

-- AlterTable: logs behind a completed quest are no longer locked.
ALTER TABLE "ActivityLog" DROP COLUMN "lockedAt";

-- AlterTable: older corrections never recorded a version change, so theirs stay empty.
ALTER TABLE "LogCorrection" ADD COLUMN     "newActivityId" TEXT,
ADD COLUMN     "oldActivityId" TEXT;

-- AlterTable: every reward so far was paid once.
ALTER TABLE "XpLog" ADD COLUMN     "payout" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "CorrectionUndo" (
    "id" TEXT NOT NULL,
    "correctionId" TEXT NOT NULL,
    "questId" TEXT,
    "achievementId" TEXT,
    "xpTakenBack" INTEGER NOT NULL,

    CONSTRAINT "CorrectionUndo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CorrectionUndo_correctionId_idx" ON "CorrectionUndo"("correctionId");
CREATE INDEX "CorrectionUndo_questId_idx" ON "CorrectionUndo"("questId");

-- DropIndex, CreateIndex: a quest completed again after an edit undid it is paid again.
DROP INDEX "XpLog_sourceType_sourceId_key";
CREATE UNIQUE INDEX "XpLog_sourceType_sourceId_payout_key" ON "XpLog"("sourceType", "sourceId", "payout");

-- AddForeignKey
ALTER TABLE "LogCorrection" ADD CONSTRAINT "LogCorrection_oldActivityId_fkey" FOREIGN KEY ("oldActivityId") REFERENCES "Activity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LogCorrection" ADD CONSTRAINT "LogCorrection_newActivityId_fkey" FOREIGN KEY ("newActivityId") REFERENCES "Activity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CorrectionUndo" ADD CONSTRAINT "CorrectionUndo_correctionId_fkey" FOREIGN KEY ("correctionId") REFERENCES "LogCorrection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CorrectionUndo" ADD CONSTRAINT "CorrectionUndo_questId_fkey" FOREIGN KEY ("questId") REFERENCES "Quest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CorrectionUndo" ADD CONSTRAINT "CorrectionUndo_achievementId_fkey" FOREIGN KEY ("achievementId") REFERENCES "Achievement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
