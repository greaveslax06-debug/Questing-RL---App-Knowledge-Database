-- R7.4: Upgrades and rarity (docs/IMPLEMENTATION_SPEC.md, R7.4; docs/QUEST_SYSTEM.md, Upgrades).

CREATE TYPE "QuestRarity" AS ENUM ('COMMON', 'UNCOMMON', 'RARE', 'EPIC');

-- Every quest so far is Common. capsSlot stays false for those already dropped or swapped, so they
-- leave no cap. upgradeOffer holds an upgrade the player hasn't answered yet.
ALTER TABLE "Quest" ADD COLUMN     "capsSlot" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "rarity" "QuestRarity" NOT NULL DEFAULT 'COMMON',
ADD COLUMN     "upgradeOffer" "QuestRarity",
ADD COLUMN     "upgradeRelated" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- 0 is a quest's own activity, which is the only one every quest so far has.
ALTER TABLE "QuestObjective" ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0;
