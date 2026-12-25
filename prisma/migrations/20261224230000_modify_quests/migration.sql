-- Q5: modify and create quests (docs/QUEST_SYSTEM.md, Modifying a card;
-- docs/IMPLEMENTATION_SPEC.md, Q5). Needs the seed afterward, for the Two Roads achievement.

-- AlterEnum
ALTER TYPE "AchievementKind" ADD VALUE 'BOTH_QUEST_PATHS';

-- AlterTable: nobody has seen the walkthrough yet, so characters past Level 2 see it once.
ALTER TABLE "Character" ADD COLUMN     "questGuideSeenAt" TIMESTAMP(3);

-- AlterTable: null means as dealt, which is right for every card so far, so quests picked
-- before this count as taken as dealt.
ALTER TABLE "QuestCard" ADD COLUMN     "changedActivityId" TEXT,
ADD COLUMN     "changedTargetAmount" DOUBLE PRECISION,
ADD COLUMN     "changedXpReward" INTEGER;

-- AddForeignKey
ALTER TABLE "QuestCard" ADD CONSTRAINT "QuestCard_changedActivityId_fkey" FOREIGN KEY ("changedActivityId") REFERENCES "Activity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
