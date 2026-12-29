-- R11.5: The daily login. The last game date the player began from the login screen, so it shows once
-- per game day on every device. Empty for existing characters, who see it at their next visit.

-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "loginShownOn" DATE;
