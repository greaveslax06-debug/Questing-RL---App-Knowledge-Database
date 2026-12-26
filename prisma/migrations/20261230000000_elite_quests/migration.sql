-- R7.2: Elite quests in the app (docs/IMPLEMENTATION_SPEC.md, R7.2; docs/QUEST_SYSTEM.md, Elite
-- quests). Run the seed after it: until then no activity has an Elite target, so Elite slots
-- have no cards to deal.

-- What an Elite quest of an activity asks for, and the activities an upgrade can add.
CREATE TYPE "EliteTargetKind" AS ENUM ('SESSIONS', 'PROJECT');
ALTER TABLE "Activity" ADD COLUMN     "eliteSessions" INTEGER,
ADD COLUMN     "eliteTarget" "EliteTargetKind",
ADD COLUMN     "relatedActivities" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- An Elite quest that ran out of time.
ALTER TYPE "QuestStatus" ADD VALUE 'EXPIRED';

-- The last game date an Elite quest runs through, and once it's completed, the one its slot gets
-- new cards on. Empty for every Standard quest.
ALTER TABLE "Quest" ADD COLUMN     "endsOn" DATE,
ADD COLUMN     "nextCardsOn" DATE;

-- How many sessions an objective asks for. Empty for a Standard quest's, and for a project.
ALTER TABLE "QuestObjective" ADD COLUMN     "sessions" INTEGER;
