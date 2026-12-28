-- R10.4: skill upkeep. Nothing fades yet: a character at Level 13 or higher starts its days at its next
-- visit. Mastery XP and attribute points stay as they were earned, and fading is worked out from them.

-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "upkeepStartsOn" DATE;

-- CreateTable
CREATE TABLE "SkillStay" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "fromDate" DATE NOT NULL,
    "toDate" DATE,

    CONSTRAINT "SkillStay_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SkillStay_characterId_skillId_idx" ON "SkillStay"("characterId", "skillId");

-- AddForeignKey
ALTER TABLE "SkillStay" ADD CONSTRAINT "SkillStay_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillStay" ADD CONSTRAINT "SkillStay_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Every skill in a slot now, from the player's own date when it was put there.
INSERT INTO "SkillStay" ("id", "characterId", "skillId", "fromDate")
SELECT gen_random_uuid()::text, s."characterId", s."skillId",
       ((s."assignedAt" AT TIME ZONE 'UTC') AT TIME ZONE c."timeZone")::date
FROM "SkillSlot" s
JOIN "Character" c ON c."id" = s."characterId";
