-- R10.1: skill swaps. Both columns start empty: no slot has been swapped yet, so each slot's
-- first swap is open, and no skill has left a slot.

-- AlterTable
ALTER TABLE "CharacterSkill" ADD COLUMN     "xpWhenItLeft" INTEGER;

-- AlterTable
ALTER TABLE "SkillSlot" ADD COLUMN     "lastSwappedOn" DATE;
