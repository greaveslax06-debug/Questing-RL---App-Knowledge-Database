-- R11.3: Avatars. Which of the six the character uses. Empty for existing characters, who are asked
-- at their next visit. Its look isn't saved: it follows the level.

-- CreateEnum
CREATE TYPE "Avatar" AS ENUM ('TRAVELER', 'READER', 'SMITH', 'SCOUT', 'PERFORMER', 'GUARD');

-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "avatar" "Avatar";
