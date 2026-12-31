// Loads the activity catalog and starter data. Safe to run again: every row is
// upserted by its natural key (skill name, activity code, line id, achievement code).
// Achievements come from ACHIEVEMENTS in src/server/game/config.ts, not a CSV.
// Run with: npx prisma db seed

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { parseCsv } from "../src/server/catalog/csv";
import { deriveSkills, parseActivities, parseMentorLines } from "../src/server/catalog/catalog";
import { validateAchievements } from "../src/server/catalog/achievements";
import { ACHIEVEMENTS, STREAKS } from "../src/server/game/config";

const prisma = new PrismaClient();
const BATCH_SIZE = 50;

function readData(file: string) {
  return parseCsv(readFileSync(join(__dirname, "data", file), "utf8"));
}

async function inBatches<T>(items: T[], run: (batch: T[]) => Promise<unknown>) {
  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    await run(items.slice(i, i + BATCH_SIZE));
  }
}

async function main() {
  // Validate everything before writing anything.
  const activities = parseActivities(readData("activities.csv"));
  const skills = deriveSkills(activities);
  const mentorLines = parseMentorLines(readData("mentor_lines.csv"));
  validateAchievements(ACHIEVEMENTS);

  for (const skill of skills) {
    if (skill.otherSpecializations.length > 0) {
      console.log(
        `Note: skill "${skill.name}" uses "${skill.specialization}"; some of its activities are in ${skill.otherSpecializations
          .map((s) => `"${s}"`)
          .join(", ")}.`,
      );
    }
  }

  // Skills
  await prisma.$transaction(
    skills.map((s) =>
      prisma.skill.upsert({
        where: { name: s.name },
        create: { name: s.name, category: s.category, specialization: s.specialization },
        update: { category: s.category, specialization: s.specialization },
      }),
    ),
  );
  const skillIds = new Map(
    (await prisma.skill.findMany({ select: { id: true, name: true } })).map((s) => [s.name, s.id]),
  );

  // Activities
  await inBatches(activities, (batch) =>
    prisma.$transaction(
      batch.map((a) => {
        const { skillName, eliteTarget, ...fields } = a;
        const data = {
          ...fields,
          skillId: skillIds.get(skillName)!,
          eliteTarget: eliteTarget && eliteTarget.kind,
          eliteSessions: eliteTarget?.kind === "SESSIONS" ? eliteTarget.sessions : null,
        };
        return prisma.activity.upsert({ where: { code: a.code }, create: data, update: data });
      }),
    ),
  );

  // Mentor lines
  await prisma.$transaction(
    mentorLines.map((l) =>
      prisma.mentorLine.upsert({ where: { id: l.id }, create: l, update: l }),
    ),
  );

  // Achievements (unlocks point at these rows by id, so they're updated in place)
  await prisma.$transaction(
    ACHIEVEMENTS.map((a) => prisma.achievement.upsert({ where: { code: a.code }, create: a, update: a })),
  );

  // Streak catalog (the app also creates each streak on first use, so a database
  // that was only migrated still works).
  for (const streak of STREAKS) {
    await prisma.streak.upsert({ where: { code: streak.code }, create: { ...streak }, update: { ...streak } });
  }

  // Rows in the database that the exports no longer list are left alone (history may
  // point at them). Retire an activity by setting active to FALSE in the sheet instead.
  // Activities players created aren't the catalog's, so they're never counted here.
  const catalogOnly = { ownActivityId: null };
  const csvCodes = new Set(activities.map((a) => a.code));
  const extra = (await prisma.activity.findMany({ where: catalogOnly, select: { code: true } })).filter(
    (a) => !csvCodes.has(a.code),
  );
  if (extra.length > 0) {
    console.warn(
      `Warning: ${extra.length} activit(y/ies) in the database are missing from activities.csv: ${extra
        .map((a) => a.code)
        .join(", ")}`,
    );
  }

  const [skillCount, activityCount, activeCount, lineCount, achievementCount] = await Promise.all([
    prisma.skill.count(),
    prisma.activity.count({ where: catalogOnly }),
    prisma.activity.count({ where: { active: true, ...catalogOnly } }),
    prisma.mentorLine.count(),
    prisma.achievement.count(),
  ]);
  console.log(
    `Seeded: ${skillCount} skills, ${activityCount} activities (${activeCount} active), ${lineCount} mentor lines, ${achievementCount} achievement(s).`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
