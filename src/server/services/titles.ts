import "server-only";
import { prisma } from "@/server/db";
import { attributeProgress } from "@/server/game/attributes";
import { ATTRIBUTE_INFO, BUILT_ATTRIBUTES, SLEEP_CHECK_IN } from "@/server/game/config";
import type { GameDate } from "@/server/game/gameDay";
import { characterProgress, skillProgress } from "@/server/game/levels";
import { longestStreak, minutesLogged, recapDue, topSkills } from "@/server/game/recaps";
import {
  isTitleCheckDue,
  titleChange,
  titleLogsFrom,
  titleName,
  titleSpecialization,
  titleTierLevel,
  type SpecializationXp,
} from "@/server/game/titles";
import { loadAttributeUpkeep } from "@/server/services/attributes";
import { DAY_CLOCK_SELECT, dayState, gameDateFromDb, gameDateToDb, pastDays } from "@/server/services/day";
import { TRANSACTION_OPTIONS, type Tx } from "@/server/services/tx";
import type { ServiceError } from "@/server/services/character";
import { loadMastery } from "@/server/services/upkeep";
import type { GameEvent, RecapAttribute, RecapSkill, RecapView } from "@/lib/types";
import type { LevelRecap } from "@prisma/client";

// Identity titles and level recaps (docs/LEVEL_UNLOCKS.md, R10.2 of docs/IMPLEMENTATION_SPEC.md).
// Both are settled wherever the character sheet is loaded, which every action does, so a level-up
// from any of them gets its title and recap in the same request. They wait while the app asks
// about finishing yesterday, so what's added there counts.

const TITLE_SELECT = {
  id: true,
  totalXp: true,
  levelReached: true,
  titleSpecialization: true,
  titleTier: true,
  titleCheckedOn: true,
  ...DAY_CLOCK_SELECT,
  recaps: { orderBy: { level: "desc" } },
} as const;

type Db = Pick<Tx, "character">;

/** What's due for a character now. */
async function whatIsDue(db: Db, characterId: string, now: Date) {
  const character = await db.character.findUniqueOrThrow({ where: { id: characterId }, select: TITLE_SELECT });
  const { level } = characterProgress(character.totalXp, character.levelReached);
  const today = dayState(character, now).gameDate;
  const checkedOn = character.titleCheckedOn && gameDateFromDb(character.titleCheckedOn);
  return {
    character,
    level,
    today,
    title: isTitleCheckDue({ level, today, checkedOn, checkedTier: character.titleTier }),
    recap: recapDue(level, character.recaps.map((r) => r.level)),
  };
}

/**
 * Checks the title when it's due and saves a recap for Level 10 or 20 the first time it's reached.
 * Returns their moments, the title's first. Safe to call on every request.
 */
export async function settleTitleAndRecap(characterId: string, now: Date): Promise<GameEvent[]> {
  const before = await whatIsDue(prisma, characterId, now);
  if (!before.title && before.recap === null) return [];

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Character" WHERE id = ${characterId} FOR UPDATE`;
    // Read again under the lock: another request may have done this already.
    const { character, level, today, title: titleDue, recap: recapLevel } = await whatIsDue(tx, characterId, now);
    if ((await pastDays(tx, characterId, now)).askAbout !== null) return [];
    const events: GameEvent[] = [];
    const slotted = (await tx.skillSlot.findMany({ where: { characterId }, select: { skillId: true } })).map((s) => s.skillId);

    let title = titleName(character.titleSpecialization, character.titleTier);
    if (titleDue) {
      const current = character.titleSpecialization;
      const specialization = titleSpecialization({
        current,
        recent: await specializationXp(tx, characterId, slotted, titleLogsFrom(today)),
        allTime: current === null ? await specializationXp(tx, characterId, slotted, null) : [],
      });
      const tier = titleTierLevel(level);
      const next = titleName(specialization, tier);
      const change = titleChange({ specialization: current, title }, { specialization, title: next });
      if (next !== null && change !== null) events.push({ type: "TITLE_CHANGED", title: next, specialization: specialization!, change });
      title = next;
      await tx.character.update({
        where: { id: characterId },
        data: { titleSpecialization: specialization, titleTier: tier, titleCheckedOn: gameDateToDb(today) },
      });
    }

    if (recapLevel !== null) {
      const saved = await saveRecap(tx, {
        characterId,
        level: recapLevel,
        title,
        previous: character.recaps[0] ?? null,
        slotted,
        today,
        now,
      });
      events.push({ type: "RECAP_READY", recap: recapView(saved, character.recaps.length === 0) });
    }
    return events;
  }, TRANSACTION_OPTIONS);
}

/** The mastery XP logs earned for skills in a slot, by the activity's own specialization. */
async function specializationXp(
  tx: Tx,
  characterId: string,
  slotted: string[],
  from: GameDate | null,
): Promise<SpecializationXp[]> {
  const logged = await tx.activityLog.groupBy({
    by: ["activityId"],
    where: {
      characterId,
      deletedAt: null,
      activity: { skillId: { in: slotted } },
      gameDate: from === null ? undefined : { gte: gameDateToDb(from) },
    },
    _sum: { skillXpAwarded: true },
    _max: { loggedAt: true },
  });
  const activities = await tx.activity.findMany({
    where: { id: { in: logged.map((l) => l.activityId) } },
    select: { id: true, specialization: true },
  });
  const specializationOf = new Map(activities.map((a) => [a.id, a.specialization]));
  return logged.map((l) => ({
    specialization: specializationOf.get(l.activityId)!,
    masteryXp: l._sum.skillXpAwarded ?? 0,
    lastLoggedAt: l._max.loggedAt!,
  }));
}

/** Works out and saves a recap of everything since `previous`, or since the start without one. */
async function saveRecap(
  tx: Tx,
  params: {
    characterId: string;
    level: number;
    title: string | null;
    previous: LevelRecap | null;
    slotted: string[];
    today: GameDate;
    now: Date;
  },
): Promise<LevelRecap> {
  const { characterId, previous, slotted, today, now } = params;
  const since = previous ? { gt: previous.coversThrough } : undefined;
  const [logs, checkIns, questsCompleted, days, skills, mastery, attributes] = await Promise.all([
    tx.activityLog.findMany({
      where: { characterId, deletedAt: null, loggedAt: since },
      select: { amount: true, loggedAt: true, skillXpAwarded: true, activity: { select: { unit: true, skillId: true } } },
    }),
    tx.sleepCheckIn.findMany({ where: { characterId, checkedInAt: since }, select: { masteryXp: true } }),
    tx.quest.count({ where: { characterId, status: "COMPLETED", completedAt: since } }),
    tx.streakPeriod.findMany({
      where: { characterStreak: { characterId, streak: { code: "MAIN" } } },
      orderBy: { periodDate: "asc" },
      select: { periodDate: true, result: true },
    }),
    tx.characterSkill.findMany({
      where: { characterId, skillId: { in: slotted } },
      select: { skillId: true, firstLoggedAt: true, skill: { select: { name: true } } },
    }),
    // A recap shows the best of both, so fading never reads as a loss.
    loadMastery(tx, characterId),
    loadAttributeUpkeep(tx, characterId, { today, settledThrough: null }),
  ]);

  const earned = new Map<string, number>();
  for (const { activity, skillXpAwarded } of logs) {
    earned.set(activity.skillId, (earned.get(activity.skillId) ?? 0) + skillXpAwarded);
  }
  const slept = checkIns.reduce((sum, c) => sum + c.masteryXp, 0);
  const top = topSkills(
    skills.map(({ skillId, skill, firstLoggedAt }) => ({
      name: skill.name,
      earned: (earned.get(skillId) ?? 0) + (skill.name === SLEEP_CHECK_IN.skillName ? slept : 0),
      mastery: skillProgress(mastery.of(skillId).best, firstLoggedAt !== null).level,
    })),
  );
  const levelsBefore = new Map(previous && attributesOf(previous).map((a) => [a.code, a.to]));
  // Logs added to a past day together are saved a few milliseconds apart, the last ones after now.
  const lastLog = Math.max(now.getTime(), ...logs.map((l) => l.loggedAt.getTime()));

  return tx.levelRecap.create({
    data: {
      characterId,
      level: params.level,
      reachedOn: gameDateToDb(today),
      coversThrough: new Date(lastLog),
      title: params.title,
      questsCompleted,
      minutesLogged: minutesLogged(logs.map((l) => ({ amount: l.amount, unit: l.activity.unit }))),
      bestStreak: longestStreak(
        days.map((d) => ({ gameDate: gameDateFromDb(d.periodDate), result: d.result })),
        previous && gameDateFromDb(previous.reachedOn),
      ),
      topSkills: top.map(({ name, mastery }): RecapSkill => ({ name, mastery })),
      attributes: BUILT_ATTRIBUTES.map((code): RecapAttribute => ({
        code,
        name: ATTRIBUTE_INFO[code].name,
        from: levelsBefore.get(code) ?? 1,
        to: attributeProgress(attributes[code].best).level,
      })),
    },
  });
}

const attributesOf = (recap: LevelRecap) => recap.attributes as RecapAttribute[];

function recapView(recap: LevelRecap, fromStart: boolean): RecapView {
  return {
    level: recap.level,
    reachedOn: gameDateFromDb(recap.reachedOn),
    fromStart,
    title: recap.title,
    questsCompleted: recap.questsCompleted,
    minutesLogged: recap.minutesLogged,
    bestStreak: recap.bestStreak,
    topSkills: recap.topSkills as RecapSkill[],
    attributes: attributesOf(recap).filter((a) => a.to > a.from),
    opened: recap.openedAt !== null,
  };
}

/** The title and the saved recaps, for the character sheet. */
export async function titleAndRecapsView(characterId: string): Promise<{ title: string | null; recaps: RecapView[] }> {
  const { titleSpecialization, titleTier, recaps } = await prisma.character.findUniqueOrThrow({
    where: { id: characterId },
    select: TITLE_SELECT,
  });
  return {
    title: titleName(titleSpecialization, titleTier),
    recaps: recaps.map((recap, i) => recapView(recap, i === recaps.length - 1)),
  };
}

/** The player closed a recap, so it no longer opens by itself. Closing it again changes nothing. */
export async function closeRecap(userId: string, level: number, now: Date): Promise<{ ok: true } | ServiceError> {
  const recap = await prisma.levelRecap.findFirst({ where: { level, character: { userId } }, select: { characterId: true } });
  if (!recap) return { ok: false, status: 404, code: "NOT_FOUND", message: "That recap isn't in your story yet." };
  await prisma.levelRecap.updateMany({
    where: { characterId: recap.characterId, level, openedAt: null },
    data: { openedAt: now },
  });
  return { ok: true };
}
