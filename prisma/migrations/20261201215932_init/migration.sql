-- CreateEnum
CREATE TYPE "Category" AS ENUM ('FITNESS', 'HEALTH', 'CAREER', 'EDUCATION', 'HOBBIES');

-- CreateEnum
CREATE TYPE "Intensity" AS ENUM ('LIGHT', 'MODERATE', 'HEAVY');

-- CreateEnum
CREATE TYPE "ActivityUnit" AS ENUM ('MINUTES', 'HOURS', 'SESSIONS', 'COUNT', 'REPS', 'PAGES', 'LITERS');

-- CreateEnum
CREATE TYPE "QuestKind" AS ENUM ('STANDARD', 'ELITE');

-- CreateEnum
CREATE TYPE "VersionsDifferBy" AS ENUM ('AMOUNT', 'KIND');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('OPEN', 'PICKED', 'CLOSED');

-- CreateEnum
CREATE TYPE "QuestStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'SWAPPED');

-- CreateEnum
CREATE TYPE "XpSourceType" AS ENUM ('QUEST', 'ACTIVITY_LOG', 'LOG_CORRECTION', 'ACHIEVEMENT');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "emailVerified" TIMESTAMP(3),
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationToken" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "Character" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "totalXp" INTEGER NOT NULL DEFAULT 0,
    "timeZone" TEXT NOT NULL,
    "bedtime" TEXT NOT NULL,
    "wakeTime" TEXT NOT NULL,
    "pendingTimeZone" TEXT,
    "pendingBedtime" TEXT,
    "pendingWakeTime" TEXT,
    "pendingEffectiveAt" TIMESTAMP(3),
    "lastSettingsChangeAt" TIMESTAMP(3),
    "lastNewDayGameDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Character_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Skill" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "Category" NOT NULL,
    "specialization" TEXT NOT NULL,

    CONSTRAINT "Skill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Activity" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "activityGroup" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "intensity" "Intensity" NOT NULL,
    "category" "Category" NOT NULL,
    "skillId" TEXT NOT NULL,
    "unit" "ActivityUnit" NOT NULL,
    "defaultAmount" DOUBLE PRECISION NOT NULL,
    "maxAmountPerLog" DOUBLE PRECISION NOT NULL,
    "aliases" TEXT[],
    "characterXp" INTEGER NOT NULL,
    "skillXp" INTEGER NOT NULL,
    "intensityScore" INTEGER NOT NULL,
    "questKinds" "QuestKind"[],
    "versionsDifferBy" "VersionsDifferBy" NOT NULL,
    "defaultQuickPick" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MentorLine" (
    "id" TEXT NOT NULL,
    "category" "Category" NOT NULL,
    "speaker" TEXT NOT NULL,
    "line" TEXT NOT NULL,
    "status" TEXT NOT NULL,

    CONSTRAINT "MentorLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterSkill" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "totalXp" INTEGER NOT NULL DEFAULT 0,
    "firstLoggedAt" TIMESTAMP(3),

    CONSTRAINT "CharacterSkill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkillSlot" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "slotIndex" INTEGER NOT NULL,
    "skillId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SkillSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "activityId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "gameDate" DATE NOT NULL,
    "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rewarded" BOOLEAN NOT NULL DEFAULT false,
    "characterXpAwarded" INTEGER NOT NULL DEFAULT 0,
    "skillXpAwarded" INTEGER NOT NULL DEFAULT 0,
    "lockedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LogCorrection" (
    "id" TEXT NOT NULL,
    "logId" TEXT NOT NULL,
    "oldAmount" DOUBLE PRECISION NOT NULL,
    "newAmount" DOUBLE PRECISION,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LogCorrection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuestOffer" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "slotIndex" INTEGER NOT NULL,
    "kind" "QuestKind" NOT NULL DEFAULT 'STANDARD',
    "status" "OfferStatus" NOT NULL DEFAULT 'OPEN',
    "openSlotKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "QuestOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuestCard" (
    "id" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "activityId" TEXT NOT NULL,
    "targetAmount" DOUBLE PRECISION NOT NULL,
    "xpReward" INTEGER NOT NULL,
    "mentorLineId" TEXT NOT NULL,
    "rerollsLeft" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "dealtAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Quest" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "slotIndex" INTEGER NOT NULL,
    "kind" "QuestKind" NOT NULL DEFAULT 'STANDARD',
    "cardId" TEXT NOT NULL,
    "status" "QuestStatus" NOT NULL DEFAULT 'ACTIVE',
    "activeSlotKey" TEXT,
    "xpReward" INTEGER NOT NULL,
    "flavorText" TEXT NOT NULL,
    "speaker" TEXT NOT NULL,
    "pickedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "swappedAt" TIMESTAMP(3),

    CONSTRAINT "Quest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuestObjective" (
    "id" TEXT NOT NULL,
    "questId" TEXT NOT NULL,
    "activityId" TEXT NOT NULL,
    "targetAmount" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "QuestObjective_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuestProgress" (
    "id" TEXT NOT NULL,
    "objectiveId" TEXT NOT NULL,
    "logId" TEXT NOT NULL,
    "amountCounted" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Achievement" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "xpReward" INTEGER NOT NULL,

    CONSTRAINT "Achievement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterAchievement" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "achievementId" TEXT NOT NULL,
    "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CharacterAchievement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "XpLog" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "sourceType" "XpSourceType" NOT NULL,
    "sourceId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "gameDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "XpLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Account_userId_idx" ON "Account"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_token_key" ON "VerificationToken"("token");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON "VerificationToken"("identifier", "token");

-- CreateIndex
CREATE UNIQUE INDEX "Character_userId_key" ON "Character"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Skill_name_key" ON "Skill"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Activity_code_key" ON "Activity"("code");

-- CreateIndex
CREATE INDEX "Activity_skillId_idx" ON "Activity"("skillId");

-- CreateIndex
CREATE INDEX "Activity_activityGroup_idx" ON "Activity"("activityGroup");

-- CreateIndex
CREATE INDEX "MentorLine_category_idx" ON "MentorLine"("category");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterSkill_characterId_skillId_key" ON "CharacterSkill"("characterId", "skillId");

-- CreateIndex
CREATE UNIQUE INDEX "SkillSlot_characterId_slotIndex_key" ON "SkillSlot"("characterId", "slotIndex");

-- CreateIndex
CREATE UNIQUE INDEX "SkillSlot_characterId_skillId_key" ON "SkillSlot"("characterId", "skillId");

-- CreateIndex
CREATE INDEX "ActivityLog_characterId_gameDate_idx" ON "ActivityLog"("characterId", "gameDate");

-- CreateIndex
CREATE INDEX "ActivityLog_characterId_activityId_gameDate_idx" ON "ActivityLog"("characterId", "activityId", "gameDate");

-- CreateIndex
CREATE INDEX "LogCorrection_logId_idx" ON "LogCorrection"("logId");

-- CreateIndex
CREATE UNIQUE INDEX "QuestOffer_openSlotKey_key" ON "QuestOffer"("openSlotKey");

-- CreateIndex
CREATE INDEX "QuestOffer_characterId_status_idx" ON "QuestOffer"("characterId", "status");

-- CreateIndex
CREATE INDEX "QuestCard_offerId_active_idx" ON "QuestCard"("offerId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "Quest_cardId_key" ON "Quest"("cardId");

-- CreateIndex
CREATE UNIQUE INDEX "Quest_activeSlotKey_key" ON "Quest"("activeSlotKey");

-- CreateIndex
CREATE INDEX "Quest_characterId_status_idx" ON "Quest"("characterId", "status");

-- CreateIndex
CREATE INDEX "QuestObjective_questId_idx" ON "QuestObjective"("questId");

-- CreateIndex
CREATE INDEX "QuestProgress_logId_idx" ON "QuestProgress"("logId");

-- CreateIndex
CREATE UNIQUE INDEX "QuestProgress_objectiveId_logId_key" ON "QuestProgress"("objectiveId", "logId");

-- CreateIndex
CREATE UNIQUE INDEX "Achievement_code_key" ON "Achievement"("code");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterAchievement_characterId_achievementId_key" ON "CharacterAchievement"("characterId", "achievementId");

-- CreateIndex
CREATE INDEX "XpLog_characterId_gameDate_idx" ON "XpLog"("characterId", "gameDate");

-- CreateIndex
CREATE UNIQUE INDEX "XpLog_sourceType_sourceId_key" ON "XpLog"("sourceType", "sourceId");

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Character" ADD CONSTRAINT "Character_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSkill" ADD CONSTRAINT "CharacterSkill_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSkill" ADD CONSTRAINT "CharacterSkill_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillSlot" ADD CONSTRAINT "SkillSlot_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillSlot" ADD CONSTRAINT "SkillSlot_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogCorrection" ADD CONSTRAINT "LogCorrection_logId_fkey" FOREIGN KEY ("logId") REFERENCES "ActivityLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestOffer" ADD CONSTRAINT "QuestOffer_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestCard" ADD CONSTRAINT "QuestCard_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "QuestOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestCard" ADD CONSTRAINT "QuestCard_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestCard" ADD CONSTRAINT "QuestCard_mentorLineId_fkey" FOREIGN KEY ("mentorLineId") REFERENCES "MentorLine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quest" ADD CONSTRAINT "Quest_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quest" ADD CONSTRAINT "Quest_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "QuestCard"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestObjective" ADD CONSTRAINT "QuestObjective_questId_fkey" FOREIGN KEY ("questId") REFERENCES "Quest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestObjective" ADD CONSTRAINT "QuestObjective_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestProgress" ADD CONSTRAINT "QuestProgress_objectiveId_fkey" FOREIGN KEY ("objectiveId") REFERENCES "QuestObjective"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestProgress" ADD CONSTRAINT "QuestProgress_logId_fkey" FOREIGN KEY ("logId") REFERENCES "ActivityLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterAchievement" ADD CONSTRAINT "CharacterAchievement_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterAchievement" ADD CONSTRAINT "CharacterAchievement_achievementId_fkey" FOREIGN KEY ("achievementId") REFERENCES "Achievement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "XpLog" ADD CONSTRAINT "XpLog_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
