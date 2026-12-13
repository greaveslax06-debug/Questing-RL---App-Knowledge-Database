-- R5.3: attributes (docs/ATTRIBUTES.md).

-- CreateEnum
CREATE TYPE "Attribute" AS ENUM ('STR', 'END', 'DEX', 'KNO', 'FOC', 'CHA', 'VIT');

-- AlterTable: the catalog's attribute and attribute_points. Activities already in the
-- database get the values of the catalog as of this migration (2026-12-05 export), so
-- nothing can be credited wrongly between the migration and the next seed. The seed is
-- still the source: it overwrites them. Anything not listed builds Vitality, which is on
-- hold and earns no points.
ALTER TABLE "Activity" ADD COLUMN     "attribute" "Attribute",
ADD COLUMN     "attributePoints" INTEGER;
UPDATE "Activity" SET
  "attributePoints" = CASE "intensity" WHEN 'LIGHT' THEN 1 WHEN 'MODERATE' THEN 2 ELSE 3 END,
  "attribute" = CASE
    WHEN "activityGroup" IN ('FIT_GYM', 'FIT_BODYWEIGHT', 'FIT_PUSHUPS', 'FIT_SQUATS', 'FIT_PULLUPS', 'FIT_KETTLEBELL', 'FIT_BANDS', 'FIT_CORE', 'HOB_CLIMB') THEN 'STR'::"Attribute"
    WHEN "activityGroup" IN ('FIT_WALK', 'FIT_RUN', 'FIT_CYCLE', 'FIT_SWIM', 'FIT_ROW', 'FIT_JUMPROPE', 'FIT_STAIRS', 'FIT_HIIT', 'FIT_ELLIPTICAL', 'FIT_DANCE', 'FIT_HIKE', 'FIT_RUCK', 'HOB_GARDEN', 'HOB_CAMP', 'HOB_PADDLE') THEN 'END'::"Attribute"
    WHEN "activityGroup" IN ('FIT_STRETCH', 'FIT_YOGA', 'FIT_FOAMROLL', 'FIT_PILATES', 'FIT_MOBILITY', 'HOB_GUITAR', 'HOB_PIANO', 'HOB_DRAW', 'HOB_PAINT', 'HOB_PHOTO', 'HOB_PHOTOEDIT', 'HOB_WOODWORK', 'HOB_KNIT', 'HOB_COOK', 'HOB_CASTING', 'HOB_TENNIS', 'HOB_PICKLE', 'HOB_BASKET', 'HOB_GOLF') THEN 'DEX'::"Attribute"
    WHEN "activityGroup" IN ('HLT_MEDITATE', 'HLT_BREATH', 'HLT_JOURNAL', 'HLT_GRATITUDE', 'HLT_BODYSCAN', 'HLT_DETOX', 'HLT_MINDWALK', 'CAR_FOCUS', 'CAR_PLANDAY', 'CAR_WEEKREVIEW', 'CAR_INBOX', 'CAR_PRIORITY', 'HOB_SONGWRITE', 'HOB_CREATIVEWRITE', 'HOB_FISHING', 'HOB_BIRD', 'HOB_CHESS') THEN 'FOC'::"Attribute"
    WHEN "activityGroup" IN ('CAR_MENTOR', 'CAR_FEEDBACK', 'CAR_LEADMEETING', 'CAR_DELEGATE', 'CAR_ONEONONE', 'CAR_WRITEDOC', 'CAR_PRESENT', 'CAR_SPEAKPRACTICE', 'CAR_HARDTALK', 'CAR_COLLAB', 'CAR_NETWORK', 'CAR_APPLY', 'CAR_INFOINTERVIEW', 'EDU_CONVO', 'HOB_SING') THEN 'CHA'::"Attribute"
    WHEN "activityGroup" IN ('CAR_CODE', 'CAR_CODEREVIEW', 'CAR_BUGFIX', 'CAR_SHIP', 'CAR_SIDEPROJECT', 'CAR_RESUME', 'CAR_PORTFOLIO', 'EDU_READLEARN', 'EDU_TEXTBOOK', 'EDU_ARTICLE', 'EDU_AUDIO', 'EDU_NOTES', 'EDU_ACADWRITE', 'EDU_ESSAY', 'EDU_SUMMARY', 'EDU_REVISE', 'EDU_REPORT', 'EDU_MATHPRACTICE', 'EDU_MATHLESSON', 'EDU_SCIENCE', 'EDU_DATA', 'EDU_STUDY', 'EDU_HOMEWORK', 'EDU_EXAMPREP', 'EDU_RESEARCH', 'EDU_LECTURE', 'EDU_COURSE', 'EDU_CERT', 'EDU_EDVIDEO', 'EDU_LANGLESSON', 'EDU_VOCAB', 'HOB_GAMESTRAT') THEN 'KNO'::"Attribute"
    ELSE 'VIT'::"Attribute"
  END;
ALTER TABLE "Activity" ALTER COLUMN "attribute" SET NOT NULL,
ALTER COLUMN "attributePoints" SET NOT NULL;

-- AlterTable: existing characters start empty (NULL), so their next visit credits their past
-- days. The default is set afterwards: only characters created from now on start with it set.
ALTER TABLE "Character" ADD COLUMN     "attributesBackfilledAt" TIMESTAMP(3);
ALTER TABLE "Character" ALTER COLUMN "attributesBackfilledAt" SET DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "AttributeCredit" (
    "characterId" TEXT NOT NULL,
    "attribute" "Attribute" NOT NULL,
    "gameDate" DATE NOT NULL,
    "load" DOUBLE PRECISION NOT NULL,
    "points" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "AttributeCredit_pkey" PRIMARY KEY ("characterId","attribute","gameDate")
);

-- AddForeignKey
ALTER TABLE "AttributeCredit" ADD CONSTRAINT "AttributeCredit_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
