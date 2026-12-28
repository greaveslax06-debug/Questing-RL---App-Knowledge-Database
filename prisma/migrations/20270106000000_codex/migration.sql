-- R10.5: Kren's Codex and the introduction to Elite quests. Both columns start empty, so a character
-- already at Level 5 or higher gets both, as if it had just reached Level 5 (decided 12/28/2026).

-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "codexShownAt" TIMESTAMP(3),
ADD COLUMN     "eliteGuideSeenAt" TIMESTAMP(3);
