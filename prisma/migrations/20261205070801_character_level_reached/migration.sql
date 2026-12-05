-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "levelReached" INTEGER NOT NULL DEFAULT 1;

-- Existing characters keep the level their XP gives today, with nothing owed.
-- Totals from docs/XP_TABLES.md (Character Levels).
UPDATE "Character" SET "levelReached" = CASE
  WHEN "totalXp" >= 33750 THEN 30
  WHEN "totalXp" >= 31010 THEN 29
  WHEN "totalXp" >= 28410 THEN 28
  WHEN "totalXp" >= 25950 THEN 27
  WHEN "totalXp" >= 23625 THEN 26
  WHEN "totalXp" >= 21430 THEN 25
  WHEN "totalXp" >= 19365 THEN 24
  WHEN "totalXp" >= 17425 THEN 23
  WHEN "totalXp" >= 15610 THEN 22
  WHEN "totalXp" >= 13915 THEN 21
  WHEN "totalXp" >= 12340 THEN 20
  WHEN "totalXp" >= 10880 THEN 19
  WHEN "totalXp" >= 9530 THEN 18
  WHEN "totalXp" >= 8290 THEN 17
  WHEN "totalXp" >= 7155 THEN 16
  WHEN "totalXp" >= 6120 THEN 15
  WHEN "totalXp" >= 5185 THEN 14
  WHEN "totalXp" >= 4345 THEN 13
  WHEN "totalXp" >= 3595 THEN 12
  WHEN "totalXp" >= 2930 THEN 11
  WHEN "totalXp" >= 2350 THEN 10
  WHEN "totalXp" >= 1845 THEN 9
  WHEN "totalXp" >= 1415 THEN 8
  WHEN "totalXp" >= 1055 THEN 7
  WHEN "totalXp" >= 755 THEN 6
  WHEN "totalXp" >= 515 THEN 5
  WHEN "totalXp" >= 320 THEN 4
  WHEN "totalXp" >= 170 THEN 3
  WHEN "totalXp" >= 50 THEN 2
  ELSE 1
END;
