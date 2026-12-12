-- R4.2: midnight days (docs/DAYS_AND_TIME_ZONES.md). A day now runs from midnight to
-- midnight in the player's time zone, and settings changes apply straight away.
--
-- For existing characters this works out the game date they're on under the old rules (the
-- day changed halfway through the sleep schedule, with settings changes waiting for the
-- next day change), so no date is repeated or judged twice. Any change still waiting is
-- applied, then its fields are dropped. Logs keep their stored game dates.

-- The old rules' game date: the calendar date the game day started on. Only for this migration.
CREATE FUNCTION pg_temp.old_day_change(bed TEXT, wake TEXT) RETURNS INTERVAL LANGUAGE sql IMMUTABLE AS $$
  SELECT make_interval(mins => (
    (EXTRACT(EPOCH FROM bed::time)::int / 60)
    + (((EXTRACT(EPOCH FROM wake::time)::int - EXTRACT(EPOCH FROM bed::time)::int) / 60 + 1440) % 1440) / 2
  ) % 1440)
$$;
CREATE FUNCTION pg_temp.old_game_date(at_time TIMESTAMPTZ, tz TEXT, bed TEXT, wake TEXT) RETURNS DATE LANGUAGE sql STABLE AS $$
  SELECT ((at_time AT TIME ZONE tz) - pg_temp.old_day_change(bed, wake))::date
$$;

-- CreateTable
CREATE TABLE "PassedOverDate" (
    "characterId" TEXT NOT NULL,
    "gameDate" DATE NOT NULL,

    CONSTRAINT "PassedOverDate_pkey" PRIMARY KEY ("characterId","gameDate")
);

-- AddForeignKey
ALTER TABLE "PassedOverDate" ADD CONSTRAINT "PassedOverDate_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The game date each quest was picked on. Never later than a log made after the pick, so
-- logs that already count toward a quest keep counting.
ALTER TABLE "Quest" ADD COLUMN "pickedOn" DATE;
UPDATE "Quest" q
SET "pickedOn" = LEAST(
  pg_temp.old_game_date(q."pickedAt" AT TIME ZONE 'UTC', c."timeZone", c."bedtime", c."wakeTime"),
  (SELECT MIN(l."gameDate") FROM "ActivityLog" l WHERE l."characterId" = q."characterId" AND l."loggedAt" > q."pickedAt")
)
FROM "Character" c
WHERE c."id" = q."characterId";
ALTER TABLE "Quest" ALTER COLUMN "pickedOn" SET NOT NULL;

-- Each character's game date now under the old rules ("oldDate"), and the calendar date in
-- the time zone they'll have ("newDate"). A change that has taken effect keeps its first
-- day's date until a day that starts at least 20 hours later.
CREATE TEMPORARY TABLE "_midnight_days" AS
WITH changes AS (
  SELECT
    c."id",
    c."timeZone" AS tz, c."bedtime" AS bed, c."wakeTime" AS wake,
    COALESCE(c."pendingTimeZone", c."timeZone") AS new_tz,
    COALESCE(c."pendingBedtime", c."bedtime") AS new_bed,
    COALESCE(c."pendingWakeTime", c."wakeTime") AS new_wake,
    CASE WHEN c."pendingTimeZone" IS NOT NULL THEN c."pendingEffectiveAt" AT TIME ZONE 'UTC' END AS effective_at
  FROM "Character" c
),
dates AS (
  SELECT
    changes.*,
    pg_temp.old_game_date(LEAST(now(), effective_at), tz, bed, wake) AS current_date_old,
    pg_temp.old_game_date(now(), new_tz, new_bed, new_wake) AS current_date_changed
  FROM changes
)
SELECT
  "id",
  new_tz,
  CASE
    WHEN effective_at IS NOT NULL
      AND now() >= effective_at
      AND current_date_changed > current_date_old
      AND ((current_date_changed + pg_temp.old_day_change(new_bed, new_wake)) AT TIME ZONE new_tz) >= effective_at + INTERVAL '20 hours'
    THEN current_date_changed
    ELSE current_date_old
  END AS "oldDate",
  (now() AT TIME ZONE new_tz)::date AS "newDate"
FROM dates;

-- The floor date, by the same rule as a time zone change: the date they're on, unless a
-- waiting move far east skips one. Skipped dates are passed over.
ALTER TABLE "Character" ADD COLUMN "floorDate" DATE;
UPDATE "Character" c
SET
  "floorDate" = CASE WHEN d."newDate" > d."oldDate" + 1 THEN d."newDate" ELSE d."oldDate" END,
  "timeZone" = COALESCE(c."pendingTimeZone", c."timeZone"),
  "bedtime" = COALESCE(c."pendingBedtime", c."bedtime"),
  "wakeTime" = COALESCE(c."pendingWakeTime", c."wakeTime")
FROM "_midnight_days" d
WHERE d."id" = c."id";
ALTER TABLE "Character" ALTER COLUMN "floorDate" SET NOT NULL;

INSERT INTO "PassedOverDate" ("characterId", "gameDate")
SELECT d."id", day::date
FROM "_midnight_days" d, generate_series(d."oldDate" + 1, d."newDate" - 1, INTERVAL '1 day') AS day
WHERE d."newDate" > d."oldDate" + 1;

-- AlterTable
ALTER TABLE "Character" DROP COLUMN "lastSettingsChangeAt",
DROP COLUMN "pendingBedtime",
DROP COLUMN "pendingEffectiveAt",
DROP COLUMN "pendingTimeZone",
DROP COLUMN "pendingWakeTime";

DROP TABLE "_midnight_days";
DROP FUNCTION pg_temp.old_game_date(TIMESTAMPTZ, TEXT, TEXT, TEXT);
DROP FUNCTION pg_temp.old_day_change(TEXT, TEXT);
