-- R6.3: buffs and debuffs in the app (docs/BUFFS_DEBUFFS.md; docs/IMPLEMENTATION_SPEC.md, R6.3).
-- Run the seed afterward: it fills "effectRules". Nothing is worked out for the past, so every
-- existing log earns no effects and was paid without any.

-- AlterTable
ALTER TABLE "Activity" ADD COLUMN     "effectRules" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "ActivityLog" ADD COLUMN     "characterEffect" DOUBLE PRECISION NOT NULL DEFAULT 1,
ADD COLUMN     "earnsEffects" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "masteryEffect" DOUBLE PRECISION NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "AttributeCredit" ADD COLUMN     "strain" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "XpLog" ADD COLUMN     "effectMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1;
