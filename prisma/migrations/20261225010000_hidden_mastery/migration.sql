-- Q7: hidden mastery (docs/CHARACTER_AND_MASTERY.md, Skill Mastery;
-- docs/IMPLEMENTATION_SPEC.md, Q7). No seed needed.

-- AlterTable: existing characters get their past logs' mastery XP at their next sheet load, so
-- the column is added empty. New characters have nothing to catch up on.
ALTER TABLE "Character" ADD COLUMN     "masteryBackfilledAt" TIMESTAMP(3);
ALTER TABLE "Character" ALTER COLUMN "masteryBackfilledAt" SET DEFAULT CURRENT_TIMESTAMP;

-- AlterTable: until now a skill only got a row by being put in a slot, and none has left one.
ALTER TABLE "CharacterSkill" ADD COLUMN     "firstSlottedAt" TIMESTAMP(3);
UPDATE "CharacterSkill" cs
SET "firstSlottedAt" = s."assignedAt"
FROM "SkillSlot" s
WHERE s."characterId" = cs."characterId" AND s."skillId" = cs."skillId";
