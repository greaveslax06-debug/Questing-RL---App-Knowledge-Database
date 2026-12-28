import "server-only";
import { prisma } from "@/server/db";
import { logMultipliers } from "@/server/game/attributes";
import { SLEEP_CHECK_IN } from "@/server/game/config";
import { skillProgress } from "@/server/game/levels";
import type { Rng } from "@/server/game/quests";
import { unpaidMastery } from "@/server/game/rewards";
import { awardWithMastery } from "@/server/services/achievements";
import { loadDayPools } from "@/server/services/attributes";
import { DAY_CLOCK_SELECT, dayState, gameDateFromDb, gameDateToDb } from "@/server/services/day";
import { TRANSACTION_OPTIONS, type Tx } from "@/server/services/tx";
import { endStay, masteryNow, startStay } from "@/server/services/upkeep";
import type { GameEvent } from "@/lib/types";

// Hidden mastery (docs/CHARACTER_AND_MASTERY.md, Skill Mastery; Q7 of
// docs/IMPLEMENTATION_SPEC.md). Every log earns mastery XP for its skill (services/logs.ts).
// While a skill isn't in a slot nothing about it is shown, and it counts toward no achievement.
// Putting it in a slot shows all of it at once.

/**
 * When a skill reached Mastery 1, or null if it hasn't: its earliest remaining log. For Sleep,
 * a check-in that pays mastery XP counts too, because it took over from the Sleep activity.
 */
export async function firstTrainedAt(
  tx: Tx,
  characterId: string,
  skill: { id: string; name: string },
): Promise<Date | null> {
  const [log, checkIn] = await Promise.all([
    tx.activityLog.findFirst({
      where: { characterId, deletedAt: null, activity: { skillId: skill.id } },
      orderBy: [{ loggedAt: "asc" }, { id: "asc" }],
      select: { loggedAt: true },
    }),
    skill.name === SLEEP_CHECK_IN.skillName
      ? tx.sleepCheckIn.findFirst({
          where: { characterId, masteryXp: { gt: 0 } },
          orderBy: { checkedInAt: "asc" },
          select: { checkedInAt: true },
        })
      : null,
  ]);
  if (!log || !checkIn) return log?.loggedAt ?? checkIn?.checkedInAt ?? null;
  return log.loggedAt < checkIn.checkedInAt ? log.loggedAt : checkIn.checkedInAt;
}

/**
 * Marks a skill as slotted, inside the caller's lock and after its slot is saved. Everything it
 * earned out of sight comes back as one moment, with the mastery achievements it already
 * qualifies for: all of it the first time, and what it earned since it left when it returns to a
 * slot. A skill with no logs has nothing to show.
 */
export async function revealMastery(
  tx: Tx,
  params: { characterId: string; skillId: string; gameDate: Date; now: Date; rng: Rng },
): Promise<GameEvent[]> {
  const { characterId, skillId, now } = params;
  const key = { characterId_skillId: { characterId, skillId } };
  // Out of its slot it didn't fade, and its logs still counted double below its best.
  const mastery = (await masteryNow(tx, characterId, now)).of(skillId);
  await startStay(tx, params);
  const before = await tx.characterSkill.findUnique({ where: key, select: { firstSlottedAt: true, xpWhenItLeft: true } });
  const returning = before != null && before.xpWhenItLeft !== null;
  const skill = await tx.characterSkill.upsert({
    where: key,
    create: { characterId, skillId, firstSlottedAt: now },
    // What it left with no longer matters: all of it counts again.
    update: { firstSlottedAt: before?.firstSlottedAt ?? now, xpWhenItLeft: null },
    include: { skill: { select: { name: true } } },
  });
  if ((before?.firstSlottedAt && !returning) || skill.firstLoggedAt === null) return [];
  return awardWithMastery(tx, {
    ...params,
    skills: [
      {
        skillName: skill.skill.name,
        mastery: skillProgress(mastery.total, true).level,
        xpGained: mastery.total - (mastery.whenItLeft?.total ?? 0),
      },
    ],
    returning,
  });
}

/**
 * Puts a skill's mastery out of sight as it leaves its slot. It keeps every point, and counts
 * toward achievements with what it has now until it's back (countedMastery).
 */
export async function hideMastery(
  tx: Tx,
  params: { characterId: string; skillId: string; gameDate: Date },
): Promise<void> {
  const { characterId, skillId } = params;
  const skill = { characterId, skillId };
  const { id, totalXp } = await tx.characterSkill.upsert({
    where: { characterId_skillId: skill },
    create: skill,
    update: {},
  });
  await tx.characterSkill.update({ where: { id }, data: { xpWhenItLeft: totalXp } });
  await endStay(tx, params);
}

/**
 * Gives a character that existed before Q7 the mastery XP of its past logs for skills that
 * weren't in a slot, once. Their character XP doesn't change. Skills in a slot now show theirs in
 * one moment; the rest stay out of sight until they're slotted.
 */
export async function backfillMastery(characterId: string, now: Date, rng: Rng): Promise<GameEvent[]> {
  return prisma.$transaction(async (tx): Promise<GameEvent[]> => {
    await tx.$queryRaw`SELECT id FROM "Character" WHERE id = ${characterId} FOR UPDATE`;
    // Read again under the lock: another request may have done this already.
    const character = await tx.character.findUniqueOrThrow({
      where: { id: characterId },
      select: { ...DAY_CLOCK_SELECT, masteryBackfilledAt: true, skillSlots: { select: { skillId: true } } },
    });
    if (character.masteryBackfilledAt !== null) return [];
    await tx.character.update({ where: { id: characterId }, data: { masteryBackfilledAt: now } });

    const logs = await tx.activityLog.findMany({
      where: { characterId, deletedAt: null },
      orderBy: [{ loggedAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        gameDate: true,
        loggedAt: true,
        rewarded: true,
        skillSlotted: true,
        skillXpAwarded: true,
        activity: { select: { skillId: true, skillXp: true } },
      },
    });
    // Diminishing returns follow each log's own day.
    const multipliers = new Map<string, number>();
    for (const date of new Set(logs.filter((l) => !l.skillSlotted).map((l) => gameDateFromDb(l.gameDate)))) {
      const pools = await loadDayPools(tx, characterId, date);
      for (const [id, multiplier] of logMultipliers(pools.logs, pools.optimal)) multipliers.set(id, multiplier);
    }
    const { updates, xpBySkill } = unpaidMastery(
      logs.map(({ activity, ...log }) => ({ ...log, ...activity, multiplier: multipliers.get(log.id) ?? 1 })),
    );
    for (const { id, skillXpAwarded } of updates) {
      await tx.activityLog.update({ where: { id }, data: { skillXpAwarded } });
    }

    // Mastery 1 comes from a skill's earliest log, which may be one from before it was slotted.
    const firstLogs = new Map<string, Date>();
    for (const { activity, loggedAt } of logs) if (!firstLogs.has(activity.skillId)) firstLogs.set(activity.skillId, loggedAt);
    await tx.characterSkill.createMany({
      data: [...firstLogs.keys()].map((skillId) => ({ characterId, skillId })),
      skipDuplicates: true,
    });
    const owned = await tx.characterSkill.findMany({
      where: { characterId, skillId: { in: [...firstLogs.keys()] } },
      include: { skill: { select: { name: true } } },
    });
    const slotted = new Set(character.skillSlots.map((s) => s.skillId));
    const shown: { skillName: string; mastery: number; xpGained: number }[] = [];
    for (const skill of owned) {
      const xpGained = xpBySkill.get(skill.skillId) ?? 0;
      const totalXp = skill.totalXp + xpGained;
      await tx.characterSkill.update({
        where: { id: skill.id },
        data: { totalXp, firstLoggedAt: firstLogs.get(skill.skillId) },
      });
      if (slotted.has(skill.skillId) && (xpGained > 0 || skill.firstLoggedAt === null)) {
        shown.push({ skillName: skill.skill.name, mastery: skillProgress(totalXp, true).level, xpGained });
      }
    }
    if (shown.length === 0) return [];
    const gameDate = gameDateToDb(dayState(character, now).gameDate);
    return awardWithMastery(tx, { characterId, gameDate, now, rng, skills: shown });
  }, TRANSACTION_OPTIONS);
}
