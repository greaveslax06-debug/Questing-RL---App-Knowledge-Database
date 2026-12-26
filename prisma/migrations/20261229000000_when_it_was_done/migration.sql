-- R7.1b: when it was done (docs/IMPLEMENTATION_SPEC.md, R7.1b; docs/ACTIVITY_CATALOG.md,
-- Logging Flows). No seed needed.

-- When the player finished the activity. Logs already saved use the time they were made. The
-- default keeps logs saved by the version of the app from before this working.
ALTER TABLE "ActivityLog" ADD COLUMN     "doneAt" TIMESTAMP(3);
UPDATE "ActivityLog" SET "doneAt" = "loggedAt";
ALTER TABLE "ActivityLog" ALTER COLUMN "doneAt" SET NOT NULL;
ALTER TABLE "ActivityLog" ALTER COLUMN "doneAt" SET DEFAULT CURRENT_TIMESTAMP;

-- What diminishing returns left of the log's XP when it was paid. Empty for logs from before this.
ALTER TABLE "ActivityLog" ADD COLUMN     "paidMultiplier" DOUBLE PRECISION;

-- The time before and after a correction, when it changed.
ALTER TABLE "LogCorrection" ADD COLUMN     "newDoneAt" TIMESTAMP(3),
ADD COLUMN     "oldDoneAt" TIMESTAMP(3);

-- What a completed quest was paid by, so its XP can follow the buffs. Empty for quests completed
-- before this, which keep the XP they paid.
ALTER TABLE "Quest" ADD COLUMN     "finishedById" TEXT,
ADD COLUMN     "poolMultiplier" DOUBLE PRECISION;

-- AddForeignKey
ALTER TABLE "Quest" ADD CONSTRAINT "Quest_finishedById_fkey" FOREIGN KEY ("finishedById") REFERENCES "ActivityLog"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "Quest_finishedById_idx" ON "Quest"("finishedById");
