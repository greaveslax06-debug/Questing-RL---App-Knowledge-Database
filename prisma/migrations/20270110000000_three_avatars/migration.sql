-- R13.2: Three hooded avatars replace the six. The set starts over, so every character's pick is
-- emptied and each is asked at its next visit. The old guard and scout don't carry over.

-- AlterEnum
CREATE TYPE "Avatar_new" AS ENUM ('GUARD', 'SCOUT', 'SCHOLAR');
ALTER TABLE "Character" ALTER COLUMN "avatar" TYPE "Avatar_new" USING (NULL::"Avatar_new");
ALTER TYPE "Avatar" RENAME TO "Avatar_old";
ALTER TYPE "Avatar_new" RENAME TO "Avatar";
DROP TYPE "Avatar_old";
